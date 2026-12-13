#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

# Git Bash must pass container paths and port mappings to Docker unchanged.
export MSYS_NO_PATHCONV=1
image=sva-caddy:dev
run_id="sva-edge-check-$$-$RANDOM"
scratch=$(mktemp -d)
container=
network=

cleanup() {
  if [[ -n $container ]]; then
    docker rm -f -v "$container" >/dev/null 2>&1 || true
  fi
  if [[ -n $network ]]; then
    docker network rm "$network" >/dev/null 2>&1 || true
  fi
  rm -f "$scratch"/{headers,body,expected-404,json-upload,audio-upload,telegram-upload,ocr-upload}
  rmdir "$scratch"
}
trap cleanup EXIT

fail() {
  printf 'FAIL %s\n' "$*" >&2
  exit 1
}

docker build -f deploy/caddy/Dockerfile -t "$image" .
network=$(docker network create "$run_id")
cd "$scratch"

start_edge() {
  local host=$1
  shift
  container=$(docker run -d --rm --name "$run_id" --network "$network" \
    -p 127.0.0.1::443 -e "SVA_DOMAIN=$host" "$@" "$image")
  local address
  address=$(docker port "$container" 443/tcp)
  port=${address##*:}
  origin="https://$host:$port"
  for _ in {1..20}; do
    if curl -kfsS --noproxy '*' --resolve "$host:$port:127.0.0.1" \
      "$origin/" >/dev/null 2>&1; then
      return
    fi
    sleep 1
  done
  fail "Caddy did not serve $host over local TLS"
}

request() {
  local expected=$1 path=$2
  shift 2
  local status
  status=$(curl -ksS --noproxy '*' --resolve "$host:$port:127.0.0.1" \
    -D headers -o body -w '%{http_code}' "$@" "$origin$path")
  [[ $status == "$expected" ]] || fail "$path returned $status, expected $expected"
  if grep -qi '^Server:' headers; then fail "$path exposed a Server header"; fi
  if [[ $path == /api/* ]]; then
    grep -qi '^Cache-Control: no-store[[:space:]]*$' headers ||
      fail "$path did not disable caching"
  fi
}

expect_header() {
  grep -qi "^$1: $2[[:space:]]*$" headers || fail "missing $1: $2"
}

expect_no_header() {
  ! grep -qi "^$1:" headers || fail "unexpected $1"
}

expect_error() {
  expect_header Content-Type application/json
  node -e '
    const result = JSON.parse(require("node:fs").readFileSync("body", "utf8"));
    if (result.error?.code !== process.argv[1] ||
        result.error.retryable !== (process.argv[2] === "true") ||
        typeof result.error.message !== "string" ||
        !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(result.requestId)) {
      throw new Error("Unexpected edge error envelope: " + JSON.stringify(result));
    }
  ' "$1" "${2:-false}"
}

check_logs() {
  local logs
  logs=$(docker logs "$container" 2>&1)
  if grep -E 'sva-edge-test-(header|query|body)|"request":|"logger":"http\.log\.access' <<< "$logs" >/dev/null; then
    fail "Caddy logged request data"
  fi
}

host=localhost
start_edge "$host"

request 200 /
expected_csp="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
tr -d '\r' < headers | grep -Fxi "Content-Security-Policy: $expected_csp" >/dev/null || fail "CSP changed"
expect_header X-Content-Type-Options nosniff
expect_header Referrer-Policy no-referrer
tr -d '\r' < headers | grep -Fxi 'Permissions-Policy: camera=(), geolocation=(), microphone=(self)' >/dev/null || fail "Permissions-Policy changed"
expect_header Cache-Control no-cache
if grep -qi '^Strict-Transport-Security:' headers; then fail "localhost sent HSTS"; fi
printf 'PASS / returns 200 with CSP, security headers, no-cache, and no localhost HSTS\n'

request 200 /settings/
expect_header Cache-Control no-cache
printf 'PASS /settings/ serves the directory index\n'
request 404 /nope/
docker exec "$container" cat /srv/404.html > expected-404
cmp -s body expected-404 || fail "/nope/ did not serve the exported 404 page"
expect_header Cache-Control no-cache
printf 'PASS /nope/ serves the exported 404 page with status 404\n'

for path in /sw.js /manifest.webmanifest; do
  request 200 "$path"
  expect_header Cache-Control no-cache
  printf 'PASS %s revalidates with no-cache\n' "$path"
done
asset=$(docker exec "$container" find /srv/_next/static -type f -name '*.js' -print -quit)
[[ -n $asset ]] || fail "no JavaScript file in the static export"
request 200 "${asset#/srv}"
expect_header Cache-Control 'public, max-age=31536000, immutable'
printf 'PASS static Next assets are immutable\n'

request 503 '/api/livez?check=sva-edge-test-query' -H 'X-Edge-Check: sva-edge-test-header'
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS /api/livez unavailable returns a 503 JSON envelope\n'
request 503 /api/health
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS /api/health unavailable returns a 503 JSON envelope\n'
request 503 /api/ocr/status
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS /api/ocr/status unavailable returns a 503 JSON envelope\n'
request 503 /api/v1/livez
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS account and speech paths are handled as API routes\n'

dd if=/dev/zero of=json-upload bs=1024 count=300 2>/dev/null
dd if=/dev/zero of=audio-upload bs=1048576 count=22 2>/dev/null
dd if=/dev/zero of=telegram-upload bs=1024 count=65 2>/dev/null
dd if=/dev/zero of=ocr-upload bs=1048576 count=6 2>/dev/null
request 413 /api/extract -H 'Content-Type: application/json' --data-binary @json-upload
expect_error INVALID_INPUT
printf 'PASS 300 KiB JSON upload is rejected\n'
request 413 /api/transcribe -H 'Content-Type: audio/wav' --data-binary @audio-upload
expect_error AUDIO_TOO_LONG
printf 'PASS 22 MiB transcription upload is rejected\n'
request 413 /api/telegram/webhook --data-binary @telegram-upload
expect_error INVALID_INPUT
printf 'PASS 65 KiB Telegram upload is rejected\n'
request 413 /api/ocr/extract -H 'Content-Type: multipart/form-data' --data-binary @ocr-upload
expect_error INVALID_INPUT
printf 'PASS 6 MiB OCR upload is rejected\n'

request 403 /api/extract -H 'Origin: https://evil.example' --data-binary 'sva-edge-test-body'
expect_error INVALID_INPUT
printf 'PASS foreign Origin is forbidden when the allowlist is unset\n'
request 503 /api/extract -X OPTIONS -H 'Origin: capacitor://localhost' -H 'Access-Control-Request-Method: POST'
expect_no_header Access-Control-Allow-Origin
printf 'PASS no CORS when the allowlist is unset\n'
request 503 /api/extract -H "Origin: $origin" --data-binary '{}'
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS same HTTPS Origin reaches the upstream route\n'
request 404 /api/unknown
expect_error INVALID_INPUT
printf 'PASS unknown API path returns a 404 JSON envelope\n'
request 403 /api/agent/turn -H 'Content-Type: application/json' -H 'X-Forwarded-For: 127.0.0.1' --data-binary '{}'
expect_error INVALID_INPUT
printf 'PASS an unlisted Ayu caller cannot gain access through a forwarded address\n'
check_logs
docker rm -f -v "$container" >/dev/null
container=

host=edge-check.localhost
agent_test_range=$(docker network inspect -f '{{(index .IPAM.Config 0).Subnet}}' "$network")
start_edge "$host" -e 'SVA_EXTRA_ORIGINS=https://one.example https://two.example' \
  -e "SVA_AGENT_ALLOWED_IPS=$agent_test_range"
request 200 /
expect_header Strict-Transport-Security 'max-age=31536000'
printf 'PASS a non-localhost hostname gets HSTS in the isolated TLS test\n'
for allowed in https://one.example https://two.example; do
  request 503 /api/extract -H "Origin: $allowed" --data-binary '{}'
  expect_error PROVIDER_UNAVAILABLE true
done
request 403 /api/extract -H 'Origin: https://two.example.evil.example' --data-binary '{}'
expect_error INVALID_INPUT
printf 'PASS the allowlist matches both configured origins exactly\n'
request 204 /api/speak -X OPTIONS -H 'Origin: https://one.example' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type'
expect_header Access-Control-Allow-Origin https://one.example
expect_header Access-Control-Allow-Methods 'GET, POST, PUT, PATCH, DELETE'
expect_header Vary Origin
request 503 /api/extract -H 'Origin: https://two.example' --data-binary '{}'
expect_header Access-Control-Allow-Origin https://two.example
expect_header Access-Control-Expose-Headers 'set-auth-token, x-sva-voice'
request 404 /api/unknown -H 'Origin: https://one.example'
expect_header Access-Control-Allow-Origin https://one.example
request 503 /api/speak -X OPTIONS -H 'Origin: https://two.example.evil.example' -H 'Access-Control-Request-Method: POST'
expect_no_header Access-Control-Allow-Origin
request 200 / -H 'Origin: https://one.example'
expect_no_header Access-Control-Allow-Origin
printf 'PASS CORS answers allowlisted origins on API paths only\n'
request 503 /api/agent/turn -H 'Content-Type: application/json' --data-binary '{}'
expect_error PROVIDER_UNAVAILABLE true
printf 'PASS an allowed Ayu caller reaches the speech upstream\n'
check_logs
printf 'PASS Caddy logs contain no request headers, query strings, or bodies\n'
