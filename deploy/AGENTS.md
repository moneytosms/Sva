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

## Compose

Run `docker compose up --build -d --wait --wait-timeout 300` from the repository root, then open `https://localhost`. The local CA is specific to this Caddy instance. Caddy publishes HTTP and HTTPS on loopback, and Postgres publishes port 5432 on loopback for development tools. For an occupied database port, set `SVA_DB_PORT` to a free host port. The account and speech services stay on the Compose network. The one-shot `migrate` service waits for Postgres and must finish successfully before the account server starts.

Run `bash scripts/smoke.sh` with curl and Node installed. It defaults to `https://localhost` and allows Caddy's local certificate only for localhost or 127.0.0.1. Set `BASE_URL` to check another instance. The test allows a contract-valid degraded speech health response while the speech service is starting. The account health endpoint must report the database ready.

The production overlay uses the same service wiring with registry images and the bundled Postgres instance. Render it with `docker compose --env-file /etc/sva/.env -f compose.yaml -f compose.prod.yaml config --quiet`. Set `SVA_ENV_FILE` to the same input path when validating with a temporary environment file. The DB password and the URL used by both the server and migration must match. For a managed database, use an additional override that removes the bundled DB service and the migration dependency on it together. The one-shot migration runs before the server and edge start. The long-running services' configured memory limits sum to 3.125 GiB.
