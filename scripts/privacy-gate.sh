#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

# Scan the index, so a staged value is checked even if the working copy was edited later.
"${SVA_PRIVACY_PYTHON:-python3}" - <<'PY'
import os
from pathlib import PurePosixPath
import re
import subprocess
import sys


def git(*args, no_matches_ok=False):
    result = subprocess.run(["git", *args], stdout=subprocess.PIPE, check=False)
    if result.returncode and not (no_matches_ok and result.returncode == 1):
        raise SystemExit(result.returncode)
    return result.stdout


def paths(data):
    return [os.fsdecode(path) for path in data.split(b"\0") if path]


def grep_paths(pattern, *scope):
    return paths(git("grep", "--cached", "-I", "-l", "-z", "-E", "-e", pattern, "--", *scope, no_matches_ok=True))


def indexed_text(path):
    return git("show", f":{path}").decode("utf-8", errors="replace")


problems = set()
for path in paths(git("ls-files", "--cached", "-z")):
    name = PurePosixPath(path).name.lower()
    if (name == ".env" or (name.startswith(".env.") and name != ".env.example")
            or name.endswith((".pem", ".key", ".jks", ".keystore"))):
        problems.add(("environment file or private key file", path))

secret = (
    r"-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY-----|((AKIA|ASIA)[A-Z0-9]{16})|"
    r"sk_live_[A-Za-z0-9]{16,}|[0-9]{8,10}:AA[A-Za-z0-9_-]{30,}|AIza[A-Za-z0-9_-]{35}"
)
for path in grep_paths(secret):
    problems.add(("secret-shaped value", path))

# Avoid matching the numeric tail of a UUID or treating +91 plus a ten-digit
# phone number as a 12-digit identifier. Only the two reserved test prefixes
# below are accepted for phone examples in repository content.
identifier = re.compile(
    r"(?<![\w+-])(?<![0-9]\.)(?:[2-9][0-9]{11}|[0-9]{14}|"
    r"[2-9][0-9]{3}[- ][0-9]{4}[- ][0-9]{4}|"
    r"[0-9]{2}[- ][0-9]{4}[- ][0-9]{4}[- ][0-9]{4})(?![\w-]|\.[0-9])"
    r"|[A-Za-z0-9_.-]+@abdm\b",
    re.IGNORECASE,
)
phone = re.compile(r"\+91((?:[ \t()-]*[0-9]){10})(?![0-9])")
candidate_id = (
    r"(^|[^[:alnum:]+_-])([2-9][0-9]{11}|[0-9]{14}|[2-9][0-9]{3}[- ][0-9]{4}[- ][0-9]{4}|"
    r"[0-9]{2}[- ][0-9]{4}[- ][0-9]{4}[- ][0-9]{4})([^[:alnum:]_-]|$)|@[aA][bB][dD][mM]"
)
for path in grep_paths(candidate_id + r"|[+]91[ ()[:blank:]-]*[0-9]"):
    text = indexed_text(path)
    if identifier.search(text):
        problems.add(("Aadhaar or ABHA-shaped value", path))
    if any(not re.sub(r"[^0-9]", "", hit.group(1)).startswith(("90000", "00000"))
           for hit in phone.finditer(text)):
        problems.add(("non-fixture Indian phone number", path))

source_suffixes = {".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"}
log_call = re.compile(r"\bconsole\s*\.\s*log\s*\(")
for path in grep_paths(r"console[[:space:]]*\.[[:space:]]*log|dangerouslySetInnerHTML", "apps/web", "apps/server"):
    source = PurePosixPath(path)
    if (source.suffix not in source_suffixes or re.search(r"\.(test|spec)\.", source.name)
            or {"tests", "__tests__", "fixtures", "__fixtures__"}.intersection(source.parts)):
        continue
    for line in indexed_text(path).splitlines():
        line = line.strip()
        if line.startswith(("//", "/*", "*")):
            continue
        if "dangerouslySetInnerHTML" in line:
            problems.add(("forbidden raw HTML insertion", path))
        if log_call.search(line) and not (
            path == "apps/server/src/seed-cli.ts"
            and line == 'console.log(`admin seed: ${ids.length} account(s) promoted`);'
        ):
            problems.add(("forbidden console logging", path))

if problems:
    for kind, path in sorted(problems):
        print(f"Privacy gate: {kind} in {path!r}", file=sys.stderr)
    sys.exit(1)
print("PASS privacy gate: indexed files and application source")
PY
