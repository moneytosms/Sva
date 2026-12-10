# Deploy edge

Caddy is the entry point for the static web export and the account and speech services. Build the image from the repository root. The runtime image contains the export at `/srv` and runs without a Next.js server.

| Request | Destination | Request body limit |
| --- | --- | --- |
| `/api/telegram/*` | `server:4000`, path unchanged | 64 KiB |
| `/api/auth/*`, `/api/v1/*` | `server:4000`, path unchanged | 256 KiB |
| `/api/transcribe` | `api:8000/v1/transcribe` | 21 MiB |
| `/api/health`, `/api/livez` | `api:8000/health`, `api:8000/livez` | 256 KiB |
| `/api/capabilities`, `/api/extract`, `/api/intent`, `/api/question-matches`, `/api/speak` | Corresponding `/v1/<name>` path on `api:8000` | 256 KiB |
| Other `/api/*` | JSON 404 response | 256 KiB |
| All other paths | Static export, including directory indexes and `/srv/404.html` for misses | n/a |

`SVA_DOMAIN` defaults to `localhost`, which uses Caddy's local CA. A public hostname uses automatic HTTPS and can optionally set `ACME_EMAIL`. `SVA_EXTRA_ORIGINS` is a space-separated list of exact origins allowed for API POST, PUT, PATCH and DELETE requests. The same HTTPS origin and requests that omit `Origin` are accepted.

Keep access logging disabled. Request headers can include bearer tokens and provider keys, and health content must stay out of logs. API responses use `Cache-Control: no-store`. Keep the CSP identical to the static app's previous production policy and apply HSTS only outside localhost.

Run `docker build -f deploy/caddy/Dockerfile -t sva-caddy:dev .` and `docker run --rm sva-caddy:dev caddy validate --config /etc/caddy/Caddyfile`. Run `bash deploy/scripts/check-edge.sh` to build and test the image with curl over loopback TLS on a disposable Docker network. It checks security and cache headers, error envelopes, and the absence of request data in logs. The integrated smoke test covers the real upstream services after Compose wiring is in place.
