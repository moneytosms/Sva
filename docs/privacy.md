# Sva 1.0 Privacy, Consent, and Data Posture

- **Last updated:** 2026-12-12
- **Applies to:** Sva 1.0 early-access showcase build (web PWA, Capacitor Android shell, account server, stateless voice/OCR API, and Telegram bot)

> **Honest scope:** Sva 1.0 is for **synthetic data and invited testers only**. Health records stored in your browser or phone are **not encrypted at rest**. Sva is **not clinically validated** and is **not certified compliant** with India's Digital Personal Data Protection (DPDP) Act, DISHA, or HIPAA. Formal DPDP legal review against the Gazette rules, data processing agreements, and independent clinical/penetration gates are deferred before any real-patient use (`SPEC.md` section 12.3).

---

## 1. Where Your Data Lives (Data Residency)

Sva separates **health records** (stored on your device) from **account and sharing records** (stored on the Sva server only when you opt in).

### 1.1 On your device (IndexedDB `sva`, database version 8)

All personal care records live in browser IndexedDB (`sva` database) on your device and stay there unless you explicitly publish a minimal shared view or delete them ([apps/web/lib/db/idb.ts](../apps/web/lib/db/idb.ts)):

- Profiles (`profiles`, marked `synthetic: true`) and active profile selection (`meta`)
- Retained consultation drafts, append-only transcript revisions, and retention consent records (`consultations`, `transcriptRevisions`, `consents`)
- Extracted proposals and verified care plan items (`candidates`, `medicationPlans`, `followUps`, `measurementTasks`)
- Self-reported adherence, reminder times, snoozes, measurements, symptom notes, and refill counts (`doseReports`, `reminderPrefs`, `snoozes`, `observations`, `symptoms`, `refills`)
- Document wallet metadata, OCR text/boxes, and uploaded photo/PDF blobs (`documents`, `documentBlobs`)
- Local voice/message inbox (`inbox`), local emergency card draft (`emergencyCard`), family sharing settings (`sharing`), medical bills (`bills`), and 1930 cyber-fraud report drafts (`civicCards`)

Separately:
- `sva-auth` IndexedDB stores your optional Sva account bearer token so you stay signed in across reloads ([token.ts](../apps/web/lib/account/token.ts)).
- Session-only consultation drafts (`MemoryDraftStore`), offline SOS queue entries (`lib/sos/send.ts`), and opt-in cloud speech toggles/keys (`lib/voice/cloudSpeech.ts`) live in **page memory only** and clear when you close or reload the tab.

**Important:** Browser IndexedDB is **not encrypted at rest**. Anyone with unlocked access to your device or browser profile can read stored records. Use OS device lock and keep real patient data out of Sva 1.0.

### 1.2 On the Sva server (PostgreSQL 18, Central India VM)

Signing in is optional; all on-device features work without an account. When you create an account or use sharing, Telegram, SOS, or the blood donor circle, the server stores only what delivery and authorization require ([packages/db/src/schema](../packages/db/src/schema/index.ts)):

| Server tables | Purpose and contents |
| --- | --- |
| `user`, `session`, `account`, `verification`, `jwks` | Better Auth sign-in identity (email, hashed OTP, optional name/phone/locale/timezone, role `user` or `admin`). |
| `subjects`, `care_links`, `invites` | Profile ID link, display name, caregiver scopes (`view_summary`, `view_adherence`, `receive_sos`, `receive_missed_dose`, `edit_emergency_card`), and keyed HMAC hashes of invite codes/tokens. |
| `consent_events` | Append-only proof of server consents (`care_link`, `share_summary`, `donor_listing`) with notice version, locale, hash, channel, and timestamp. |
| `shared_summaries`, `emergency_cards` | Minimal allowlisted summary snapshot (7-day TTL) and only the emergency card fields the owner toggled on to share. |
| `dose_schedules`, `dose_events` | Minimal reminder schedule and reported status for missed-dose caregiver nudges (no full history). |
| `sos_events` | SOS trigger/cancel state and optional coarse coordinates rounded to 2 decimal places (~1.1 km). |
| `push_subscriptions`, `telegram_links`, `telegram_link_tokens`, `notification_outbox` | Notification endpoints (allowlisted push hosts), linked Telegram chat ID, SHA-256 hashed 10-min deep-link tokens, and queued delivery metadata (IDs/enums only, no health payloads in outbox params). |
| `inbox_relay` | Telegram quick-help text or voice transcripts waiting for pickup by your device (72-hour maximum TTL, deleted when pulled). |
| `donor_profiles`, `donation_logs`, `blood_requests`, `blood_request_matches` | Opt-in donor group, Kerala district, sex at birth, last donation date, quiet hours, active blood requests (24 h expiry), and match status. Contact phone is revealed only after a donor accepts. |
| `audit_log`, `feature_flags` | Actor ID, role, action enum, outcome, subject/resource IDs, request ID, HMAC `ip_hash`, and safe metadata counts/enums (no health text, emails, or tokens). |

### 1.3 Ephemeral processing (FastAPI `api` service)

Audio sent to `/api/transcribe`, text sent to `/api/speak`, `/api/extract`, `/api/intent`, `/api/guides/answer`, or `/api/question-matches`, and photos/PDFs sent to `/api/ocr/extract` are processed in memory and discarded immediately after the response is returned. The API container runs with `--no-access-log` and a read-only root filesystem, and does not write patient audio, photos, or transcripts to disk or logs.

---

## 2. Purpose and Consent Table

Every sharing, recording, retention, and external provider action requires an explicit user step before data is captured or transmitted:

| Action / Purpose | Consent Mechanism & Notice Version | Scope / Processing Place | Withdrawal / Off Path |
| --- | --- | --- | --- |
| Consultation audio recording | Per-session attestation dialog ("Does everyone present agree to be recorded?") before mic permission is requested (`consultation.record.consent.*`). | Sva server (local Whisper/IndicConformer) or Sarvam AI if separately opted in. | Cancel discards audio; unchecking retention keeps transcript in tab memory only. |
| Retaining a consultation transcript | Explicit toggle ("Keep the transcript on this device"), stored as `RetentionConsent` with `noticeVersion: "draft-retention-1"` ([model.ts](../apps/web/lib/consultation/model.ts)). | Device IndexedDB only (never sent to server). | Uncheck to use `MemoryDraftStore`, or delete the consultation/profile in Settings. |
| External cloud speech (STT / TTS) | Separate per-tab opt-ins in Settings (`lib/voice/cloudSpeech.ts`); server rejects unless `ALLOW_EXTERNAL_PROVIDERS=true` and `externalProcessingConsent: true` (`TranscribeMetadata`) or `X-Sva-External-Consent: true` (`/v1/speak`). | External provider (Sarvam AI or Azure Speech F0). | Off by default and resets on tab reload; toggle off in Settings. |
| External document photo OCR | Explicit per-request confirmation (`OcrMetadata.externalProcessingConsent: true`) and Settings toggle; server refuses without it (`CONSENT_REQUIRED`, HTTP 403). | Azure Document Intelligence F0 (Central India). | Default is on-device Tesseract.js OCR; external reading is never automatic. |
| Caregiver invite & linking | Owner creates invite in Care Circle, recording `consent_events` (`purpose: "care_link"`, `noticeVersion: "care_link.v1"`). | Sva server (`care_links` with explicit scope list). | Edit scopes (`PATCH /api/v1/links/:id`) or revoke (`POST /api/v1/links/:id/revoke`) anytime. |
| Publishing shared summary | Owner opt-in sharing preferences; records `consent_events` (`purpose: "share_summary"`, `noticeVersion: "share_summary.v1"`). | Sva server (`shared_summaries`, 7-day expiry). | Turn off sharing or delete profile/account. |
| SOS emergency alert & location | Explicit 2-second hold (or confirm dialog) + separate location toggle ("Include my approximate location"), 5-second cancel window. | Sva server + care circle (`receive_sos` scope); coarse ~1.1 km coordinates only if toggled on. | Cancel within 5 seconds (`POST /api/v1/sos/:id/cancel`); location toggle is opt-in. |
| Blood donor circle opt-in | Separate donor consent screen with `DONOR_NOTICE_VERSION: "donor-2026-12-1"` and `purpose: "donor_listing"` enforced by server (`CONSENT_REQUIRED` if false/missing). | Sva server (`donor_profiles`, district-level only). | One-tap "Withdraw and erase" (`DELETE /api/v1/donor`) appends a `withdrawn` consent row and deletes donor data. |

---

## 3. Retention and Erasure

### 3.1 On-device deletion and export

- **Export:** Users can export any single profile's local records to JSON (`buildExport` in [export.ts](../apps/web/lib/db/export.ts)). Document binary blobs are excluded from JSON (metadata/count only). The UI warns that exported files are unencrypted.
- **Deletion (`DeletionRepository` in [deletion.ts](../apps/web/lib/db/deletion.ts)):** Runs in a single atomic IndexedDB transaction over `WIPE_STORES` after re-checking the active profile and preview snapshot:
  - **Delete consultation:** Removes the consultation draft, all transcript revisions, its retention consent, and any unapplied proposals/notes; verified care plan items keep only their quoted evidence.
  - **Delete profile:** Removes the profile and every profile-scoped record across all local stores.
  - **Reset showcase data:** Clears all local stores and restores fresh synthetic profiles (Meera and Arjun).
- **Sign-out / account delete:** `clearToken()` deletes the bearer token from `sva-auth` IndexedDB and memory.

### 3.2 Server retention and erasure

- **Delete server account (`DELETE /api/v1/me`):** Calls `eraseAccount` ([erasure.ts](../apps/server/src/services/erasure.ts)) in one transaction over `ERASURE_USER_TABLES` and `ERASURE_SUBJECT_TABLES`:
  - Cancels pending blood notifications and deletes owned subjects' shared summaries, emergency cards, dose schedules/events, SOS events, invites, care links, notification outbox rows, inbox relay items, push subscriptions, Telegram links/tokens, donor profile/logs, blood requests/matches, and auth sessions/accounts.
  - Keeps `consent_events` (proof of granted/withdrawn consent) and `audit_log` (retained at least 1 year per `SPEC.md` 6.3), while anonymising `subjects` (`display_name = 'Erased'`, `erased_at` set) and `user` (`email = 'erased+<id>@invalid'`, `name = 'Erased account'`, `phone = NULL`, `deleted_at` set) and setting `audit_log.actor_user_id = NULL`.
- **Delete subject (`DELETE /api/v1/subjects/:id`):** Calls `eraseSubject`, deleting all subject-scoped operational rows and tombstoning the `subjects` row while preserving `consent_events` and `audit_log`.
- **Withdraw donor (`DELETE /api/v1/donor`):** Appends a `withdrawn` `consent_events` row and deletes `blood_request_matches`, `donation_logs`, and `donor_profiles`.
- **Short-lived server items:** `telegram_link_tokens` expire in 10 minutes; `inbox_relay` items expire after 72 hours (or on client `DELETE /api/v1/inbox-relay/:id`); `shared_summaries` expire after 7 days; `blood_requests` expire after 24 hours.
- **Encrypted backups:** Nightly `pg_dump` archives are encrypted with `age` before touching disk ([backup.sh](../deploy/scripts/backup.sh)) and expire after **30 days** via Azure Blob Storage lifecycle policy ([blob-lifecycle.json](../deploy/blob-lifecycle.json)). Note: erased records can persist inside encrypted backup archives for up to 30 days until lifecycle deletion.

---

## 4. External Processors

No third-party analytics, ad trackers, third-party fonts, or external CDNs are loaded by Sva (`privacy-gate.test.ts` scans built HTML/JS to enforce this). When optional features or deployments are enabled, data touches only the processors listed below:

| Processor | Purpose | Data Sent | Safeguards / Configuration |
| --- | --- | --- | --- |
| **Microsoft Azure** (Central India) | Hosts VM (`Standard_B2als_v2`), encrypted Postgres backups (Cool Blob), and optional managed Postgres, Azure Speech F0, and Azure Document Intelligence F0. | Server sharing/account data (VM/Postgres); encrypted backups (Blob); opted-in speech audio/text or document photo/PDF (F0 Cognitive Services only when `ALLOW_EXTERNAL_PROVIDERS=true` and user consents). | Backups `age`-encrypted off-key; F0 tiers only; `httpx` URL logging silenced on DocIntel calls. |
| **Sarvam AI** (India) | Optional indic speech-to-text (`saaras:v4`) and text-to-speech (`bulbul:v4-flash`). | Only the audio clip or reply text for requests where the user opted in during the active tab. | Off unless `ALLOW_EXTERNAL_PROVIDERS=true` (or user provides own key when `ALLOW_USER_PROVIDER_KEYS=true`) and consent is granted. |
| **Telegram Bot API** | Optional caregiver alerts, digests, missed-dose nudges, blood donor matches, and voice/text quick help. | Linked Telegram user/chat ID, display name, dose counts/times, optional coarse SOS map link, and messages/voice notes sent by the user to the bot. | **Not end-to-end encrypted** (disclosed before linking in Settings); webhook authenticated via `X-Telegram-Bot-Api-Secret-Token`; no full medical records sent. |
| **Configured SMTP Email Provider** | Sign-in 6-digit OTP codes and admin tester invite emails (`smtpMailer.ts`). | Recipient email address, 6-digit login code (10-min TTL) or invite origin link, and locale. | No health content; DevMailer logs to stdout in keyless local mode only. |
| **WhatsApp Business Cloud API** (Meta) | Optional off-by-default demo nudge (`F-WA-1`, disabled unless `WHATSAPP_ENABLED=true` and admin flag `whatsapp_demo` is enabled). | Recipient phone number (allowlisted up to 5 test numbers) and fixed template ID ("Sva: you have an update"). | Strictly content-free; zero health, name, or outbox payload sent to Meta. |
| **Browser Push Services** (FCM, Mozilla, Apple, Windows) | Generic web push wake-up notifications (`createPushChannel`). | Subscription endpoint, encrypted empty/generic payload ("Sva: you have an update"). | Host allowlisted in `PUSH_HOST_SUFFIXES` (HTTPS only, no private IPs); zero health data in push payloads. |
| **GitHub** (Repository, Actions, GHCR, Pages) | Source code, CI builds, container image registry, and static landing site. | Source code and synthetic test fixtures only. | Automated `scripts/privacy-gate.sh` blocks `.env` files, keys, and non-fixture identifiers on CI. |

---

## 5. Incident and Breach Response Runbook

If a secret leak, unauthorized server access, unintended health-content log, or misdelivery is suspected:

1. **Contain immediately:**
   - SSH to the VM and stop affected containers or disable risky surfaces:
     - Set `ALLOW_EXTERNAL_PROVIDERS=false`, `WHATSAPP_ENABLED=false`, or `NOTIFY_WORKER=off` in `/etc/sva/.env` and restart `docker compose -f compose.yaml -f compose.prod.yaml up -d`.
     - If abuse involves the edge or account server, stop `caddy` (`docker compose stop caddy`) or revoke the Telegram webhook (`deleteWebhook`).
2. **Revoke and rotate credentials in `/etc/sva/.env`:**
   - Rotate `BETTER_AUTH_SECRET` (invalidates active sessions), `POSTGRES_PASSWORD` / `DATABASE_URL`, `TELEGRAM_BOT_TOKEN` & `TELEGRAM_WEBHOOK_SECRET`, `VAPID_PRIVATE_KEY` / `VAPID_PUBLIC_KEY`, `SMTP_URL`, and any external provider keys (`SARVAM_API_KEY`, `AZURE_SPEECH_KEY`, `AZURE_DOCINTEL_KEY`, `WHATSAPP_ACCESS_TOKEN`).
   - Recreate containers so the new environment takes effect and purge old rotated Docker logs if a secret was ever printed.
3. **Investigate scope:**
   - Query `audit_log` (via `psql` or `/admin/audit`) for affected `actor_user_id`, `subject_id`, `action`, `outcome`, `ip_hash`, and `request_id` within the incident window.
   - Inspect container logs (`docker compose logs --since ...`) and verify Caddy access logs remain disabled.
   - Remember that local device IndexedDB data stays on testers' devices unless explicitly shared via `shared_summaries`, `emergency_cards`, `inbox_relay`, or `telegram`.
4. **Notify and remediate:**
   - Notify the project lead (`@moneytosms`), deployment owner (`@Alchemist-10`), and any affected invited testers with plain-language details of what happened, what data was involved, and what actions they should take (for example, sign out / re-verify, unlink Telegram, or rotate a user-supplied Sarvam key).
   - Open a follow-up ticket with root cause, affected commit/config, and verification steps before re-enabling the affected surface.
