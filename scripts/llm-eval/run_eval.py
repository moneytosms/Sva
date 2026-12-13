"""Run Tier 0 rules and, optionally, a local Tier 1 model over the eval cases.

  python run_eval.py --baseline-only --out /tmp/tier0-eval.json
  python run_eval.py --endpoint http://127.0.0.1:11434/v1 --model gemma4:e2b

Run with the backend venv from `backend/` (it provides sva_contracts and app.*).
Tier 1 uses any OpenAI-compatible local server; nothing is downloaded here.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import platform
import random
import resource
import sys
import time
import urllib.request
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "backend")]

import datasets  # noqa: E402
import prompts  # noqa: E402
import score  # noqa: E402

SEED = 188


def tier0_extract(req: dict) -> str:
    from app.providers.rules import extract
    from sva_contracts import ExtractRequest
    return extract(ExtractRequest.model_validate(req)).model_dump_json()


def tier0_intent(text: str) -> str:
    from app.intent import classify
    return json.dumps(classify(text), ensure_ascii=False)


def chat(endpoint: str, model: str, system: str, user: str, schema: dict, seed: int, timeout: float,
         reasoning_effort: str | None = None) -> str:
    body = {"model": model, "temperature": 0, "seed": seed, "messages": [
        {"role": "system", "content": system}, {"role": "user", "content": user}],
        "response_format": {"type": "json_schema", "json_schema": {"name": "out", "strict": True, "schema": schema}}}
    if reasoning_effort:
        body["reasoning_effort"] = reasoning_effort
    r = urllib.request.Request(endpoint.rstrip("/") + "/chat/completions", json.dumps(body).encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(r, timeout=timeout) as f:
        return json.load(f)["choices"][0]["message"]["content"]


def locate_quotes(cands: list, req: dict) -> None:
    """Recompute evidence offsets from the quote: small models cannot count code points.

    The quote must still occur verbatim in a segment; an unmatched quote is left as the model gave it.
    """
    segs = {s["id"]: s["text"] for s in req["segments"]}
    for c in cands:
        for f in c.values() if isinstance(c, dict) else ():
            ev = f.get("evidence") if isinstance(f, dict) else None
            if not isinstance(ev, dict) or not isinstance(ev.get("quote"), str) or not ev["quote"]:
                continue
            order = [ev.get("segmentId")] + [k for k in segs if k != ev.get("segmentId")]
            for sid in order:
                i = segs.get(sid, "").find(ev["quote"])
                if i >= 0:
                    ev.update(segmentId=sid, revision=req["revision"], startChar=i, endChar=i + len(ev["quote"]))
                    break


def wrap(raw: str, req: dict, locate: bool = False) -> str:
    try:
        d = json.loads(raw)
        cands = [{**c, "id": str(uuid.uuid4())} for c in d["candidates"]]
    except (json.JSONDecodeError, KeyError, TypeError):
        return raw
    if locate:
        locate_quotes(cands, req)
    return json.dumps({"schemaVersion": "1.0", "requestId": str(uuid.uuid4()), "revision": req["revision"],
                       "mode": "llm", "candidates": cands, "warnings": []}, ensure_ascii=False)


def timed(fn, *a) -> tuple[str, float]:
    t = time.perf_counter()
    try:
        out = fn(*a)
    except Exception as e:  # a failed call is scored as invalid output, not hidden
        out = f"ERROR {type(e).__name__}"
    return out, (time.perf_counter() - t) * 1000


def run_tier(name: str, ex, it, ecases: list[dict], icases: list[dict]) -> dict:
    erows, irows, ms = [], [], []
    for c in ecases:
        raw, t = timed(ex, c["request"])
        erows.append(score.score_extract_case(c, raw))
        ms.append(t)
    for c in icases:
        raw, t = timed(it, c["text"])
        irows.append(score.score_intent_case(c, raw))
        ms.append(t)
    return {"tier": name,
            "extract": score.by_lang(erows, [c["lang"] for c in ecases], score.extract_summary),
            "intent": score.by_lang(irows, [c["lang"] for c in icases], score.intent_summary),
            "latency": score.latency(ms)}


def peak_rss_mb() -> float:
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1)


def args() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--baseline-only", action="store_true")
    p.add_argument("--endpoint", default="http://127.0.0.1:11434/v1")
    p.add_argument("--model", default="gemma4:e2b")
    p.add_argument("--timeout", type=float, default=120)
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--seed", type=int, default=SEED)
    p.add_argument("--out", type=Path, default=None)
    p.add_argument("--locate-quotes", action="store_true", help="recompute evidence offsets from the quoted text")
    p.add_argument("--reasoning-effort", default=None, help="e.g. none to turn off model thinking")
    return p.parse_args()


def main() -> None:
    a = args()
    random.seed(a.seed)
    ecases, icases = datasets.extract_cases(), datasets.intent_cases()
    if a.limit:
        ecases, icases = ecases[:a.limit], icases[:a.limit]
    print(f"seed={a.seed} extract_cases={len(ecases)} intent_cases={len(icases)}", file=sys.stderr)
    tiers = [run_tier("tier0-rules", tier0_extract, tier0_intent, ecases, icases)]
    tiers[0]["peak_rss_mb"] = peak_rss_mb()
    if not a.baseline_only:
        ex = lambda req: wrap(timed_chat(a, prompts.EXTRACT_SYSTEM, prompts.extract_user(req), prompts.extract_schema()), req, a.locate_quotes)  # noqa: E731
        it = lambda t: timed_chat(a, prompts.INTENT_SYSTEM, prompts.intent_user(t), prompts.intent_schema())  # noqa: E731
        tiers.append(run_tier(f"tier1-{a.model}", ex, it, ecases, icases))
        tiers[-1]["peak_rss_mb"] = "measure the model server process (see README)"
    ts = dt.datetime.now(dt.UTC).strftime("%Y%m%dT%H%M%SZ")
    report = {"timestamp": ts, "seed": a.seed, "host": {"python": platform.python_version(), "machine": platform.machine(),
              "system": platform.platform()}, "endpoint": None if a.baseline_only else a.endpoint,
              "reasoning_effort": a.reasoning_effort, "locate_quotes": a.locate_quotes, "tiers": tiers}
    out = a.out or HERE / "results" / f"{ts}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print(out)
    print(json.dumps({t["tier"]: {"extract": t["extract"]["all"], "intent": t["intent"]["all"], "latency": t["latency"]} for t in tiers}, indent=1))


def timed_chat(a: argparse.Namespace, system: str, user: str, schema: dict) -> str:
    return chat(a.endpoint, a.model, system, user, schema, a.seed, a.timeout, a.reasoning_effort)


if __name__ == "__main__":
    main()
