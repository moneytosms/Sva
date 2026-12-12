# Sva 1.0 Security and Privacy Review

- **Date:** 2026-12-12
- **Reviewer:** Coding agent (`#195`, M6-05)
- **Reviewed revision:** `origin/main` at `a7aa1af` (branch `issue/195-security-privacy-review`)
- **Scope:** Edge configuration ([Caddyfile](../deploy/Caddyfile)), account and sharing server ([apps/server](../apps/server/src/app.ts)), database schema and RLS ([packages/db](../packages/db/migrations/0001_rls_shared_tables.sql)), stateless voice/OCR API ([backend](../backend/app/main.py)), web client boundaries ([apps/web](../apps/web/tests/privacy-gate.test.ts)), and deployment/backup scripts ([deploy/scripts](../deploy/scripts/backup.sh)).

This is a pre-showcase technical security and privacy review of Sva 1.0 (`SPEC.md` F-SEC-1). It is not an external penetration test, formal clinical review, or legal compliance audit (`SPEC.md` section 12.3). Per `#195` scope, no source code was patched in this PR; discovered gaps are listed as follow-up findings below.

---

## 1. Threat Model Walkthrough (`SPEC.md` Section 8)

| # | Threat | Controls Verified | Status | Notes / Finding |
| --- | --- | --- | --- | --- |
| 1 | Account takeover | Better Auth email OTP (6 digits, 600 s expiry, hashed at rest, `allowedAttempts: 3`); bearer token checked on each request and user row re-read for `banned` / `deletedAt` ([betterAuth.ts](../apps/server/src/auth/betterAuth.ts), [middleware.ts](../apps/server/src/auth/middleware.ts)); IP-keyed rate limits on OTP send (5 / 15 min) and sign-in (10 / 15 min) ([auth.ts](../apps/server/src/routes/auth.ts)). | Partial | IP rate limiter uses leftmost `X-Forwarded-For` header (Finding **F-2**); client bearer token stored plaintext in `sva-auth` IndexedDB (Finding **F-6**). |
| 2 | Caregiver scope bypass / over-reach | Single `can()` / `assertCan()` gate checks active `care_links`, scopes array, non-erased subject, and blocks `admin` on all subject/donor/blood actions ([can.ts](../apps/server/src/authz/can.ts)); `filterSummaryByScopes` strips disallowed fields on read ([summary.ts](../apps/server/src/services/summary.ts)); RLS policies created with `FORCE ROW LEVEL SECURITY` ([0001_rls_shared_tables.sql](../packages/db/migrations/0001_rls_shared_tables.sql)). | Partial | RLS backstop role `sva_app` is tested in `rls.test.ts` but not wired as the runtime DB role in Compose (Finding **F-1**). |
| 3 | Invite and link-token replay | Care invites store keyed HMAC-SHA256 hashes (`hashInviteCode`), expire in 72 h, lock row `FOR UPDATE`, and update `accepted_by` with `IS NULL` guard in one transaction ([care.ts](../apps/server/src/services/care.ts)). Telegram deep-link tokens store SHA-256 hashes, expire in 10 min, and mark `used_at` atomically before linking ([bot.ts](../apps/server/src/telegram/bot.ts)). | Pass | Covered by `care.test.ts` and `telegram-link.test.ts`. |
| 4 | IDOR on subject / blood endpoints | Malformed UUIDs return `404` ([subjects.ts](../apps/server/src/routes/subjects.ts)); `summary`, `sos`, `emergencyCard`, `listLinks`, and `bloodRequests` return `404` (`NOT_FOUND`) to strangers and admins instead of `403` to avoid subject/request ID enumeration ([summary.ts](../apps/server/src/services/summary.ts), [sos.ts](../apps/server/src/services/sos.ts), [blood.ts](../apps/server/src/services/blood.ts)). | Pass | Covered by `summary.test.ts`, `sos.test.ts`, `emergency-card.test.ts`, `blood.test.ts`. |
| 5 | Notification / Telegram webhook spoofing | `POST /api/telegram/webhook` rejects unconfigured secret with `404`, missing header with `401`, and mismatch with `403` using `timingSafeEqual` before reading JSON ([telegram.ts](../apps/server/src/routes/telegram.ts)); callbacks bind to `fromTelegramUserId` and private chats ([callbacks.ts](../apps/server/src/telegram/callbacks.ts)); blood callbacks verify a 96-bit HMAC tied to `chatId`, `requestId`, and action ([blood.ts](../apps/server/src/telegram/blood.ts)). | Pass | Covered by `telegram-link.test.ts`, `telegram-notify.test.ts`, `telegram-blood.test.ts`, `quickhelp.test.ts`. |
| 6 | Donor contact scraping | Donor opt-in rejects GPS, street address, phone, or unknown keys via strict Zod schema ([donors.ts](../contracts/ts/src/server/donors.ts)); outbox blood notifications exclude hospital, requester name, and phone ([bloodMatch.ts](../apps/server/src/jobs/bloodMatch.ts)); `summaryFor` / `viewFor` only attach first name and phone after donor `status === "accepted"` ([blood.ts](../apps/server/src/services/blood.ts)). | Pass | Covered by `donor.test.ts`, `blood.test.ts`, `telegram-blood.test.ts`. |
| 7 | Abuse of blood requests | Requester must have verified `+91` mobile number; `neededBy` bounded to 1-72 h; max 3 requests / 24 h and 2 open requests enforced under `SELECT ... FROM "user" FOR UPDATE`; 24 h expiry; batch matching capped at 10 per 15 min, max 50 notified, max 3 / 24 h per donor, honoring quiet hours and 90/120-day cooldown ([blood.ts](../apps/server/src/services/blood.ts), [bloodMatch.ts](../apps/server/src/jobs/bloodMatch.ts)). | Pass | Covered by `blood.test.ts` and `blood-audit.test.ts`. |
| 8 | Prompt injection via transcripts / OCR / Telegram | Untrusted text is never executed as SQL, shell, or tool calls: extraction and Ask Ayu produce typed Zod/Pydantic proposals validated against source quote offsets and strict schemas; Telegram quick-help uses bounded 500-char text, exact/rule intent matching, and read-only summary replies; `inbox_relay` expires in 72 h and is deleted after client pull ([quickhelp.ts](../apps/server/src/telegram/quickhelp.ts), [inbox-relay.ts](../apps/server/src/routes/inbox-relay.ts)). | Pass | Covered by `release-gate.test.ts`, `ayu.test.ts`, `quickhelp.test.ts`, `inbox-relay.test.ts`. |
| 9 | XSS through user text | Caddy enforces `Content-Security-Policy` with `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `connect-src 'self'`, and `X-Content-Type-Options: nosniff` ([Caddyfile](../deploy/Caddyfile)); React renders text without `dangerouslySetInnerHTML`; Telegram HTML messages escape `&`, `<`, `>` via `escapeHtml` ([templates.ts](../apps/server/src/telegram/templates.ts)). | Info | CSP allows `script-src 'self' 'unsafe-inline'` for Next.js static export + offline Service Worker (Finding **F-7**). |
| 10 | Secret / health leakage in logs & images | Caddy disables access logging; FastAPI runs with `--no-access-log` and silences `httpx`/`httpcore` logs ([Dockerfile](../backend/Dockerfile), [azure_docintel.py](../backend/app/providers/azure_docintel.py)); server logger redacts sensitive keys and logs only method/path/status ([log.ts](../apps/server/src/log.ts)); `audit.ts` rejects sensitive meta keys/values; `scripts/privacy-gate.sh` guards indexed files. | Pass | Covered by `test_privacy_logs.py`, `errors-log.test.ts`, `privacy-gate.test.ts`, `scripts/privacy-gate.sh`. |
| 11 | Cost exhaustion | Caddy enforces `max_size` per route (64 KiB Telegram, 256 KiB JSON/account, 5 MB OCR, ~21 MiB transcribe) and `Origin` allowlist on mutating methods ([Caddyfile](../deploy/Caddyfile)); per-route rate limiters guard OTP, invite accept, SOS, push subscribe, telegram link-token, donor, and blood endpoints ([ratelimit.ts](../apps/server/src/ratelimit.ts)); FastAPI uses single-slot `asyncio.Lock` and request timeouts; VM runs hourly `cost-guard.sh` at USD 70. | Partial | In-memory `RateLimiter` resets on server restart (Finding **F-4**); `clientIp` header trust issue (Finding **F-2**). |

---

## 2. Server Authorization and Route Sweep (`apps/server/src/routes/`)

Global middleware in [app.ts](../apps/server/src/app.ts) attaches `requestId`, sets `Cache-Control: no-store` on all `/api/*` responses, logs method/path/status only, and resolves bearer tokens in [middleware.ts](../apps/server/src/auth/middleware.ts).

| Route | Auth Middleware | Authz / Scope Check | Input Validation | Audit Row on Mutation | Test File(s) |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/livez`, `GET /api/v1/health` | None | Public health probes | N/A | N/A | `health.test.ts` |
| `POST /api/auth/*`, `GET /api/auth/*` | Better Auth | Public sign-in / OTP / JWKS; IP rate limit on OTP send & verify | Better Auth | No (Better Auth session/verification tables) | `auth.test.ts` |
| `GET /api/v1/me` | `requireAuth` | Own `c.get("user")!.id` | `MeResponse` | N/A | `me.test.ts` |
| `PATCH /api/v1/me` | `requireAuth` | Own `c.get("user")!.id` | `PatchMeRequest` | **Missing** (Finding **F-3**) | `me.test.ts` |
| `DELETE /api/v1/me` | `requireAuth` | Own `me.id` via `eraseAccount` | `DeleteMeResponse` | Yes (`account.erase`, same tx) | `me.test.ts` |
| `PUT /api/v1/subjects/:id` | `requireAuth` | Non-admin; `ownerUserId === user.id` | `PutSubjectRequest`, `idParam` | Yes (`subject.register`, same tx) | `care.test.ts` |
| `DELETE /api/v1/subjects/:id` | `requireAuth` | `assertCan("subject.erase", id)` | `idParam` | Yes (`subject.erase`, same tx) | `care.test.ts` |
| `POST /api/v1/subjects/:id/invites` | `requireAuth` | `assertCan("manage_circle", id)` | `CreateInviteRequest`, `idParam` | Yes (`invite.create`, same tx) | `care.test.ts` |
| `GET /api/v1/subjects/:id/links` | `requireAuth` | Owner sees all; caregiver sees own; else 404 | `idParam` | N/A | `care.test.ts` |
| `POST /api/v1/invites/:code/accept` | `requireAuth` + user rate limit (10 / 15 min) | Non-admin, non-owner/patient | `CODE` regex | Yes (`invite.accept` / `invite.accept_denied`) | `care.test.ts` |
| `PATCH /api/v1/links/:id` | `requireAuth` | `assertCan("manage_circle", link.subjectId)` | `PatchLinkRequest`, `idParam` | Yes (`link.scopes_update`, same tx) | `care.test.ts` |
| `POST /api/v1/links/:id/revoke` | `requireAuth` | Grantee or `assertCan("manage_circle", link.subjectId)` | `idParam` | Yes (`link.revoke`, same tx) | `care.test.ts` |
| `GET /api/v1/circle` | `requireAuth` | Active `care_links` with `view_summary` or `view_adherence` | `CircleResponse` | Yes (`circle.view`) | `circle.test.ts`, `summary.test.ts` |
| `PUT /api/v1/subjects/:id/summary` | `requireAuth` | `assertCan("summary.publish", id)` + `setRlsUser` | `PutSummaryRequest`, `idParam` | Yes (`summary.publish`, same tx) | `summary.test.ts`, `rls.test.ts` |
| `GET /api/v1/subjects/:id/summary` | `requireAuth` | `can("view_summary")` or `can("view_adherence")`; else 404 | `idParam` | Yes (`summary.view` / `summary.view_denied`) | `summary.test.ts`, `rls.test.ts` |
| `POST /api/v1/subjects/:id/sos` | `requireAuth` + `sosLimiter` (5/h subject, 20/d user) | `can("sos.trigger", id)` (404 stranger/admin) | `SosRequest`, `idParam` | Yes (`sos.create`, same tx) | `sos.test.ts` |
| `POST /api/v1/sos/:id/cancel` | `requireAuth` | `can("sos.cancel", ev.subjectId)` | `idParam` | Yes (`sos.cancel`, same tx) | `sos.test.ts` |
| `PUT /api/v1/subjects/:id/emergency-card` | `requireAuth` | `can("edit_emergency_card", id)` | `CARD_MAX_BYTES` (4096 B), `EmergencyCardShareable`, `idParam` | Yes (`emergency_card.update`, same tx) | `emergency-card.test.ts` |
| `GET /api/v1/subjects/:id/dose-schedule` | `requireAuth` | `assertCan("subject.update", id)` | `idParam` | N/A | `doses-routes.test.ts` |
| `PUT /api/v1/subjects/:id/dose-schedule` | `requireAuth` | `assertCan("subject.update", id)` | `PutDoseScheduleRequest`, `idParam` | Yes (`dose_schedule.update`, same tx) | `doses-routes.test.ts` |
| `POST /api/v1/subjects/:id/dose-events` | `requireAuth` | `assertCan("subject.update", id)` | `PostDoseEventsRequest`, `idParam` | Yes (`dose_events.record`, same tx) | `doses-routes.test.ts` |
| `GET /api/v1/push/public-key` | None | Public VAPID key only | N/A | N/A | `push-routes.test.ts` |
| `POST /api/v1/push/subscriptions` | `requireAuth` + user rate limit (10/h) | Own `actor.user.id`, HTTPS host allowlist (`isAllowedPushEndpoint`) | `PushSubscriptionRequest` | Yes (`push.subscribe`, same tx) | `push-routes.test.ts` |
| `DELETE /api/v1/push/subscriptions/:id` | `requireAuth` | Filtered by `userId === actor.user.id` | `idParam` | Yes (`push.unsubscribe`, same tx) | `push-routes.test.ts` |
| `POST /api/v1/telegram/link-token` | `requireAuth` + user rate limit (10 / 15 min) | Own `actor.user.id` | N/A | **Missing** (Finding **F-3**) | `telegram-link.test.ts` |
| `GET /api/v1/telegram/link` | `requireAuth` | Own `actor.user.id` | `TelegramLinkStatusResponse` | N/A | `telegram-link.test.ts` |
| `DELETE /api/v1/telegram/link` | `requireAuth` | Own `actor.user.id` | N/A | Yes (`telegram.unlink`, same tx) | `telegram-link.test.ts` |
| `POST /api/telegram/webhook` | `X-Telegram-Bot-Api-Secret-Token` (`timingSafeEqual`) | Secret header checked before reading body; bot enforces private chats & linked user | Object check + grammY handlers | Yes (`telegram.link`, `telegram.unlink`, `sos.ack`, `telegram.mute`, `inbox_relay.create`, `blood_request.respond`) | `telegram-link.test.ts`, `quickhelp.test.ts`, `telegram-blood.test.ts` |
| `GET /api/v1/inbox-relay` | `requireAuth` | Filtered by `userId === recipient.id`, non-expired, unclaimed | `ListInboxRelayResponse` | N/A | `inbox-relay.test.ts` |
| `DELETE /api/v1/inbox-relay/:id` | `requireAuth` | Filtered by `userId === user.id` | `idParam` | **Missing** (Finding **F-3**) | `inbox-relay.test.ts` |
| `PUT /api/v1/donor`, `GET /api/v1/donor`, `POST /api/v1/donor/donations`, `DELETE /api/v1/donor/donations/:id`, `DELETE /api/v1/donor` | `requireAuth` + user rate limit (30/min) | `assertCan("donor.manage")` (non-admin self-service) + explicit `donor_listing` consent on `PUT` | `PutDonorRequest`, `LogDonationRequest`, `idParam` | Yes (`donor.put`, `donor.log`, `donor.unlog`, `donor.withdraw`, same tx) | `donor.test.ts` |
| `POST /api/v1/blood-requests`, `GET /api/v1/blood-requests`, `GET /api/v1/donor/requests`, `GET /api/v1/blood-requests/:id`, `POST /api/v1/blood-requests/:id/respond`, `POST /api/v1/blood-requests/:id/close` | `requireAuth` + user rate limit (30/min) | `canBlood()` via `assertCan` / `need()` (404 on unauthorized `/:id` lookups) | `CreateBloodRequest`, `RespondBloodRequest`, `CloseBloodRequest`, `idParam` | Yes (`blood_request.create`, `blood_request.respond`, `blood_request.close`, same tx) | `blood.test.ts`, `blood-audit.test.ts` |
| `GET /api/v1/admin/accounts`, `POST /api/v1/admin/invites`, `GET /api/v1/admin/outbox-stats`, `GET /api/v1/admin/health`, `GET /api/v1/admin/audit`, `GET /api/v1/admin/flags`, `PATCH /api/v1/admin/flags` | `adminOnly` (401 unauth, 404 non-admin) | `u.role === "admin"`; never reads shared summaries or subject health data | `AdminInviteRequest`, `PatchFeatureFlagRequest`, `CURSOR` regex | Yes on mutations (`admin.invite`, `admin.flag_update`) | `admin.test.ts` |

---

## 3. Observed Automated Check & Audit Results

All checks below were executed on 2026-12-12 against this revision.

### 3.1 Privacy, Security, and Server Test Suites

| Check | Exact Command | Result |
| --- | --- | --- |
| Web privacy & release gates | `cd apps/web && npx vitest run tests/privacy-gate.test.ts tests/release-gate.test.ts` | **Passed:** 2 files, 17 tests (`privacy-gate.test.ts` 9/9 with `.next` present; `release-gate.test.ts` 8/8). |
| Backend lint, types & privacy logs | `cd backend && uvx ruff==0.17.6 check --config ../ruff.toml . && uvx pyright==1.1.414 --pythonpath .venv/bin/python app && .venv/bin/python -m pytest -q tests/test_privacy_logs.py` | **Passed:** `ruff` clean, `pyright` 0 errors / 0 warnings, `test_privacy_logs.py` 6 passed. |
| Server unit + Postgres integration tests | `cd apps/server && npm ci && npm run lint && npm run typecheck && DATABASE_URL=postgres://sva:sva@127.0.0.1:55432/sva npm test` | **Passed:** 34 files, 329 tests, 0 skipped (includes `can.test.ts`, `rls.test.ts`, `audit.test.ts`, `auth.test.ts`, `errors-log.test.ts`, `ratelimit.test.ts`). |
| Repo privacy gate script | `bash scripts/privacy-gate.sh` | **Passed:** `PASS privacy gate: indexed files and application source`. |
| Site & docs link check | `cd site && npm run verify` | **Passed:** 4 HTML files, 88 local references, 80 Markdown links and 1 GitHub repo path across 97 source documents; 0 errors. |

### 3.2 Static XSS, Injection, and Secrets Scans

- **XSS / dynamic eval / raw SQL scan:**
  `rg -n "dangerouslySetInnerHTML|innerHTML|eval\(|new Function|sql\.raw" apps/web apps/server site --glob '!node_modules' --glob '!dist' --glob '!out' --glob '!.next'`
  - Zero occurrences of `dangerouslySetInnerHTML` or `innerHTML` in application source (`apps/web/AGENTS.md` and `scripts/privacy-gate.sh` only appear in docs/guard strings).
  - `new Function` appears only in the generated Tesseract.js worker bundle (`worker.min.js`, installed by [the OCR asset script](../apps/web/scripts/fetch-ocr-assets.mjs)) and comments in [zodConfig.ts](../apps/web/lib/zodConfig.ts) / `tests/privacy-gate.test.ts`.
  - `sql.raw` appears once in [worker.ts](../apps/server/src/notify/worker.ts) (line 49) interpolating the compile-time constant `STALE = "5 minutes"`.
- **Secrets and sensitive identifier scan:**
  - `scripts/privacy-gate.sh` and `rg` across `apps/`, `packages/`, `backend/`, `contracts/`, `deploy/`, `site/`, `docs/`, `scripts/` found zero `.env` files, zero private keys, zero live API keys, and zero non-fixture phone/Aadhaar/ABHA numbers (all phones use reserved `+9190000...` / `+9100000...` synthetic fixtures).
- **Container & build-arg hygiene:**
  - [apps/server/Dockerfile](../apps/server/Dockerfile) runs as non-root `USER node`, uses `npm ci --omit=dev`, and embeds no secrets.
  - [backend/Dockerfile](../backend/Dockerfile) runs as non-root `USER sva`, verifies SHA-256 checksums for all downloaded Hugging Face model files, sets `HF_HUB_OFFLINE=1 ORT_DISABLE_TELEMETRY=1`, and runs `uvicorn` with `--no-access-log`.

### 3.3 Dependency Audits

- **Node (`npm audit --omit=dev`):**
  - `apps/web`: `found 0 vulnerabilities`
  - `packages/db`: `found 0 vulnerabilities`
  - `contracts/ts`: `found 0 vulnerabilities`
  - `apps/server`: `1 moderate severity vulnerability` (`@hono/node-server` `1.19.10 - 2.1.2`, `GHSA-rmxm-3fg6-px4f`: `serveStatic` middleware bypass via double decoding; fix requires `@hono/node-server@2.1.11` major bump).
  - `site`: `4 moderate severity vulnerabilities` (`astro` `GHSA-mh32-jxcr-mh9f` attribute injection XSS, `GHSA-r3h5-4585-7x3w` `@astrojs/node` sibling file read; transitive `svgo` -> `css-select` -> `css-what` `GHSA-4x64-245j-54h4`, `GHSA-2xp8-p559-r942`, `GHSA-9j36-46c5-8qff`).
- **Python (`uvx pip-audit -r requirements.txt`):**
  - `backend`: `No known vulnerabilities found` (`sva-contracts 1.0.0` local path skipped from PyPI lookup).
  - `contracts/python`: `No known vulnerabilities found`.

### 3.4 Backup and Restore Verification

- **Status:** **Not run in this environment** because the `age` CLI binary is not installed on this workstation (`which age` returned missing), although `docker` and `postgres:18.7-bookworm` are present.
- **Exact operator verification command** (run on a machine with `age`, Docker, and `postgres:18.7-bookworm` pulled):
  ```sh
  bash deploy/scripts/verify-restore.sh <encrypted-file> <age-key-file>
  ```
  (Or `--latest <age-key-file>` with `BACKUP_STORAGE_ACCOUNT` and an active `az` login.) Code inspection of [backup.sh](../deploy/scripts/backup.sh) and [verify-restore.sh](../deploy/scripts/verify-restore.sh) confirms `umask 077`, direct pipe of `pg_dump -Fc` to `age` before touching disk, network-isolated (`--network none`) scratch container verification, and 30-day Blob expiry via [blob-lifecycle.json](../deploy/blob-lifecycle.json).

---

## 4. Prioritized Findings and Follow-up Tickets

| ID | Severity | Finding & Evidence | Proposed Follow-up Ticket (Owner) |
| --- | --- | --- | --- |
| **F-1** | **Medium** | **RLS backstop role (`sva_app`) is not used at runtime.** [0001_rls_shared_tables.sql](../packages/db/migrations/0001_rls_shared_tables.sql) creates `sva_app` (`NOSUPERUSER NOBYPASSRLS`) and forces RLS on `care_links`, `shared_summaries`, and `emergency_cards`, and `rls.test.ts` verifies policies under `SET LOCAL ROLE sva_app`. However, [compose.yaml](../compose.yaml) (line 64) and [compose.prod.yaml](../compose.prod.yaml) (line 50) pass the same owner/superuser `DATABASE_URL` to both `migrate` and `server`, and only `summary.ts` and `quickhelp.ts` set `app.user_id` (`services/care.ts`, `services/sos.ts`, `authz/can.ts`, and `jobs/` do not). | `chore(db,server): connect app server as non-owner sva_app role and set app.user_id/app.system in all services and jobs` (server/deploy) |
| **F-2** | **Medium** | **`clientIp` reads the leftmost `X-Forwarded-For` entry, allowing IP rate-limit bypass.** [ratelimit.ts](../apps/server/src/ratelimit.ts) (lines 51-55) splits `x-forwarded-for` and takes index `0`. When Caddy's `reverse_proxy` appends the client's real IP after a spoofed `X-Forwarded-For` header, an attacker can spoof `X-Forwarded-For` on every request to bypass the IP-keyed OTP send/verify rate limits in [auth.ts](../apps/server/src/routes/auth.ts) (lines 11-13) and pollute `ipHash`. (Account-keyed limiters on `invites`, `sos`, `push`, `telegram`, `donor`, `bloodRequests` are not affected.) | `fix(server): use rightmost trusted X-Forwarded-For entry in clientIp` (server) |
| **F-3** | **Low** | **Three server mutation endpoints omit `audit_log` rows.** `AGENTS.md` section 5 requires every server mutation to write an `audit_log` row in the same transaction. Currently missing on: `PATCH /api/v1/me` ([me.ts](../apps/server/src/routes/me.ts), lines 49-63), `POST /api/v1/telegram/link-token` ([telegram.ts](../apps/server/src/routes/telegram.ts), lines 54-80), and `DELETE /api/v1/inbox-relay/:id` ([inbox-relay.ts](../apps/server/src/routes/inbox-relay.ts), lines 32-36). | `fix(server): add transactional audit_log rows to PATCH /me, link-token, and inbox-relay delete` (server) |
| **F-4** | **Low** | **In-memory `RateLimiter` resets on container restart and does not bound map size between sweeps.** [ratelimit.ts](../apps/server/src/ratelimit.ts) (lines 18-49) clears OTP/invite/SOS/donor counters on restart and sweeps expired buckets only when `hit()` runs past `windowMs`. Acceptable for single-instance showcase scale; revisit before multi-replica scaling. | `chore(server): cap RateLimiter bucket map or move counters to Postgres before multi-instance deploy` (server) |
| **F-5** | **Low** | **Moderate npm advisories in `@hono/node-server` (`apps/server`) and `astro`/`svgo`/`css-what` (`site`).** Neither vulnerable path is exposed in Sva's runtime (`apps/server` does not use `serveStatic`; `site` is static-built at CI time), but lockfiles should be updated when major bumps are evaluated. | `chore(deps): upgrade @hono/node-server (>=2.1.11) and astro/svgo in site` (web/server) |
| **F-6** | **Info** | **Client bearer token and local health records are unencrypted in IndexedDB.** [token.ts](../apps/web/lib/account/token.ts) stores the session bearer token in `sva-auth` IndexedDB, and `sva` IndexedDB stores health records unencrypted (`SPEC.md` section 12.2). Documented explicitly in [privacy.md](privacy.md). | Tracked as post-1.0 item (`SPEC.md` 12.2). |
| **F-7** | **Info** | **CSP allows `script-src 'self' 'unsafe-inline'` for static Next.js export + Service Worker.** Required so HTML pages remain cacheable offline (`docs/release-gate.md`); mitigated by zero `dangerouslySetInnerHTML`/`innerHTML` and `zod` `jitless` mode. Also run `verify-restore.sh` once an operator tests a real encrypted backup archive. | `ops(deploy): run verify-restore.sh against first production backup and record result in docs/validation.md` (Akshay) |
