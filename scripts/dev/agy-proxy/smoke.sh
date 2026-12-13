#!/usr/bin/env bash
# Starts the proxy, checks a tool-call turn and a plain reply, then stops it.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8787}"
URL="http://127.0.0.1:$PORT/v1"

PORT="$PORT" node server.mjs >/dev/null 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true' EXIT
for _ in $(seq 1 20); do curl -sf "$URL/models" >/dev/null && break; sleep 0.2; done

TOOLS='[{"type":"function","function":{"name":"read_medicines","description":"List the active profile medicines","parameters":{"type":"object","properties":{}}}}]'

t0=$(date +%s)
tool=$(curl -sf "$URL/chat/completions" -H 'content-type: application/json' -d "{\"model\":\"gemini-4-hydrogen-low\",\"messages\":[{\"role\":\"user\",\"content\":\"what are my medicines\"}],\"tools\":$TOOLS}")
t1=$(date +%s)
name=$(node -e 'const c=JSON.parse(process.argv[1]).choices[0];console.log(c.finish_reason+" "+(c.message.tool_calls?.[0]?.function.name??""))' "$tool")
echo "tool-call case: $name ($((t1 - t0))s)"
[ "$name" = "tool_calls read_medicines" ] || { echo "FAIL: expected read_medicines tool call"; exit 1; }

reply=$(curl -sf "$URL/chat/completions" -H 'content-type: application/json' -d '{"model":"gemini-4-hydrogen-low","messages":[{"role":"user","content":"Say hello in one short sentence."}]}')
t2=$(date +%s)
text=$(node -e 'const c=JSON.parse(process.argv[1]).choices[0];console.log(c.finish_reason==="stop"?c.message.content:"")' "$reply")
echo "reply case: $text ($((t2 - t1))s)"
[ -n "$text" ] || { echo "FAIL: expected text reply"; exit 1; }
echo "PASS"
