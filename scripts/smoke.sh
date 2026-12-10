#!/usr/bin/env bash
set -euo pipefail

base_url=${BASE_URL:-https://localhost}
base_url=${base_url%/}
curl_args=(--silent --show-error --max-time 15)
if [[ $base_url =~ ^https://(localhost|127\.0\.0\.1)(:[0-9]+)?$ ]]; then
  curl_args+=(--insecure --noproxy '*')
fi

scratch=$(mktemp -d)
trap 'rm -f "$scratch"/{headers,body}; rmdir "$scratch"' EXIT
headers="$scratch/headers"
body="$scratch/body"

fail() {
  printf 'FAIL %s\n' "$*" >&2
  exit 1
}

request() {
  local path=$1
  shift
  local status
  status=$(curl "${curl_args[@]}" -D "$headers" -o "$body" -w '%{http_code}' "$base_url$path")
  if ! grep -Fxq "$status" <<< "$(printf '%s\n' "$@")"; then
    fail "$path returned HTTP $status (expected $*)"
  fi
  if grep -qi '^Server:' "$headers"; then
    fail "$path exposed a Server header"
  fi
  if [[ $path == /api/* ]]; then
    grep -Eqi '^Cache-Control:[[:space:]]*no-store[[:space:]]*$' "$headers" ||
      fail "$path must send Cache-Control: no-store"
    grep -Eqi '^Content-Type:[[:space:]]*application/json([;[:space:]]|$)' "$headers" ||
      fail "$path must respond with JSON"
  fi
}

assert_json() {
  node --input-type=commonjs -e '
    const assert = require("node:assert/strict");
    const value = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
    switch (process.argv[2]) {
      case "schema":
        assert.equal(value.schemaVersion, "1.0");
        break;
      case "db":
        assert.equal(value.schemaVersion, "1.0");
        assert.equal(value.db, "ready");
        break;
      case "unknown":
        assert.equal(value.error?.code, "INVALID_INPUT");
        assert.equal(value.error.retryable, false);
        assert.ok(typeof value.error.message === "string" && value.error.message.length);
        assert.match(value.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
        break;
    }
  ' "$body" "$1"
}

request / 200
grep -qi '^Content-Security-Policy:' "$headers" || fail "/ must send Content-Security-Policy"
grep -qi '^Content-Type: text/html' "$headers" || fail "/ did not serve HTML"
printf 'PASS / served HTML with Content-Security-Policy\n'

request /settings/ 200
grep -qi '^Content-Type: text/html' "$headers" || fail "/settings/ did not serve HTML"
printf 'PASS /settings/ served HTML\n'

request /api/livez 200
printf 'PASS speech service is live\n'
request /api/health 200 503
assert_json schema
printf 'PASS speech health returned schemaVersion 1.0\n'
request /api/capabilities 200
assert_json schema
printf 'PASS speech capabilities are available\n'

request /api/v1/livez 200
printf 'PASS account service is live\n'
request /api/v1/health 200
assert_json db
printf 'PASS account service reports the database ready\n'

request /api/unknown 404
assert_json unknown
printf 'PASS unknown API path returned an ErrorEnvelope\n'
