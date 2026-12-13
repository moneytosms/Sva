# Deploy edge

Caddy is the entry point for the static web export and the account and speech services. Build the image from the repository root. The runtime image contains the export at `/srv` and runs without a Next.js server.

| Request | Destination | Request body limit |
| --- | --- | --- |
| `/api/telegram/*` | `server:4000`, path unchanged | 64 KiB |
| `/api/auth/*`, `/api/v1/*` | `server:4000`, path unchanged | 256 KiB |
| `/api/transcribe` | `api:8000/v1/transcribe` | 21 MiB |
| `/api/ocr/status` | `api:8000/v1/ocr/status` | 256 KiB |
| `/api/ocr/extract` | `api:8000/v1/ocr/extract` | 5 MB |
| `/api/health`, `/api/livez` | `api:8000/health`, `api:8000/livez` | 256 KiB |
| `/api/capabilities`, `/api/extract`, `/api/intent`, `/api/question-matches`, `/api/speak` | Corresponding `/v1/<name>` path on `api:8000` | 256 KiB |
| `/api/guides/answer` | `api:8000/v1/guides/answer` | 256 KiB |
| `/api/agent/turn` | `api:8000/v1/agent/turn`, only for allowed peer IPs | 256 KiB |
| Other `/api/*` | JSON 404 response | 256 KiB |
| All other paths | Static export, including directory indexes and `/srv/404.html` for misses | n/a |

`SVA_DOMAIN` defaults to `localhost`, which uses Caddy's local CA. A public hostname uses automatic HTTPS and can optionally set `ACME_EMAIL`. `SVA_EXTRA_ORIGINS` is a space-separated list of exact origins allowed for API POST, PUT, PATCH and DELETE requests. The same HTTPS origin and requests that omit `Origin` are accepted. The same list gets CORS on `/api/*` only: preflight `OPTIONS` returns 204 with the allowed methods and request headers, and responses (errors included) carry `Access-Control-Allow-Origin` for that exact origin, `Vary: Origin` and the exposed `set-auth-token` and `x-sva-voice`. No credentials: the account API uses a bearer header. The native apps need `SVA_EXTRA_ORIGINS="capacitor://localhost https://localhost"` in production (iOS and Android, ADR 0017).

Keep access logging disabled. Request headers can include bearer tokens and provider keys, and health content must stay out of logs. API responses use `Cache-Control: no-store`. Keep the CSP aligned with the static app's runtime needs, including `'wasm-unsafe-eval'` for local Silero VAD, and apply HSTS only outside localhost.

Run `docker build -f deploy/caddy/Dockerfile -t sva-caddy:dev .` and `docker run --rm sva-caddy:dev caddy validate --config /etc/caddy/Caddyfile`. Run `bash deploy/scripts/check-edge.sh` to build and test the image with curl over loopback TLS on a disposable Docker network. It checks security and cache headers, error envelopes, and the absence of request data in logs. The integrated smoke test covers the real upstream services after Compose wiring is in place.

## Compose

Run `docker compose up --build -d --wait --wait-timeout 300` from the repository root, then open `https://localhost`. The local CA is specific to this Caddy instance. Caddy publishes HTTP and HTTPS on loopback, and Postgres publishes port 5432 on loopback for development tools. For an occupied database port, set `SVA_DB_PORT` to a free host port. The account and speech services stay on the Compose network. The one-shot `migrate` service waits for Postgres and must finish successfully before the account server starts.

Run `bash scripts/smoke.sh` with curl and Node installed. It defaults to `https://localhost` and allows Caddy's local certificate only for localhost or 127.0.0.1. Set `BASE_URL` to check another instance. The test allows a contract-valid degraded speech health response while the speech service is starting. The account health endpoint must report the database ready.

The production overlay uses the same service wiring with registry images and the bundled Postgres instance. Render it with `docker compose --env-file /etc/sva/.env -f compose.yaml -f compose.prod.yaml config --quiet`. Set `SVA_ENV_FILE` to the same input path when validating with a temporary environment file. The DB password and the URL used by both the server and migration must match. For a managed database, use an additional override that removes the bundled DB service and the migration dependency on it together. The one-shot migration runs before the server and edge start. The long-running services' configured memory limits sum to 3.125 GiB.

## VM bootstrap and backups

`cloud-init.yaml` prepares Ubuntu, enables the pull, backup, and cost guard timers, and leaves host configuration in the private `/etc/sva` directory. The pull timer skips until `/etc/sva/.env` exists. It updates the clean checkout at `/opt/sva` by fast-forward, passes the environment file explicitly to both Compose files, and waits for healthy services before pruning old images. The VM bootstrap is applied separately through the Azure runbook.

The backup timer runs at 18:30 UTC (midnight IST), one hour before the usual Azure shutdown. It catches up after startup if the VM missed the scheduled run. Blob upload uses managed identity with tenant-only login support so the role can be scoped to the backup container. The shell-compatible environment file must provide `DATABASE_URL`, `BACKUP_STORAGE_ACCOUNT`, and an `age` X25519 public recipient in `BACKUP_AGE_RECIPIENT`. Keep the corresponding identity off the VM. A Postgres 18.7 client on the Compose network streams its custom-format dump directly into `age`. Only the encrypted archive is written to disk and uploaded to the private `postgres-backups` container in Cool-tier Blob storage. `SVA_BACKUP_NETWORK` can select another Docker network if needed. For a managed database configuration without a Compose Postgres container, the Postgres 18.7 client image still needs to be available on the VM. The lifecycle policy expires backups after 30 days.

Run `bash deploy/scripts/verify-restore.sh <encrypted-file> <age-key-file>` on a separate machine with Docker, the local `postgres:18.7-bookworm` image, and `age`. Use `--latest <age-key-file>` with `BACKUP_STORAGE_ACCOUNT` and an existing Azure CLI login to retrieve the latest encrypted blob. The check restores into a disposable Postgres container with no attached network or host ports, then checks four required tables. Use only archives produced by the trusted backup job.

The hourly cost guard uses the managed identity on the VM. It needs `AZURE_RG` and `AZURE_VM_NAME`, and uses `COST_GUARD_LIMIT_USD` (default `70`). It compares totals rounded to US cents and skips when usage cannot be read or parsed as USD. Set `COST_GUARD_DRY_RUN=true` to evaluate the threshold without requesting deallocation.

Run `bash deploy/scripts/check-bootstrap.sh` with Python, PyYAML, and jq for offline checks. The cost guard cases use only a fake `az` command, including the case that would otherwise request deallocation.
