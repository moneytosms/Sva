# Local agy proxy

Dev-only OpenAI-compatible chat endpoint backed by `agy`. Requests send health text through the personal account signed in to agy; never deploy this proxy.

Start it from the repository root:

```sh
node scripts/dev/agy-proxy/server.mjs & echo $! > .agy-proxy.pid
```

Configure the backend process to use it:

```sh
AGENT_PROVIDER=compatible
AGENT_BASE_URL=http://127.0.0.1:8787/v1
AGENT_MODEL=gemini-4-hydrogen-low
```

Stop it from the repository root:

```sh
kill "$(cat .agy-proxy.pid)" && rm .agy-proxy.pid
```

The first smoke run measured 14 seconds p50 across its two requests (15 seconds for the tool call, 13 seconds for the reply). Expect model latency around 10–20 seconds; results vary by account and service load.

Run `bash scripts/dev/agy-proxy/smoke.sh` to check a `read_medicines` tool call and a plain text reply. The proxy binds to `127.0.0.1`, uses only Node built-ins, and starts agy in an empty temporary directory with its sandbox enabled. It caches identical request bodies in memory and logs only method, status, and latency.
