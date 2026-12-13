# Direct versus LiteLLM routing (#360)

2026-12-13. Keep the direct adapter. This is a transport experiment, not a
provider scorecard. The [freeze protocol](m6-benchmark.md) is still draft:
20 indexed, synthetic QUERY_TODAY development prompts exercise one strict
one-field schema. No held-out input, clinical content, real credential or
real provider is needed. The server returns a constant answer, so success
means schema transport and parsing, **not** model correctness.

## Reproduce (Linux, CPython 3.12)

From the repository root in a clean checkout:

```sh
cd scripts/routing-compare && uv venv && uv pip install --only-binary :all: -r requirements.txt && .venv/bin/python compare.py
```

Scratch environment only. [PyPI](https://pypi.org/project/litellm/1.113.3/)
reported 1.113.3 stable. All 60 exact package versions checked against PyPI
JSON for yanks and published vulnerabilities before installation; this is
not a security audit. Recheck before rerunning. No backend dependency change.

The [SDK](https://docs.litellm.ai/docs/) uses a single OpenAI-compatible
endpoint, not a Router or gateway. Compare its defaults with drop_params
and turn_off_message_logging enabled and num_retries=0. In both profiles
the process clears inherited credentials and proxies, sets LITELLM_TELEMETRY=False,
uses LITELLM_LOCAL_MODEL_COST_MAP=True, and sets litellm.telemetry=False.
Python audit hooks reject DNS and connects outside the active loopback
fixture before SDK import. These hooks do not sandbox native code. Use
an isolated runner without credentials. The direct transport rewrites the
validated fixture.invalid URL only in this script, not in production.

[Retries and fallbacks](https://docs.litellm.ai/docs/completion/reliable_completions),
[callbacks](https://docs.litellm.ai/docs/observability/callbacks) and
[caches](https://docs.litellm.ai/docs/caching/all_caches) are configuration
surfaces, not evidence of a no-retention default. No callbacks, cache or
alternate endpoints are configured here. A second POST on identical input
rules out a cache hit only for that pair. A marker check covers captured
console output, not external logging, hidden storage or delayed callbacks.

## Fixture results

| Check | Direct | SDK default | SDK restricted | Live provider |
| --- | --- | --- | --- | --- |
| Valid / 20; median wall ms | 20; 138.6 | 19; 81.05 | 20; 84.55 | untested (needs M6-AYU-29h) |
| Repeat POSTs; invalid content | 1; SCHEMA_INVALID | 1; JSONDecodeError | 1; JSONDecodeError | untested (needs M6-AYU-29h) |
| 302 requests; 429 attempts | 1; 1 | 2; 3 | 2; 1 | untested (needs M6-AYU-29h) |
| Cancel after receipt; socket EOF/reset | cancelled; yes | cancelled; yes | cancelled; yes | untested (needs M6-AYU-29h) |
| 200 ms timeout; requests | PROVIDER_TIMEOUT; 1 | Timeout; 2 | Timeout; 1 | untested (needs M6-AYU-29h) |
| Same model/path/schema; console marker | yes; absent | yes; absent | yes; absent | untested (needs M6-AYU-29h) |

The default SDK's first cold request hit the outer watchdog before reaching
the server (6462.7 ms). All 19 delivered responses passed. The restricted
run used a warm SDK; this is not proof that the flags eliminate cold starts.
The default repeat used the first prompt, so it cannot establish cache
behavior after a successful call. No fallback model was seen. Both SDK
profiles followed the 302 to a same-origin GET before failing; route/schema
checks above apply only to chat POSTs. The 200 ms timeout returned in
234.2 / 4438.5 / 272.2 ms respectively. No blocked network attempts observed.

Both SDK profiles added X-Stainless- headers with suffixes arch, async,
lang, os, package-version, raw-response, read-timeout, retry-count, runtime
and runtime-version. These reveal client characteristics even without prompts.

Headers are compared by name only. Direct sent Accept, Accept-Encoding,
Authorization, Connection, Content-Length, Content-Type, Host and User-Agent.
The server retains request headers and bodies in memory only. Results list
status, wire count and elapsed milliseconds per probe. The six-second outer
watchdog is separate from client timeouts. Timings include client setup
on a heavily loaded shared runner and cannot rank production latency.

## Decision

Require one consented, visible upstream/version, no silent redirects,
fallbacks or retries, strict output validation, bounded total deadlines,
verified disconnect on cancellation, and a documented retention policy with
no prompt logging. Keep one existing admin interface. The SDK would need
to demonstrate these properties with real routes and justify its dependency
cost. A gateway would add a processor, another logging/retention boundary
and potentially a second dashboard; it was not run. Neither is approved.
