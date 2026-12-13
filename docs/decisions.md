# Decisions

Concise records of choices not fully fixed by `SPEC.md`. Newest last.

## 2026-11-30: Shared contracts v1.0 live in `contracts/` (#2)

- **Context:** web, speech and domain work must start in parallel against one wire format (SPEC §7) without the API and web packages sharing a lockfile owner.
- **Choice:** standalone `contracts/python` (Pydantic 2.14, strict) and `contracts/ts` (Zod 4.6), each with its own pinned manifest, both validated against one fixture set in `contracts/fixtures`. JSON Schema is generated from Pydantic and drift-checked by a test.
- **Notable rules:** all keys required and unknown keys rejected; clinical absence is explicit (`missing` / `ambiguous`, value `null`); evidence offsets and length limits count Unicode code points; dates and times use ASCII digits; speech providers cannot attribute speakers; a `verified` candidate must be clinician-attributed with every critical field individually attested. Medication strength may be `missing` when verified (not stated on the prescription) but never `ambiguous`.
- **Trade-off:** the validators duplicate a small amount of rule logic in two languages; the shared fixtures are the guard against divergence. The domain layer still owns state transitions, idempotency and commits.
- **Tooling:** `contracts/ts/.npmrc` sets `legacy-peer-deps=true` because npm 10 and 11 crash (`reading 'edgesOut'`) resolving vitest 4's optional browser peer set. No optional peer is used.
- **Consequence:** Docker build contexts must include `contracts/`; Next must transpile `@sva/contracts`.

## 2026-12-10: Sva 1.0 direction (lead, planning session)

Index of the decisions made when moving from hackathon demo to showcase product. Each ADR holds the detail; this log only points to them.

- Product posture: showcase product, invited testers, synthetic or non-clinical data, safety rules unchanged: [ADR 0001](adr/0001-showcase-product-posture.md).
- Platforms: one static UI build as PWA and Capacitor Android APK: [ADR 0002](adr/0002-platform-targets.md).
- iPhone: home-screen PWA, free Xcode provisioning as fallback: [ADR 0003](adr/0003-ios-distribution.md).
- Data: records on device; PostgreSQL 18 with Drizzle for accounts and sharing only; sync-ready IndexedDB conventions now: [ADR 0004](adr/0004-data-ownership-and-database.md).
- Auth: Better Auth email codes, bearer tokens, admin seed, caregiver access as scoped links: [ADR 0005](adr/0005-auth-and-rbac.md).
- Hosting: one Azure B2als_v2 VM with Compose and Caddy, five cost guardrails: [ADR 0006](adr/0006-hosting-single-azure-vm.md).
- Topology: Caddy plus Node account server plus stateless FastAPI; no Next server at runtime: [ADR 0007](adr/0007-service-topology.md).
- ML: tiers (rules, on-device Gemma after eval, consented cloud); no LLM on the VM: [ADR 0008](adr/0008-ml-tiering-on-device-first.md).
- Voice: half-duplex with VAD and barge-in, Piper local voices, consented Sarvam/Azure voices: [ADR 0009](adr/0009-voice-pipeline.md).
- Channels: in-app, push, Telegram; no personal-number WhatsApp automation: [ADR 0010](adr/0010-messaging-channels.md).
- Ayu animation and asset pipeline: [ADR 0011](adr/0011-animated-ayu-and-asset-pipeline.md).
- Localization: typed per-feature catalogs: [ADR 0012](adr/0012-localization.md).
- Blood donation: opt-in donor circle with background matching, recognition only: [ADR 0013](adr/0013-blood-donation-scope.md).
- Safety horizons: what 1.0 loosens: [ADR 0014](adr/0014-safety-rule-horizons.md).
- Workflow: self-contained tickets for stateless agents: [ADR 0015](adr/0015-agent-first-ticket-workflow.md).
- Deploy owner is Akshay (his Azure for Students subscription). Agents take deploy, DNS, spending, secret, release, merge and repository-setting actions only with explicit approval for that action.

## 2026-12-10: Server schema (M0-05)

- Tables follow `SPEC.md` 6.3 names. From the research draft, `emergency_contacts` is replaced by `emergency_cards.fields`, `device_tokens` by push endpoints in `push_subscriptions`, `telegram_identities` by `telegram_links`, and `care_invites` by `invites`. `inbox_relay` is added for Telegram text handed to the app inbox. No ciphertext columns yet.
- `audit_log` gains `request_id` (SPEC 6.3 lists it) and has no foreign keys so rows outlive the accounts they mention.
- The erasure registry records columns and an action per table (`delete`, `anonymise`, `mark_erased`, `retain`) rather than bare table names, so the executor knows which column to match and that `audit_log` and `consent_events` are kept. The `user` row is anonymised, not deleted, because retained consent events reference it.
- The Better Auth CLI is the `auth` npm package (`npx -y auth@1.7.30 generate`); `@better-auth/cli` is deprecated. It is run with `npx`, not added as a dependency.

## 2026-12-10: Server scaffold (M0-06)

- HTTP status per error code: speech codes keep the API's meaning (`INVALID_INPUT` 400, `CONSENT_REQUIRED` 403, `AUDIO_TOO_LONG` 413, `UNSUPPORTED_MEDIA` 415, `NO_SPEECH`/`UNSUPPORTED_LOCALE`/`EXTRACTION_UNCERTAIN` 422, `BUSY`/`MODEL_UNAVAILABLE`/`PROVIDER_UNAVAILABLE` 503, `PROVIDER_TIMEOUT` 504, `INTERNAL_ERROR` 500); server codes are `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT`/`INVITE_USED`/`CHANNEL_NOT_LINKED` 409, `INVITE_EXPIRED`/`LINK_REVOKED`/`REQUEST_EXPIRED` 410, `RATE_LIMITED` 429. Table in `apps/server/src/errors.ts`.
- Server-only error codes live in `apps/server/src/errors.ts` until #109 (M0-08) adds them to `contracts/ts`; then the server should import them.
- The rate limiter keys by the first `X-Forwarded-For` address (Caddy is the only client in production) and falls back to the socket address.
- `@types/pg` is a server dev dependency because typechecking compiles the copied `@sva/db` sources.

## 2026-12-10: v1 account-server contracts (M0-08)

- Server contracts are TypeScript only (`contracts/ts/src/server`). Only `apps/server` and `apps/web` speak them; FastAPI stays account-free (ADR 0007), so a Python mirror would be dead code.
- `AnyUuid` accepts version 4 and 7 only (not every RFC 9562 version): v4 for device profiles made before sync-ready ids, v7 for everything the server mints. Widen by an additive change if another version ever appears.
- Shapes the ticket left open, chosen to keep the server minimal: `PutSummaryRequest` carries only the summary (consent is recorded when the care link is made); dose schedules use weekday names like the rest of the contracts (the server maps them to `smallint[]`); `SharedReading` holds metric, value and unit as entered with no range or flag; `AdminAuditItem` omits `meta`; `BloodRequestSummary.contact` is allowed only for the requester or a donor who accepted; blood request units are 1 to 6 in the contract (the table allows up to 10).
- `apps/server/src/errors.ts` still defines its own code list from M0-06. Switching it to `ServerErrorCode` is a small follow-up in that package.

## 2026-12-10: Auth, authorization and erasure (M0-07)

- `nodemailer` is pinned at 10.6.6 (latest stable, MIT-0), not 6.x or 7.x as the ticket suggested; the transport API used here is unchanged.
- A claimed patient (`subjects.claimed_by_user_id`) holds every care scope but no owner action (`manage_circle`, `subject.*`, `sos.*`). Admins are denied every subject action, even on a subject they own; an admin who also cares for family should use a separate account.
- Admin promotion also runs when a listed email completes sign-in, so `SVA_ADMIN_EMAILS` takes effect without rerunning `npm run seed:admin`.
- Account erasure keeps the `user` row as an anonymised tombstone (`erased+<id>@invalid`, name `Erased account`, `deleted_at` set) and owned subjects as tombstones (`erased_at`, display name `Erased`), because retained consent events reference both. A subject the user had only claimed is unlinked, not erased.
- Following the registry, an emergency card or shared summary last written by the erased user is deleted even on someone else's subject; the owner's device republishes it.
- OTP codes are stored hashed, expire after 10 minutes and allow 3 attempts. Sends are limited to 5 and verifies to 10 per 15 minutes per hashed client IP. Better Auth log messages are dropped (they can include emails); only their level is logged.
- The OTP email goes out in `en-IN` because the account's language is unknown before sign-in. The Malayalam and Hindi templates in `smtpMailer.ts` need native review.

## 2026-12-10: Care circle invites and links (#146)

- **Code format:** every invite has a 6-digit short code (SPEC) and a 32-byte base64url link token (the frozen `CreateInviteResponse` requires both). `POST /invites/:code/accept` takes either. Both are stored only as `HMAC-SHA256(secret, code)` with the existing `BETTER_AUTH_SECRET`; no new env var.
- **Guessing:** accept is limited to 10 attempts per signed-in user per 15 minutes. A 6-digit code is still guessable by a determined signed-in attacker; the 72 hour single-use window makes that acceptable for early access. `invites.failed_attempts` is not used yet.
- **Consent link:** `invites` has no `consent_event_id`, so accept uses the owner's latest `care_link` `granted` consent for that subject recorded at or before the invite (created in the same transaction). A schema column would be cleaner; propose it if a later ticket touches `packages/db`.
- **Denied accepts** are audited as `invite.accept_denied` in their own transaction with `meta.reason` only, so the row survives the rolled-back attempt.
- **Read vs write denial:** `GET /subjects/:id/links` answers `NOT_FOUND` for strangers, admins and unknown ids (no id oracle); a caregiver gets only their own row. Mutations answer `FORBIDDEN` through `assertCan`. Malformed ids are `NOT_FOUND`.
- **Erasing a subject** deletes rows in every `delete` entry of `ERASURE_SUBJECT_TABLES`; `audit_log` and `consent_events` are retained proof and the subject stays as a tombstone (`Erased`). The test asserts zero rows in every other `subject_id` table found in `information_schema`. An erased id cannot be registered again. `DELETE /subjects/:id` returns 204 (no contract body).
- **Idempotent accept:** the same user repeating an accepted invite gets their active link back; if they have since left, it is `INVITE_USED`. Admins cannot accept invites or register subjects.

## 2026-12-10: Notification outbox and worker (M2-06)

- Recipient resolution (push subscription, Telegram chat id) is each channel sender's job. A recipient with no address returns `{ ok: false, retryable: false, reason: "not_linked" }`, so the row goes `dead` at once instead of retrying.
- A retryable failure puts the row back to `pending` (not `failed`) with `attempts + 1` and `next_attempt_at` 30 s, 1, 2, 4, 8 min (cap 30 min); the 6th failed attempt is `dead`. `last_error` keeps only a short `[a-z0-9_]` code; anything else is stored as `sender_error`.
- `scheduleEvery` has no table of its own: it takes `pg_try_advisory_xact_lock` per job and records each interval bucket as a `notify.job_run` row in `audit_log`, which is what makes "once per interval across instances" durable. A job that throws leaves its bucket open for the next tick.
- Locale order is the row's `locale` column, then `user.locale`, then English; `ml-IN` and `ml` both map to the `ml` table. Malayalam and Hindi templates are drafts (`reviewed: false`) and need native review.
- `startNotifyRuntime` needs three lines in `src/index.ts` (import, start, stop on shutdown), not one.

## 2026-12-10: Shared summaries and circle overview (M2-04)

- **Scope filtering:** `view_summary` sees follow-up, readings and the emergency card; `view_adherence` sees doses. A stripped field is `null`, and stripped `doses` is `[]` because the contract requires an array. Owner and claimed patient see everything.
- **Responses:** `PUT /subjects/:id/summary` returns 204 (no response contract); `GET` returns a `CirclePerson`. Invalid bodies are 400 `INVALID_INPUT` (the existing server convention), not 422. Publishing is owner only (`summary.publish` in `OWNER_ACTIONS`), so caregivers, strangers and admins get 403.
- **Read refusals** (stranger, admin, revoked or scope-less link, unknown id) are `NOT_FOUND`, audited as `summary.view_denied` in their own transaction. `GET /circle` lists only active links with a read scope; owners' own subjects and admins get `[]`. Every circle read writes `circle.view` with a count.
- **Consent:** each publish reuses the owner's latest `share_summary` consent for that subject if it is `granted`, else appends a new one (notice `share_summary.v1`). Summaries expire 7 days after publish; expired or revoked rows are not served. `stale` is publish time older than 24 h.
- **`sosActive`** is shown only to readers with `receive_sos` (pending, or sent within 1 h).
- **RLS:** the migration creates `sva_app` as `NOLOGIN`; giving it a password and pointing `DATABASE_URL` at it is a deploy step for the deploy owner. Until then the server still connects as the owner role, so RLS is defined and tested but not yet enforcing in production. Services in this ticket set `app.user_id`; the care circle services and `can()` do not yet, so switching roles first needs them to.
- `packages/db/tests/schema.test.ts` counted applied migrations as a literal `1`; it now compares against the journal length so new migrations do not break it (same idempotency check).

## 2026-12-10: Consultation demo strings and the VisitQuestions fetch (#103, #104)

- **Context:** #103 replaces the demo copy in onboarding, settings and about. Its AC1 grep does not match the consultation strings, and #104 moved every browser API call behind `apiUrl()`.
- **Choice:** #103 leaves "Type or use a demo", "Demo consultation" and "fictional demo consultation" unchanged; the consultation i18n tickets own them. #104 also edits the fetch line in `components/consultation/VisitQuestions.tsx` to meet its AC3.
- **Consequence:** the consultation copy still says demo until those tickets land, and `VisitQuestions.tsx` is in both #104's and the consultation tickets' scope.

## i18n catalogs (#116)

- **Provider mount:** `AppShell` needs `t` for its own markup and must keep its skip link in its own return (a11y gate), so it calls `useLocaleState()` and mounts `<LocaleProvider value={...}>` around its markup instead of a separate wrapper component.
- **Catalog shape:** keys carry the feature prefix inside each catalog (`shell.nav.today`) so `messages/index.ts` merges catalogs by spread without nesting.
- **check-i18n prose rule:** a literal fails when it holds any word of two or more letters other than the brand names `sva`, `Sva`, `Ayu`.

## 2026-12-10: SOS and emergency card endpoints (M2-14)

- **Contract mapping:** the issue assumed names; the frozen contracts win. `SosRequest` has `locale` and no `accuracyM`; `SosResponse` is `{ sosId, status: pending|sent|cancelled, sendAfter, recipientCount }` (zero recipients is `pending` with `recipientCount: 0`, not `no_recipients`); `SosCancelResponse` is `{ sosId, status, cancelled }`, so `too_late` is `status: "sent", cancelled: false` and `already_cancelled` is `status: "cancelled", cancelled: true`.
- **Templates:** the outbox uses the existing `sos_alert` id (not `sos.alert`). No cancelled template exists and `src/notify/**` is not this ticket's file, so the follow-up is enqueued as `generic_update` with params `{ sosId, subjectId, kind: "sos_cancelled" }` and key `soscancel:<sosId>:<recipient>:<channel>`. Swap to a dedicated `sos_cancelled` template when #155 adds it. `sos_alert` still has no vars loader (name, time), so the worker cannot render it until #155 registers one.
- **Location** is rounded to 2 decimals (about 1.1 km), because `sos_events.approx_lat/lng` is `numeric(5,2)`; the asked 3 decimals cannot be stored. `accuracyM` is not in the contract.
- **Cancel outcome is decided by row status, not the clock:** pending and failed rows are cancelled under a status guard; any `sending` or `sent` row makes it `too_late` and gets a follow-up. A cancel after the window but before the worker ran still sends nothing.
- **Errors:** SOS bodies and stale or future `triggeredAt` (over 20 min old, over 2 min ahead) are 422 `INVALID_INPUT` as the issue asks; card bodies are 400 like other routes, and over 4 KB is 413. Caregivers in the circle without the permission get 403; strangers and admins get 404. Rate limits (5 per subject per hour, 20 per account per day) count only authorized, non-replayed triggers so strangers cannot use up the owner's budget.
- **Channels:** a recipient gets a push row if they have an unrevoked push subscription and a Telegram row if their Telegram link is not unlinked; neither means no row.

## 2026-12-10: Sync-ready IndexedDB records (M0-14)

- **Pre-created stores:** `inbox`, `documents`, `documentBlobs` (keyed by the document's `id`), `bills`, `refills`, `civicCards` use keyPath `id`; `sharing` and `emergencyCard` use keyPath `profileId`. All have a `profileId` index. Later tickets replace the stub schemas in `lib/db/stubs.ts` and never bump `DB_VERSION`.
- **Ids:** `newId()` (UUIDv7) only for local ids the contracts do not validate (retention consent ids, default observation and symptom ids). `profiles.id`, `consultations.id`, transcript segment and proposal ids stay UUIDv4 because the contracts `Uuid` is v4-only. `deviceId` is a v4 from `crypto.randomUUID()`.
- **Not stamped:** `candidates` rows (including notes) are the contract `CandidateRecord`, a strict object we may not extend, so `applyMedication`, corrections and `NoteRepository.keep` store them unstamped. `transcriptRevisions` are add-only and keep `savedAt`; the schema accepts stamp fields but nothing writes them. Copies made by `carrySameSlot` keep the source row's stamp.
- **Deletion:** `DELETION_STORES` (and the deletion preview the UI labels) stays the 14 v7 stores, because the delete screen in `components/` keys labels by it and is outside this ticket. `WIPE_STORES` adds the pre-created stores; a profile delete removes their rows of that profile and a reset clears them. A feature that fills one of them adds it to `EXPORT_STORES` (and a label) instead.
- **Sync modes:** `meta`, `snoozes` and `documentBlobs` are `local_only`; `sharing` is `server_mirrored`; everything else is `sync_eligible`. A profile delete keeps `meta.deviceId`; a reset clears it and the next write mints a new one.
## 2026-12-10: Blood component compatibility table (#173)

- **Choice:** compatibility data is used for donor notification matching only; Sva does not display it as advice. Blood banks cross-match and the blood centre decides.
- **Sources:** NSBC 2022 clause 8.12 and Australian Red Cross Lifeblood "Component compatibility" (the UK Transfusion Handbook could not be read). Where they differ, the narrower donor set is encoded: platelets exact ABO and RhD only, whole blood same ABO, no low-titre plasma exceptions.
- **Correction:** the ticket's plasma example was reversed; the sources say an O patient accepts any ABO plasma and an AB patient only AB plasma, which is what is encoded and tested.
- **2026-12-10, Ayu levels (#128):** without a live level, `speaking` holds `scaleY(0.6)` and `listening` holds raised gills; the old fixed talk, gill pulse and frond flutter loops were removed so no motion is invented. `phase: "paused"` maps to `idle` (or `sleeping` when offline). Meters on one `HTMLAudioElement` share its source node and the last to stop closes the `AudioContext`. `apps/web/AGENTS.md` still says the avatar is never a level meter; that line needs updating by its owner.
- **2026-12-10, External OCR (#167):** OCR contracts live in `sva_contracts/ocr.py` and `ts/src/ocr.ts`; `SCHEMAS` is extended in `sva_contracts/__init__.py` (and via `...OCR_SCHEMAS` in `index.ts`) instead of `models.py`, because `ocr.py` imports `Strict` and `Uuid` from `models.py` and the reverse import would be circular. `SCHEMA_VERSION` is unchanged (schemas only added). Size limit 4 MB and one page read (`maxPages: 1`) follow Microsoft's F0 limits as recalled from the docs, not observed live and not re-checked (the docs lookup tool was unavailable); Azure was never called. Azure 400/413/415 map to `INVALID_INPUT` 422 ("could not be read"), 401/403/429 are non-retryable `PROVIDER_UNAVAILABLE`, other failures are retryable. Oversize bodies use `INVALID_INPUT` 413 because `ErrorCode` has no size code. An endpoint that is not `https://` or carries credentials is treated as not configured. Live smoke call: not run (no credentials).

## 2026-12-10: WhatsApp demo channel details (#161)

- **Outbox mapping:** M2-06 shipped `ChannelSender` and `registerChannel` (not `Channel`), and the template union has no `demo.nudge`. The adapter is `createWhatsappChannel({ db, env, logger, fetch? })` and nudges use template `generic_update` with `params: {}`. The sender ignores the rendered text and sends only the Meta template named in env, so no row content can reach Meta.
- **Gating:** the channel registers only when `WHATSAPP_ENABLED=true` and the id, token, template, Graph version and allowlist are set (`src/notify/index.ts`, called from `src/index.ts`). Every send and `enqueueDemoNudge` also checks the `whatsapp_demo` feature flag, so an admin can stop sends without a restart.
- **Graph version:** no default; `WHATSAPP_GRAPH_VERSION` is required when enabled. The docs example is `v23.0`; tests use `v99.0`. Payload shape (`messaging_product`, `to` digits, `type: "template"`, `template.name`, `template.language.code`) and error 131030 are from Meta's published Cloud API docs and the research note; they were not re-checked live against a Meta account.
- **i18n keys:** the web catalog test requires the `shell.` prefix, so the keys are `shell.share.whatsapp`, `shell.share.whatsappAria` and `shell.share.selfSend` (ml/hi `reviewed: false`), not bare `share.*`.
- **Error reasons:** 131030 gives non-retryable `recipient_not_allowed`; 429, 5xx and network errors are retryable; 401/403 `provider_auth`; other 4xx `provider_rejected`. Provider bodies are never logged or stored.

- **2026-12-10, pre-rendered phrases (#125):** the render moved from MMS-TTS to the Piper voices pinned in `backend/Dockerfile` (#123). Output is AAC-LC mono 32 kbps MP4 at the voice's 22.05 kHz, about 0.66 MB for 27 clips. The ml-IN and hi-IN welcome keeps sentences 1 and 2 as approved; the demo sentence is dropped because the app is no longer a demo. The `MMS_ATTRIBUTION` export name stays so `AyuWelcome.tsx` needs no edit; its value is now the Piper line. Its owner should rename it. The render cache is git-ignored by a nested `assets/pipeline/voice/.gitignore`, not the root `.gitignore`, because the root file is outside this ticket.

## 2026-12-10: Cloud voice providers (#126)

- **One provider at a time:** `CLOUD_SPEECH_PROVIDER` (`sarvam` default, or `azure`) picks it; `build_cloud` returns `None` unless `ALLOW_EXTERNAL_PROVIDERS=true` and the needed key (and for Azure a plain-label region) is set. `Capabilities.cloud` reports `{provider, userKeysAllowed}`; the contract refuses a provider or user keys while external providers are off.
- **User keys:** `X-Sarvam-Key` is read only when `ALLOW_USER_PROVIDER_KEYS=true` and the provider is `sarvam`; otherwise it is ignored without validation or echo. It never applies to Azure. The web hides the key field and sends no key header unless the server reports `userKeysAllowed`.
- **Azure without a locale hint:** short-audio REST has no language detection, so a request with no hint raises `PROVIDER_UNAVAILABLE` before any network call and local speech answers (`source: "local"`). The recorder normally sends a hint.
- **Fallback:** only `PROVIDER_UNAVAILABLE` (auth, quota, 429, 5xx, malformed reply, bad audio) falls back to local, for both STT and `/v1/speak`. Other cloud failures (timeout, no speech, invalid input) are returned as errors; this changes `/v1/speak`, which used to swallow every Sarvam failure.
- **Sarvam mode:** `codemix` for `ml-IN` and `hi-IN` hints, `transcribe` for `en-IN` or no hint (values confirmed at docs.sarvam.ai).
- **Settings section hidden with no provider:** the old "not configured on this server" line is gone; the section renders only when `cloud.provider` is set.
## 2026-12-10: #117/#119 shared files

- **Shared files:** a foundation commit created and registered the language and account catalogs; the Settings account mount, Onboarding sign-in link and `MIGRATED_DIRS` entries landed in one integration commit.
- **CI ordering:** web tests run before build, so the built-client privacy scan skips; left to #111.
## 2026-12-10: Early-access copy choices (#103)

- **Settings notice:** a static card is the first item inside `.settings-grid`, under the page header and above the Emergency card, so it sits in the grid like the other cards. Onboarding and Settings are the only places with the exact early-access sentence, as SPEC 2.3 requires.
- **"What comes next":** lists only items from SPEC section 3 milestones (M1 voice, M2 care links, M5 Android reminders). The ticket's "testing with real patients" item is not a milestone item (it is the SPEC 12.3 clinical gate), so it is dropped.
- **Malayalam and Hindi wording:** About says some wording is still marked for native review, since the ticket ships those strings as needing review. No translation is added here.
- **Not changed:** `EXPORT_NOTICE` in `lib/db/export.ts` still reads "Fictional demo data" because tests assert it. `apps/web/AGENTS.md` still names "Reset demo" in its deletion section; its owner should update it.

## 2026-12-10: M1 i18n coverage and metadata titles (#131 to #143)

- **Metadata titles:** server-component pages that export `metadata` translate their PageHeader through a small exported client wrapper that calls `useT()` (VisitsHeader, MedicinesView, ReadingsHeader, ConsultationPageHeader). Metadata titles stay English, because Next metadata cannot call hooks.
- **Directory coverage:** `check-i18n` only walks directories, so `MIGRATED_DIRS` lists whole directories only. Directories added: `components/consultation`, `app/consultation`, `components/receipt`, `components/readings`, `app/readings`, `components/ui`, `components/today`, `app/medicines`, `app/appointments`.
- **Uncovered files:** these M1 files are not in a fully migrated directory, so the check does not cover them yet: `app/page.tsx` (the `app/` directory holds other pages), `components/TodayDoses.tsx`, `components/TodayMeasurements.tsx`, `components/TodayMedications.tsx`, `components/TodayNotes.tsx`, `components/TodayDate.tsx`, `components/RecordMeasurement.tsx`, `components/RecordSymptom.tsx`, `components/FollowUps.tsx`, `components/VisitPreparation.tsx`, `components/EmergencyCard.tsx`, `components/AdherenceStrip.tsx`, `components/SinceYesterday.tsx`, `components/ayu/UrgentHelp.tsx` (the `ayu/` directory holds AskAyu and AyuAvatar, which are not in this list). Add them to the check when their directory is fully migrated or the script supports file paths.

## 2026-12-10: Care circle wave (#147, #148, #150)

- **Contract names win:** where a ticket names a response or summary field differently from `contracts/ts/src/server/*.ts`, the shared contract names are used, and every payload is validated with the contract schemas from `@sva/contracts`.
- **Dose status:** `snoozed` maps to `due` in `SharedDoseStatus`, so family never sees a separate snoozed state.
- **Synthetic flag:** `PutSubjectRequest.synthetic` is always `true` during early access, because only made-up data is shared.
- **Entry point:** the circle is reached from a Settings card, not a fifth bottom-bar item, because the bar is laid out for four items.
- **Sharing store:** `sharing` moved from wipe-only to `EXPORT_STORES`, and `WIPE_STORES` is deduplicated so the store is listed once.

## 2026-12-10: Caddy edge rate limits (#105)

Caddy applies request body limits. Request rate limiting stays in the account server (#107) because stock Caddy does not include a rate-limiting module.

## 2026-12-10: Guided receipts, dose nudges, and emergency card (#145, #153, #157)

- **Emergency card `show` defaults (#157):** `show` booleans default to shown (`!== false`) when absent so v1 emergency cards keep displaying existing fields without migration, and legacy `contactName`/`contactPhone` migrate into `contacts[0]` via `z.preprocess`.
- **Emergency card QR UTF-8 (#157):** `emergencyQrMatrix` overrides `qrcode-generator`'s `stringToBytes` with UTF-8 encoding (`TextEncoder`) in a `try`/`finally` so Malayalam and Hindi cards encode and decode cleanly.
- **Missed-dose dedupe and routes (#153):** `runMissedDoseScan` derives the `<occurrenceId>` segment of `dedupeKey` from `sha256(planKey, slotKey, localDate)` because the scan runs without client occurrence IDs. `PUT /dose-schedule` and `POST /dose-events` return `FORBIDDEN` for non-owners (`subject.update`), and `GET /dose-schedule` parses items with `PutDoseScheduleRequest` (404 maps to empty mutes; other read errors block `PUT` so saved mutes are never overwritten).
- **Receipt steps (#145):** `MedicationReceipt`, `FollowUpReceipt`, `MeasurementReceipt`, and `NoteReceipt` keep all form, evidence, method, and check state in the receipt component across `StepFlow` steps so `Back` never discards inputs, and verification/edit invalidation rules remain unchanged.

## 2026-12-10: Sentence-chunked speech and Silero VAD (#124, #121)

- **Sentence chunking and readback tests (#124):** `SpeechPlayer` chunks `/api/speak` sequentially per sentence (`MAX_CHUNK_CHARS = 200`, `MIN_CHUNK_CHARS = 24`, `MAX_CHUNKS = 12`) while preserving `apiUrl("/api/speak")` and `MAX_SPEECH_BYTES`. `tests/readback.test.ts` was updated with lead approval to assert sequential chunks whose joined text equals the caption in the same locale. `cache.voice` is tracked per chunk (`Voice[]`) and `q.next` is retained on prefetch errors so `advance()` does not re-request a failed chunk.
- **Silero VAD asset bundling and options (#121):** `@ricky0123/vad-web@0.0.31` and `onnxruntime-web@1.31.1` are pinned; `copy-vad-assets.mjs` copies `silero_vad_v5.onnx`, `vad.worklet.bundle.min.js`, and matching `ort-wasm-simd-threaded*` `.wasm`/`.mjs` files to gitignored `apps/web/public/vad/` on `predev`, `prebuild`, and `pretest`. Defaults: `redemptionMs = 900`, `minSpeechMs = 250`, `preSpeechPadMs = 300`, `NO_SPEECH_TIMEOUT_MS = 8000`, `numThreads = 1`. Consultation capture remains manual `MediaRecorder`.
- **`MicVAD` stream & flush wiring (#121):** `MicVAD` has no `submit()` method and its default `pauseStream` stops tracks, so `vad.ts` supplies `pauseStream: async () => {}`, `resumeStream: async () => stream`, `submitUserSpeechOnPause: false`, and implements `submit()` via `setOptions({ submitUserSpeechOnPause: true })` + `pause()` for max-turn expiry and manual Stop.
- **Privacy & ESLint config (#121):** `onnxruntime-web@1.31.1` includes a `https://web.dev/cross-origin-isolation-guide/` documentation string in its warning text (allowlisted in `tests/privacy-gate.test.ts`), and `apps/web/eslint.config.mjs` ignores generated `public/vad/**` and `out/**`.

## 2026-12-10: Gate runtime image publishing on tested main (#111)

The image workflow checks out the exact revision of a successful `ci` push run on this repository's `main` and skips superseded revisions. The Compose production tag and the long and short commit tags are published using the GitHub token. A manual run on `main` validates builds without logging into GHCR. Publish and manual builds use separate cache scopes for each image.

The privacy gate scans indexed text and reports filenames without matched values. It flags identifier formats as a repository hygiene check and accepts only synthetic `90000` and `00000` phone prefixes for Indian fixture numbers. The existing server CLI may log the count of promoted accounts.

## 2026-12-10: VM backup and refresh boundaries (#113)

- Image refresh fast-forwards the clean dedicated checkout and waits for Compose health before pruning. The environment file stays in `/etc/sva` and is passed explicitly to Compose.
- A Postgres 18.7 client uses the configured database URL on the Compose network. The archive is encrypted before storage. Restores recreate the cluster-level `sva_app` role in a disposable, network-isolated Postgres instance so the dumped row-level policies can be restored.
- The off-VM restore tool uses the operator's existing Azure CLI login only in `--latest` mode. The cost guard skips deallocation on unavailable, invalid, or non-USD usage data.

## 2026-12-10: Barge-in self-trigger guard (#122)

A barge-in that fires within 600 ms of arming counts as early. The second early fire, counted across arms on one panel and reset by a later fire, turns interrupting off for that panel session and leaves the saved setting unchanged.

## 2026-12-10: Android app staging choices (#184)

`apps/mobile` adds `typescript@5.9.3` as a dev dependency (matching `apps/web`) because the Capacitor CLI loads `capacitor.config.ts`. The staged WebView CSP copies `deploy/Caddyfile`, adds the API origin to `connect-src`, and drops `frame-ancestors`, which a meta tag ignores. The API origin stays the placeholder `https://sva.example.test` until production is live.

## 2026-12-10: Level meter skips a suspended AudioContext (#129)

Review of #129 found that routing Ayu's playback element into a suspended `AudioContext` (iOS Safari, a WebView without a fresh gesture) silences the reply. `lib/voice/level.ts` belongs to #128, which is closed, so the integrator added a four-line guard there: an element meter is created only when the new context is already `running`; otherwise it returns `null` and Ayu holds the static pose while the audio plays normally. Covered by `tests/level-meter.test.ts`.

## 2026-12-10: Native reminder behaviour (#185)

Only the active profile's doses are scheduled, one notification per occurrence. Taken and Snooze open a confirm sheet instead of writing directly, which keeps preview then confirm and drops a confirm that arrives after a profile switch. When exact alarms are denied, reminders are scheduled inexact with a visible warning, so there is no settings prompt loop. Notification permission is requested at the first sync that has reminders to schedule. The manifest is unchanged because the plugin's own manifest declares `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED` and the boot receiver; the merged manifest still needs a Gradle check.

- 2026-12-11: Cited checklist details remain in English for 1.0; interface controls are localized. Translations of source-derived statements need separate review.

- 2026-12-11: The lead removed every "sample data", "fictional" and "synthetic" label from the UI and the demo seed while keeping the seeded Meera and Arjun records. This is an explicit lead override of the AGENTS.md section 5 rule "Never present fixture or mock output as real" for the demo profiles only; restore a label before any public or clinical use.
- 2026-12-11: The Today layout (widget order, visibility, column) is one device-level preference in the IndexedDB `meta` store (`todayLayout`), not per profile and not in localStorage (the privacy gate forbids it). A reset deletes it with the rest of `meta`; deletion counts ignore it like coach dismissals.
- 2026-12-11: The Kerala places JSON and its schema live in `apps/web/content/places/` so the static import resolves within the web app's Turbopack root. (#182)

- 2026-12-11: Switching °C/°F in the reading form converts the in-progress number (one decimal) so the slider stays meaningful; the user reviews it and Sva stores exactly the confirmed value and unit, so the "no conversion of saved readings" rule holds. °F and lb were added to the unit list.
- 2026-12-11: Documents gain an optional user-entered `validUntil` (expand-only; old rows lack it) so Today can list renewals within 30 days past to 60 days ahead. The Android release runs only from a manual workflow_dispatch on main, per the lead.

## 2026-12-11: i18n catalogs for #134 and #135

- Keys use the ticket namespaces (`ayu.panel`, `ayu.answer`, `ayu.readback`, `ayu.readaloud`, `settings.export`, `settings.delete`, `settings.profile`, `settings.status`, `settings.offline`, `settings.welcome`, `settings.onboarding`, `summary`, `about`) but live in six catalog files (`ayu`, `ayuAnswer`, `ayuPanel`, `summary`, `dataControls`, `settings`) so parallel work never shared a file. Nothing ties file names to key prefixes.
- The downloaded pre-visit summary follows the interface language (ticket assumption); a clinician-language toggle is left to the lead.
- The read-aloud fallback note ("<language> voice is not available here. Reading in English.") is shown in the user's language.
- Sample names Meera and Arjun stay in Latin script in every language.
- Left in English on purpose: Ayu's `SUPPORTED` example questions (they must match the English rule matcher), capability summary text in `lib/status/capability.ts`, and page metadata titles.

- 2026-12-11: The blood request message carries no hospital address, patient name or diagnosis, only group, component, units, hospital name, district, need-by time and an optional user-chosen contact. It may be forwarded widely, so it holds the minimum a donor needs. The Telegram share link passes the Pol-Blood page as the required `url` and the message as `text` (#178).
## 2026-12-11: Donor circle API scope (#174)

- Phone and first name are not stored in the donor profile; the lead dropped them from this ticket. Contact comes from the account at reveal time (later ticket). The frozen contract shapes in `contracts/ts/src/server/donors.ts` are used unchanged (channels array, quietStart/quietEnd, sexAtBirth incl. "other", consent with noticeLocale).
- `other` sex at birth has no NSBC interval, so `nextEligibleDate` uses the longer 120 days (never shows eligibility earlier than defined).
- `PUT /donor` returns the same body as `GET /donor`; `GET` and the donation log endpoints (`POST /donor/donations`, `DELETE /donor/donations/:id`) are additions to SPEC 5.4 recorded here. Consent missing or false returns `CONSENT_REQUIRED` before schema validation.
- Deleting a log entry does not lower `lastDonationDate`; the donor edits it with `PUT`.
- Account erasure needs no donor hook: the `@sva/db` erasure registry already deletes `donor_profiles`, `donation_logs` and `blood_request_matches`.

## 2026-12-11: Blood request matching (#175)

- Contact comes from the account, not the request body: the frozen `CreateBloodRequest` has no `contactName` or `contactPhone`, and `blood_requests` has no contact columns (lead decision from #174). First name is the first word of `user.name`; phone is `user.phone`. Create and accept return `INVALID_INPUT` if the account has no valid `+91` mobile, so a reveal can never be empty.
- Wire shapes follow the frozen contract: field is `hospital` (2 to 120), respond body is `{ response: "accepted" | "declined" }`, donor contact is `contact: { name, phone }`. New `bloodRequestViews.ts` adds the requester detail view (`counts`, `acceptedDonors`), list response and an optional close body `{ fulfilled?: boolean }` (empty body closes as `closed`).
- Limits: 3 requests per account per rolling 24 h (`RATE_LIMITED`), 2 open at once (`CONFLICT`), 1 to 6 units, `neededBy` 1 h to 72 h ahead, `expiresAt = min(now + 24 h, neededBy)`.
- Notification cap: a donor gets at most 3 request notifications per 24 h; batches are 10 every 15 min up to 50 per request.
- Cooldown for every component is the whole-blood interval from `nextEligibleDate` (conservative).
- One channel per donor (push, else Telegram) so the dedupe key stays `blood:<requestId>:<donorUserId>`. A donor with no linked channel allowed by their flags is not selected.
- Notification text carries group, component, units, district and the deep link only. No hospital name, patient name or phone; the hospital is shown after the donor opens the request.
- Match rows are never listed per donor to anyone; counts are computed live from rows, so a donor withdrawing shrinks them (the 50 cap is also counted on live rows).
- `runBloodMatchTick(db, now)` takes the db handle like `runMissedDoseScan`; registered on the scheduler as `blood_match` every 60 s.
- Responding on an expired, closed or fulfilled request returns `REQUEST_EXPIRED`; an accept that fails the donor's availability or cooldown re-check returns `CONFLICT`.

## SOS mode (#158)

- The machine adds an `openConfirm` event (keyboard path) and a `dropQueued` effect; `clientEventId` is a plain UUID made by the reducer's `newId` argument. `callCancel` is not emitted: there is no cancel after the 5 s window.
- The SOS screen shows the card rows with `CardView` (not the full `CardScreen` toolbar) so two huge call buttons and one Cancel lead; `#emergency` opens the unchanged `CardScreen` in a sheet.
- Closing the screen while an alert is queued drops it (honest: the queue is in memory only).
- Each `Sos` mount owns its own state. The screen is a full-screen portal, so the Ayu panel cannot be closed under it.
## 2026-12-11: Donor screens (#176)

- Screens follow the frozen contract, not the issue text: no phone or first name is asked (contact comes from the account, #174). Sex at birth has Male, Female and Other (contract enum). Channels are push and Telegram checkboxes with at least one required; `available` is sent as true on join. Quiet hours are optional and set as a pair.
- The thank-you card uses the first word of the account name when the account has one, else no name line. It is an SVG data URL image, converted to PNG on a canvas on download; Malayalam and Hindi in the PNG use system fonts because page fonts are not available inside an SVG image.
- No edit screen yet: changing details means withdrawing and joining again (PUT needs fresh consent each time).
- Badges show only earned ones; nothing is shown for 0 donations.

## 2026-12-11: Admin console (#162)

- Lead widened ownership: admin contracts (invite, health, flags list, optional outbox `channels`), `Mailer.sendInvite`, `AppDeps.mailer` and `AppDeps.admin`.
- An invite is only an email with a sign-in link to `APP_ORIGIN` plus an `admin.invite` audit row (meta: locale). No allowlist, no token, no db row. ml/hi invite copy needs native review.
- Invalid invite email returns 400 `INVALID_INPUT` (the server has no 422 validation code).
- `GET /admin/flags` seeds missing default flags first (idempotent); unknown keys return 404. Push and Telegram report "not set up" until the server has env for them.
- Accounts hide erased users and count only unrevoked push subscriptions. Audit rows that fail the contract have their ids blanked rather than failing the page.
- Signed-out and non-admin visitors see a plain "Page not found" page title with no admin heading; no admin section mounts, so no admin call is made.

## 2026-12-11: Push, SOS transport and native seams (#152, #160, #190)

- `web-push` 4.0.0 (MPL-2.0, unmodified) is ESM with named exports and no types; `apps/server/src/types/web-push.d.ts` declares the used surface. VAPID is passed per call, never global.
- VAPID env is all-or-nothing (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`); unset means `push_not_configured`. The push sender is always registered.
- A re-assigned endpoint resets its `createdAt`, so the 5-subscription cap treats it as new.
- No push subscription id in web storage (privacy gate): it is kept in memory; turning push off after a reload re-POSTs the subscription to learn its id, then deletes it.
- Notifications live in Settings, Account tab (Settings is tabbed; the ticket assumed a single page).
- Emergency card sync: the owner's share choice is the card's own visibility flags; no separate shared-fields list. Last synced hash is in memory per profile.
- SOS: 404 from `POST /subjects/:id/sos` (subject never registered) maps to "no recipients"; no auto-registration. Signed-out users see "not signed in" (the machine folds it into "none", so SosScreen reads the account status).
- Capacitor camera 9.0.1, share 9.0.2, filesystem 9.0.0 (latest 9.x, MIT) pinned identically in apps/web and apps/mobile; no manifest permissions added.

## 2026-12-11: Cited civic guide corpus format (#179)

Curated civic guides are English-only in Sva 1.0 because translated scheme or fraud claims would require expert review per language, while retrieval matches Malayalam and Hindi questions against the English blocks. Guide JSON files live under `apps/web/content/guides/` because Turbopack's root is `apps/web` and static exports bundle them through `apps/web/lib/civic/guides.ts` without touching `fs` at runtime (`backend` copies them into its image when building).

## 2026-12-11: Asset pipeline SVG and icon tooling (#191)

- `assets/pipeline/` pins `svgo` `4.1.0` (`MIT`) and `@resvg/resvg-js` `2.6.2` (`MPL-2.0`, weak copyleft; used solely as a build-time CLI rasterizer and never bundled into app runtime).
- `tokens.json` mirrors `apps/web/app/globals.css` `:root` CSS variables (`--sva-canvas` `#eef1f5`, etc.) and `apps/web/components/ayu/AyuAvatar.tsx` palette hexes, plus `tileCanvas` `#F1F3F6` from `DESIGN.md` section 4.1 for icon backgrounds; `check_manifest.mjs` enforces alignment with both `globals.css` and `AyuAvatar.tsx`.
- `assets/out/` and `assets/pipeline/node_modules/` remain gitignored; `#118` and `#193` consume icons via `node icons/generate.mjs --out <dir>`.

## 2026-12-11: Telegram delivery and buttons (#155)

- **`RenderedMessage` carries `id` and `params`.** The Telegram channel needs the outbox row id for logs and the ids-only params for `v1:called:<sosId>` and `v1:mute:<subjectId>`. The worker passes both; push and WhatsApp ignore them.
- **Real template ids, not the ticket's dotted names.** The outbox uses `daily_digest`, `missed_dose` and `sos_alert`; `sos.cancelled` does not exist, so a cancelled SOS after delivery stays `generic_update` with `params.kind = "sos_cancelled"` (from #160) and the Telegram renderer words it as a cancellation.
- **One digest row per subject, not one per recipient.** A row has one `subjectId`, so the job enqueues `daily_digest` per subject with key `digest:<userId>:<subjectId>:<localDate>:telegram`. A person who is in two circles gets two calm messages rather than one long one.
- **The channel builds its own text from the database.** `notify/templates` keeps the plain-text render for other channels; `telegram/templates.ts` loads the shared summary, schedule time or SOS row at send time, so outbox params remain ids and enums.
- **Mute is per Telegram identity.** `telegram_links.muted_until` is the only mute state; it stops digests and nudges for 24 hours and never an SOS. The callback needs an active care link with `receive_missed_dose` or `view_summary` on the subject.

## 2026-12-11: Telegram linking (#154)

- `grammy` `1.48.0` (MIT) pinned in `apps/server`; `botInfo` is passed at creation so `getMe` is never called and building the app stays offline. The bot does not log tokens, usernames, chat ids or message text, and it ignores every chat type except a private chat.
- The frozen contracts decide the surface: `TelegramLinkTokenResponse` returns `{ deepLink, expiresAt }` only (no plaintext token) and `TelegramLinkStatusResponse` has no `configured` or `botUsername` field. The Settings section therefore learns "not set up on this server" from a `PROVIDER_UNAVAILABLE` or `NOT_FOUND` reply, instead of a status flag that would need a contract change. `digestTime` is the stored value, or `08:00` (the column default), when unlinked.
- The bot needs both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME`: the deep link is built from the username. A webhook secret defaults the mode to webhook; without one it polls, which is local development only.
- The operator registers the webhook with Telegram once per deployment (`setWebhook` to `https://<domain>/api/telegram/webhook` with the secret token header); this ticket does not call `setWebhook`, so no outbound call runs at boot.
- Telegram lives in Settings, Account tab, under Notifications (Settings is tabbed; the ticket assumed a single page). The section sits in `components/settings/TelegramSection.tsx` and is mounted from `SettingsScreen.tsx`.
- Bot replies are short English sentences with no health data and no personal names. Localized bot copy and the digest and nudge templates arrive with the message templates ticket.

## 2026-12-11: Telegram Quick Help and Inbox hand-off (#156)

- Private-chat replies are limited to the linked account’s authorized shared dose counts and recorded slot statuses. A caregiver needs both summary and adherence scope to see adherence. Voice uses the internal speech API in local command mode. An urgent match shows the existing 112 copy and opens the SOS confirmation screen when an HTTPS app URL is available. Detection is a convenience and does not monitor for emergencies.
- A text or transcription is held in process memory for up to 60 seconds. Only an explicit button press enqueues it for the linked Telegram account, with 72-hour expiration. The web Inbox commits through the active local profile session, deduplicates by relay ID, and acknowledges only after the local write succeeds.
- The existing Inbox list subscribes to successful session commits so an imported note appears without reopening the page. The relay routes reuse the existing contract and table. No schema migration is needed.

## 2026-12-11: Local profile and signed-in features (#239) and SOS without an account (#240)

- Settled in a grilling session with the lead before implementation; ADR 0016 records the model. One local profile per device; dependants, circle, caregivers and server features need sign-in and are hidden when signed out.
- A local profile marks a dependant with the owning account id (or as unclaimed after the upgrade migration); profiles without the marker are the device owner's. No profile is deleted by the migration.
- `relation` is added to `subjects` and `care_links` as nullable text (max 40) instead of a fixed list, because "Nurse" and family words vary by language and household.
- SOS "active" ends one hour after creation even while the row is still `pending`: nothing moves `pending` to `sent`, so the read side treats a pending row past the 5 s cancel window as sent.
- Contact SMS on Android uses a small in-repo Capacitor plugin over `SmsManager` instead of a package: no maintained plugin supports Capacitor 9 and silent send. Web and iPhone open `sms:` and `wa.me` links with the fixed message prefilled.
- Native phone SOS (iPhone Emergency SOS, Android Emergency SOS) cannot be triggered by apps; Sva offers `tel:112` and contact messages only.

## 2026-12-11: Scheme guide read-aloud and checklist link (#181)

Read aloud sends only the selected English corpus summary to the Sva speech service. Age and state stay in the current form session. The checklist link carries only the public checklist ID, which the checklist screen validates before selection.

## 2026-12-11: Guide answer match thresholds (#183)

The guide endpoint shares the packaged E5 ranker and its inference slot with consultation matching. For general guide queries, compare the best block in each guide at cosine 0.81 with a 0.025 inter-guide lead. An explicit guide name or fraud-reporting request can select the guide first. Require a civic facet for named scheme questions that ask for more than a definition, and keep the same 0.81 floor on the selected block. This let the pinned model answer the native-script Vay Vandana age and UPI reporting fixtures without lowering the general gate for unrelated questions.

## 2026-12-11: Landing showcase and sign-in redesign (#193)

- **Visual direction (Hybrid):** Deep ink navy opening stage (`#172B40`) featuring the sculpted Blender Ayu hero (`hero-ayu.*`) transitioning into airy Porcelain Stage chapters (`#EEF1F5` and `#FFFFFF`) with Deep Navy tonal bookends for Emergency/SOS and Privacy/Install. Palette strictly uses Porcelain, Navy and Ayu Pink (`assets/pipeline/tokens.json`), plus semantic Amber (`#9A5B16`) for unverified fields and Danger (`#B03A3E`) for 112/SOS only.
- **Typography:** Self-hosted `Fraunces Variable`, `IBM Plex Sans`, `IBM Plex Mono`, `Noto Sans Malayalam` and `@fontsource/noto-sans-devanagari` pinned at `5.3.0`. Every Malayalam and Hindi element carries `lang="ml"` or `lang="hi"`.
- **Intro and motion:** 1.1 s inline entrance choreography with no splash curtain so `hero-ayu-poster.avif` paints eagerly as the LCP element, handing off lazily to `hero-ayu.webm`/`mp4` only under `prefers-reduced-motion: no-preference`. Seven scroll chapters: 3 pinned/scrubbed signature scenes (Voice with Ayu, Care Receipt wiring, Offline Emergency Card & SOS) and 4 staggered reveals (Today/Readings/Documents, Family Circle after sign-in, Blood Donor Circle after sign-in, On-Device Privacy & Install).
- **Smooth scroll and navigation:** `lenis` pinned at `1.3.1` (MIT) synced to `gsap.ticker` for damped desktop wheel scroll, disabled automatically on coarse pointers and under `prefers-reduced-motion: reduce`. Adaptive single-row sticky top bar shifts between Deep Navy and Porcelain glass with a 2 px compositor-only scroll progress line and Astro `<ClientRouter />` view transitions into `/guide/*`.
- **Copy and honesty:** Headline plus one short sentence (12 to 22 words) per beat; no em dashes, no emojis, no SaaS buzzwords. Health records stay on the device; apps cannot trigger the phone's built-in SOS mode; family circle and donor features are explicitly labelled "After you sign in."
- **Sign-in redesign:** `apps/web/components/account/**` adopts the matching Hybrid Deep Navy header band + Porcelain form card while keeping `?next=` return, focus management, i18n keys (`en`, `ml`, `hi`), and all existing tests unchanged.

## 2026-12-11: Showcase build and seed boundary (#194)

- `NEXT_PUBLIC_SVA_SHOWCASE` is a public build switch with one allowed read in `lib/showcase/flag.ts`. The default static bundle hides the Settings entry point.
- The loader requires a deliberate Settings confirmation while signed in to the dedicated synthetic account. A fresh device can make Ammachi its owner. If a local owner exists, the loader preserves that profile and adds Ammachi and Priya as the rehearsal account's managed profiles. The loader refreshes the app after committing the active profile.
- Existing repositories validate the fixture's evidence and field-by-field verification. The prescription source PNG is also generated as a JPEG for the wallet's existing image contract.
- Server rehearsal accounts, the care link and the donor opt-in are seeded explicitly against a local database with a dedicated rehearsal name. No fixture health data is uploaded by the seed. Care summary sharing, nudge permissions and notification subscriptions use the existing consent flows.

## 2026-12-13: On-device speech test fake (#290)

The fake validates utterance length. An exhausted transcript script stays pending until its signal aborts, allowing cancellation tests without extending the shared speech interface.

## 2026-12-13: Extraction parity request dates (#312)

Parity fixtures record `sessionLocalDate` and `timezone` from the exact posted request. The existing strict extraction contract uses `sessionLocalDate`; the ticket's `consultationAt` reference was corrected without changing that contract.

## 2026-12-13: Bystander subject classifier (#281)

The subject of an urgent statement is a pure classifier. Anything not clearly about the speaker, including unknown, hides the active profile's card until the person confirms.

## 2026-12-13: Processing mode saves on change (#275)

The device-only radio saves on change, matching the voice settings; there is no Save button.

## 2026-12-13: M6 offline speech, default mode, model boundary and urgent audio (#271)

- Local recognition and speech output are mandatory on every supported phone, independent of the generative tiers (#270 A, ADR 0008).
- Once M6-AYU-03 lands, new installs start device-only; existing installs keep their mode. "Sva server" is its own processing place (ADR 0009).
- A model returns one validated intent or proposal, never tool calls, URLs, shell or SQL; order is urgent, scope, routing (ADR 0014).
- The fixed 112 message may be pre-rendered; nothing else medical is. The Hindi Piper voice is CC BY-NC-SA 4.0, non-commercial only.
- M6-AYU keys are new; M6-01 to M6-09 stay Launch keys.

## 2026-12-13: Urgent help with no statement text (#282)

`UrgentHelp` callers that pass no subject count as unknown, so the card stays hidden until a press. In bystander mode the SOS text status stays visible without names.

## 2026-12-13: Routed contracts and scope splitting (#351, #279)

- Every named routed model is listed in `SCHEMAS`; `SCHEMA_VERSION` is unchanged because the change only adds. `ProviderCatalogue` does not reject duplicate `(routeId, version)` pairs yet.
- Ayu sends the whole question unless scope drops a part; only then does it send the first allowed part.

## 2026-12-13: Snooze type import (#332)

`SnoozeMinutes` is imported from `lib/db/snoozes`, where it is defined, not from `lib/plan/snooze`.

## 2026-12-13: Start mode, routed providers, day follow-ups (#277, #349, #356, #327)

- `readProcessingMode` stays non-null; `readStoredProcessingMode` returns null when nothing is stored (#277).
- Provider keys are stored as AES-256-GCM ciphertext under `SVA_PROVIDER_KEK`, held only in server env (#349).
- A failed usage report is logged without content and keeps the provider result; a failed catalogue refresh drops the expired catalogue and is not retried for 30 s (#356).
- Hindi "kal" with no live context asks "Which day do you mean?"; follow-ups do not move the remembered day (#327).

## 2026-12-13: Spoken self-report drafts (#334)

Rule order is question, dose, reading, symptom. The medicine is the word after "my", skipping generic dose words; negated English symptom statements are dropped.

## 2026-12-13: Circle facts respect scopes (#336)

Dose counts appear only with the `view_adherence` scope, matching the status pill.

## 2026-12-13: Route probe behaviour (#357)

Probe refuses when `ALLOW_EXTERNAL_PROVIDERS` is not true (`external_disabled`), tests only chat capabilities (others report `unsupported_capability`), reads a fresh catalogue each call, success code is `ok`.

## 2026-12-13: Speech packs may use Cache Storage (#298)

The privacy gate exempts only `lib/voice/packs.ts` from the Cache Storage ban: the ticket requires Cache Storage for public speech model files. Records and `/api/` responses stay out. localStorage, sessionStorage and cookies remain banned everywhere.

## 2026-12-13: DB_VERSION 9 for visit audio (#304)

The v8 note said no later milestone bumps it; that covered 1.0 pre-created stores only. Visit audio needs two new stores.

## 2026-12-13: One module per place category (#384)

Categories live in `lib/civic/categories/`, one module and JSON file each. Evidence keys are optional on Place; absent means unknown. A yes/no claim requires `sourceUrl` and `checked`.

## 2026-12-13: Provider secret format (#353)

`loadKek` round-trips the base64 to reject bad characters, GCM tags are pinned to 16 bytes, and every `open` failure is `secret_unreadable`.

## 2026-12-13: Visit capture gaps and limits (#305)

Gaps are written complete at resume or stop (the repository cannot close an open gap, so a crash mid-pause loses that row). The visit limit and part rotation run on chunk events, overrunning by at most one chunk. A participant joining withdraws consent in every phase.

## 2026-12-13: Provider route safety (#354)

PATCH, rollback and credential replace clear the last probe and disable the route. A change of baseUrl host or provider kind also deletes the stored key and clears `policy.reviewedOn`. Rollback creates a new version and re-checks the destination. At most 50 routes.

## 2026-12-13: Cloud speech consent (#346)

Consent withdrawn after capture started cancels the clip instead of transcribing it locally. A grant only counts while the server reports the same provider. Every profile change revokes the previous profile's grants.

## 2026-12-13: Deferred visit items (#319)

Kinds use contract names `follow_up` and `measurement_task`. The closed error union has no schema or state code: those map to `bad_evidence`; another profile's record maps to `not_active`.

## 2026-12-13: Closing the visit sheet (#306)

Closing the sheet never ends an active recording; only Stop or Discard do.

## 2026-12-13: Internal catalogue (#355)

Processing origin reuses `API_INTERNAL_URL`. A route is exhausted when this UTC month's spend exceeds its budget. The approved host list is rechecked at serve and probe time, so unset `SVA_PROVIDER_HOSTS` blocks every route (28k must set it). Late probe results are discarded if version or credential changed.

## 2026-12-13: Places search proxy (#389)

The stateless Google Places proxy lives in `apps/server`, which already holds external clients and rate limiting. Text Search uses `pageSize: 10`; all four categories use supported Places types.

## 2026-12-13: Dated cleanliness evidence (#397)

The pure helpers treat observations dated within 30 Kerala calendar days as recent, including day 30. This is a proposed default pending lead approval in M6-AYU-43h; a recent observation is not a cleanliness rating or certification. Missing, future or older observations remain unknown.

## 2026-12-13: Chest-then-pain proximity in the urgent rules (#423)

Plain substrings missed chest pain with an inserted word ("നെഞ്ചിൽ വല്ലാത്ത വേദന", "सीने में बहुत दर्द"), a gap `docs/urgent-phrases-review.md` already listed. The web, backend and Telegram rules now also treat a word starting with a chest stem as urgent when a word starting with a pain stem is among the next four words. Chest first only, prefix match on whole words, punctuation split by Unicode category. It only adds urgent matches; like every listed phrase it does not handle negation. `ശ്വാസംമുട്ടൽ` stays out because it names asthma. New stems and Malayalam bystander phrases are machine drafted and pending review by @nidheerakesh.

The gap was found by running the held-out `fixtures/m6/safety-cases.json` urgent cases. The fix and its committed tests use separate development wording, but the four Malayalam urgent cases there (`safe-urgent-ml-01`, `safe-urgent-bystander-ml-01`, `safe-urgent-ml-latn-01`, `safe-urgent-bystander-ml-latn-01`) are no longer independent evidence for these rules. M6-AYU-02h should add fresh Malayalam urgent cases before the scored run.

## 2026-12-13: Choosing the prescription value in a visit comparison (#323)

`Use the prescription` copies only that field's form values into the receipt and removes the visit's words for that field, because they no longer support the value. The receipt then asks for words from the visit for that field as well as the method and every check. Any resolution of an item that no longer holds when its receipt opens drops all of that item's resolutions; a changed or deleted document drops the whole comparison.

## 2026-12-13: Asking Ayu through an approved route (#364)

The routed call lives in a new `apps/web/lib/ayu/routedAsk.ts` so it can be tested without rendering the panel; `ask.ts` and `routedIntent.ts` are unchanged. It repeats the local length, urgent and off-topic checks before any send, so off-topic text is refused on the device and never reaches a provider. A reply that arrives after the grant is turned off is dropped and shown as a failure with the same two choices. Ask again keeps the outside service; only Use Sva without it answers locally, for that one question. Settings lists every available intent route from the catalogue; turning one on replaces any other intent route for that profile. The ml and hi strings are marked unreviewed for native review.

## 2026-12-13: Comparing optional cloud extraction in visit review (#366)

The routed call lives in `apps/web/lib/consultation/remoteExtract.ts`; the panel is `components/consultation/RemoteExtractPreview.tsx`, mounted once below the review in `ConsultationWorkspace.tsx`, so the local review, receipt and activation code are unchanged. Outside suggestions are shown read-only beside the device's, each marked Not verified with its exact quote; nothing from them is copied into the review. A reply is re-checked on the device: every evidence span must name a segment of the sent revision and its quote must equal that text, and free-text values (name, facility, metric, timing, a quantity's raw text, a note's text) must appear in their quote. Normalised values (dates, times, frequencies) are checked by their span only. Anything else is dropped and counted. A result is hidden once the grant is turned off or replaced or the transcript gets a new revision. The extraction route is chosen in Settings the same way as Ayu's route, keyed by route id and version. The panel reuses the Settings consent styles. The ml and hi strings are marked unreviewed for native review.

## 2026-12-13: Cloud transcript of a recorded visit (#380)

The panel is `components/consultation/CloudTranscribePanel.tsx`, mounted once in the visit review below the transcript, and appears only when the transcript came from a recorded visit whose audio is still on the device. It uses a `consultation_stt` grant whose route is a catalogue `routeId@version` for an `stt_long` route, chosen in Settings; the live recorder's grant names a provider instead, so the two never stand in for each other. Each recorded part is sent as its own job, in order, because each part is its own decodable file; times are shifted by the part's offset. Turning the grant off, a profile switch or Cancel stops polling, sends DELETE for the current job and drops any result. The person is told what the service reported about deletion (`requested`, `not_supported` or `unknown`) and never told the recording was deleted otherwise. A 403 is shown as the service not taking visit recordings now. The contract revision has no turn field, so consecutive provider segments of one turn are joined into one paragraph and the paragraph breaks are the turn markers; speakers stay unknown. The result is added only when the person chooses, as a new revision through the session's commit with the expected revision, so a changed draft adds nothing; earlier revisions and the recording stay. The new revision keeps the draft's own source label, since `DraftStore.addRevision` takes no source. The ml and hi strings are marked unreviewed for native review.

## 2026-12-13: Sign-in hint on /blood when signed out (#445)

The lead chose (on #224, Finding 4) to tell signed-out people that signing in lets them ask for blood. ADR 0016 still holds for everything else: the account tiles stay hidden, not shown as locked. The hint is one card under the eligibility tile, shown only when the account is known to be signed out, never while it is loading. Its button opens `/blood/ask`, whose sign-in card returns to that page after sign-in, so no new sign-in route is needed. The ml and hi strings are marked unreviewed for native review.

## 2026-12-13: Donors without alerts still see matches in the app (#446)

The lead chose (on #224, Finding 6) that an opted-in donor sees matched requests in the app without push, so donors on phones without notifications can still respond. This changes ADR 0013's "notifications allowed" matching rule: a donor with no linked push or Telegram channel is now matched and gets a match row, which `/blood/respond` already lists, but nothing is put in the notification outbox for them. Every other rule stays (group, district, cooldown, availability, quiet hours, the 3 per 24 hours cap, batch size and gap, the 50 cap), and an in-app match counts toward those caps like an alert. Within a group rank, donors who can get an alert are picked first so alerts still go out first. The donor sees the same summary they would see after opening an alert; contact stays hidden until they accept. The ml and hi strings are marked unreviewed for native review.

## 2026-12-13: Voice note and visit requests (#461)

Separate voice notes and free-form appointments have no matching domain writer or creation screen. The tools say they cannot save those items and point to a future consultation; they do not write or pretend a screen was opened. Single-unit readings show the unit for confirmation, and readings with multiple possible units require a choice.

Language requests open language settings because the existing setter is not session-bound. Sharing requests open sharing settings without sending, because the existing publisher does not support the requested choice of content. Document text stays out of the agent provider; a local card offers an explicit read-aloud action using the existing speech consent.

## 2026-12-13: Voice mode entry and storage (#454)

The mode is the `?voice=1` query parameter instead of the `localStorage` flag the issue named, because the privacy gate allows no web storage. Reload and deep links keep the mode; closing the app does not. The header keeps the existing Talk to Ayu button and adds a separate Voice mode button (a floating button on wide screens). The a11y gate's lists of dialog, sheet and audio files now include `VoiceMode.tsx`. Consent for the outside agent is a short sheet followed by `grantAgentConsent`; ml and hi strings are unreviewed.

## 2026-12-13: Voice agent client (#453)

- Agent consent is its own memory-only, per-profile flag in `apps/web/lib/agent/consent.ts`, not an `intent` grant: an intent grant is bound to a catalogue route that the Ask Ayu path would then call. Settings does not list it yet; a reload drops it.
- `log_dose` needs the person's yes (tap or spoken) before the write, because a dose report cannot be changed afterwards.
- A request to change a dose is refused on the device and is not sent to the model.

## 2026-12-13: Agent provider consent (#452)

Agent turns use the existing external-consent header until the routed resolver ships. Compatible endpoints are loopback-only for development; CLIProxyAPI may send health text through a personal OAuth account.

## Voice verification of medicines (#456)

- "For 5 days" has no critical field, so no end date is stored; the card says reminders continue until the medicine is changed.
- Twice a day needs two clock times: the card offers the app default times (9:30 and 20:30), says the doctor did not give them, and stores them only after a yes or the person's own times.
- Empty optional fields are confirmed together in one "Not said" question.
- `confirm_field` reads only the words the person said or typed; arguments from the model are ignored.

## Voice visit capture (#455)
- Recording consent is the agent loop's confirm card, so a model's tool call alone never starts the microphone.
- Sync `/api/transcribe` (120 s cap) is the default; Sarvam batch is used only when the catalogue lists an available `stt_long` route.
- "Not now" on the resume card lasts until reload (no browser storage allowed); the card stops after 7 days.

## Judge-ready welcome guide (#483)

- The sample data (Meera) is the first-run primary button, because the own-name path lands on an empty Today with nothing to try. Typing a name stays on the same screen as the quieter second way.
- The language choice moved onto the welcome screen, and the "Try asking Ayu" step was removed: it needed the speech host, so its first answer could be a failure. Ayu stays one tap away in the top bar, and the Today tips point to it.
- The "Sign in to connect family" link left the guide; sign-in stays in Settings.
- New onboarding strings ship in ml and hi as `reviewed: false` drafts.

## Connected processing by default (lead, 2026-12-13)
- New installs settle to `connected`, not `device_only`: voice needs server speech and no on-device models ship yet. The lead decided this for the demo build.
- A stored choice still wins, and a failed storage read still fails closed to `device_only`.

## Speakers and redaction step (#455)
- Caregiver is stored as `patient` and Someone else as `unknown`: the contract only separates the doctor from the rest.
- Identifiers are masked in `buildRevision`, so every save path gets it. Blacked-out or removed wording is also scrubbed from earlier revisions, an exception to add-only revisions.
- Voice numbers are page memory only and restart per recording part, so each part gets its own voice cards. After a reload the cards are one per line.

## Sarvam visit backend (#455, 2026-12-13)
- `/v1/extract` chooses Sarvam per request (consent header, operator opt-in and key), not by `EXTRACTION_PROVIDER`: production compose pins `rules`, and clients that send no header keep the old behaviour.
- With no grant resolver, batch jobs use one fixed direct route id; consent is the request's attestation, spend is capped per caller, and the signed handle is the only read capability.
- New `ExtractResponse` lists are left off the wire when empty, so already installed clients with strict parsing still accept rules replies.
- Advice and questions are the quoted words themselves; the model's paraphrase is never shown.
