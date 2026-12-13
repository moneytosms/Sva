<h1 align="center">Sva</h1>
<p align="center"><strong>Your health, in your words.</strong><br>
A voice-first care companion for Indian families<br>
English · മലയാളം · हिन्दी</p>

<p align="center">
  <a href="https://sva.centralindia.cloudapp.azure.com/"><b>Try Sva</b></a> ·
  <a href="https://moneytosms.github.io/Sva/">Product tour</a> ·
  <a href="docs/pitch/sva-pitch-deck.pdf">Pitch deck</a> ·
  <a href="https://youtu.be/QilSAeDPArM">Earlier demo (3 min)</a> ·
  <a href="#quick-start">Run locally</a>
</p>

**“Was it before breakfast? Did I already take it?”** Meera lives in Kerala. Her son lives in another city. A photo of the prescription can help them check the first question. For the second, they need a record of what Meera reported today.

Sva helps families do both. **Ayu** turns a spoken consultation into a draft, shows the words behind each detail and helps the patient check it. Once verified, the plan appears on **Today**, where the patient can ask what’s due or report a dose.

<p align="center">
  <img src="assets/readme/voice.png" width="23%" alt="Ayu in full-screen Voice mode with microphone and typing controls">
  <img src="assets/readme/review.png" width="23%" alt="Ayu asks the patient to check a proposed field against the sample consultation">
  <img src="assets/readme/today.png" width="23%" alt="Today lists scheduled doses with Report and Snooze controls">
  <img src="assets/readme/reminder.png" width="23%" alt="Ayu’s in-app reminder with Answer and Not now controls">
</p>
<p align="center"><b>Talk to Ayu &nbsp; · &nbsp; Check the source &nbsp; · &nbsp; See today’s plan &nbsp; · &nbsp; Answer a reminder</b></p>

Built for **Scaler × Wispr Flow’s India Runs on Voice**. Meera is fictional. The screenshots show a separate fictional profile in a [scripted browser walkthrough](apps/web/e2e/golden-path.spec.ts) with simulated service responses.

> [!IMPORTANT]
> **Early access. Use fictional data only.** Sva does not diagnose, prescribe, interpret readings or monitor emergencies. Check medication instructions against a prescription or clinician confirmation.

## Try the demo

1. [Open Sva](https://sva.centralindia.cloudapp.azure.com/) and choose **Skip, try the demo**. Meera’s sample profile opens with medicines, readings and a visit.
2. Switch to **Voice** and ask **“What is due today?”** Follow the caption or choose **Type instead**. Switch back to **App** to compare the answer with **Today**.
3. Open a scheduled dose and choose **Report this dose**. Check the medicine and time before confirming. Ask **“Did I take my medicines today?”** to see what the profile records as self-reported.

The hosted demo uses a temporary Azure address. Local speech runs on the Sva server. The [keyless setup](#quick-start) supports the core review flow. Open-ended agent requests need a configured provider and separate consent.

## From the visit to the next reminder

| What you want to do | How Ayu helps |
| --- | --- |
| **Capture a visit** | Ask Ayu to listen. Recording requires everyone’s agreement. Pause or stop at any time, or type the conversation. Reopen an unfinished draft later. |
| **Check what the doctor said** | Compare each proposed field with the transcript. Say yes, no or give a correction. Missing details stay open. One blanket confirmation cannot activate a medicine. |
| **Keep track during the day** | Answer an in-app reminder and choose **Taken** or **Snooze**. Taken saves a self-report. Snooze moves the reminder. Background delivery depends on the device. |
| **Prepare for follow-up** | Log a symptom or reading by voice, open documents and review past visits. Ayu asks before saving a report. |
| **Coordinate care** | Give a caregiver access to a limited summary and revoke it later. Search the local directory for nearby care or opt in to live search when available. |

### What happens after you speak?

In hands-free mode Ayu can listen again after a reply. On supported devices you can interrupt playback. Captions, typing and touch remain available.

The model can request an action. The [browser agent](apps/web/lib/agent/loop.ts) checks it against [typed tool contracts](contracts/ts/src/agent.ts) and runs only registered tools. A record change requires confirmation and a fresh check of the active profile. The model has no direct database access.

The [agent endpoint](backend/app/agent.py) limits each client to 30 uncached model calls per 10 minutes and reports exhausted provider credit separately. See [validation results](docs/validation.md) for measured performance and test limits.

## Quick start

```sh
docker compose up --build
```

Then open **https://localhost**. Caddy serves the app with its own internal certificate, so the browser shows a certificate warning once; accept it for local work. `scripts/smoke.sh` already passes `--insecure` for `localhost`.

No `.env`, account or API key is needed. Postgres starts with the stack, a one-shot `migrate` service applies the schema, and sign-in is optional.

- **Needs:** Docker Engine with Compose v2, several GB of free disk for the images and build cache, internet for the first build only
- **First build downloads:** base images, Python and npm packages, the faster-whisper `base` model and the AI4Bharat IndicConformer ONNX int8 models for Malayalam and Hindi (revisions and SHA-256 pinned in `backend/Dockerfile`)
- **Services:** `caddy` (TLS, static files, security headers, routing), `server` (accounts and sharing), `api` (speech, extraction, intent), `db` (PostgreSQL 18), plus the one-shot `migrate`
- **Ports:** Caddy binds `127.0.0.1:80` and `127.0.0.1:443`. Postgres binds `127.0.0.1:5432`; set `SVA_DB_PORT` if that port is taken.
- **Check it:** `bash scripts/smoke.sh` checks the HTML entry points, both health endpoints, capabilities and the error envelope
- **Sign in locally (optional):** the keyless server prints sign-in codes to its console instead of sending mail. `SVA_ADMIN_EMAILS` defaults to `admin@example.test`:

  ```sh
  docker compose logs -f server   # shows: [dev mailer] sign-in code for <email>: <code>
  ```

A phone on the same network needs HTTPS for the microphone, because browsers allow recording only on `localhost` or a secure origin. The stack is bound to loopback, so phones need the deployed hostname instead.

## Architecture

```mermaid
flowchart LR
  subgraph Device[Phone or laptop]
    UI[Sva UI: static export, PWA or Capacitor APK] --> IDB[(IndexedDB: health records, documents)]
    UI --> ODM[On-device: VAD, Tesseract.js]
  end
  UI -->|HTTPS| C[Caddy: static files, TLS, headers, routing]
  TG[Telegram] -->|webhook| C
  C -->|/api/auth, /api/v1| S[apps/server: Hono, Better Auth, Drizzle, outbox worker]
  C -->|other /api| A[api: FastAPI speech, extraction, intent; stateless]
  S --> PG[(PostgreSQL 18: accounts, links, consents, summaries, outbox, donors, audit)]
  S -->|push, Telegram, WhatsApp| N[Notification channels]
  A -. consent only .-> X[External providers: Sarvam, Azure Speech, Azure Document Intelligence]
```

| Part | Stack | Why |
| --- | --- | --- |
| Web app (`apps/web`) | Next.js App Router with `output: "export"`, React, IndexedDB, service worker | Installable on a phone; records stay on the device; the app shell opens offline. It has no server code and no proxy (ADR 0002). |
| Edge (`deploy/Caddyfile`) | Caddy 2 | TLS, security headers, request body caps, `no-store` for `/api`, routing to `server` and `api`, JSON error envelopes |
| Account server (`apps/server`) | Node 24, Hono, Better Auth, Drizzle, Web Push, outbox worker | Accounts, care links and scopes, invites, shared summaries, emergency cards, SOS, dose nudges, donors, admin, audit. Never stores full health records and never calls an LLM. |
| Database (`packages/db`) | Drizzle ORM, PostgreSQL 18, committed SQL migrations | One schema and migration history for the account server; erasure registry for every table that holds a subject id |
| Speech API (`backend`) | FastAPI, faster-whisper `base` int8, IndicConformer ONNX int8, Piper and eSpeak NG, rule-based extraction, bounded intent | Local and keyless by default; stateless, so no health data is stored. Optional external providers, consent gated. |
| Contracts (`contracts`) | Zod and Pydantic schemas with shared fixtures | One frozen request and response shape for every side |
| Mobile shell (`apps/mobile`) | Capacitor Android | Bundles the static export and adds native camera, share, files and notifications |
| Landing site (`site`) | Astro | Project site and guide, published to GitHub Pages |

Requests reach the app only through Caddy, so the edge also owns the security headers, body limits and error envelopes (ADR 0002). Calls from the browser go through `apiUrl()` in `apps/web/lib/platform/api.ts`.

## Try Sva locally

1. The welcome guide has three screens with one big button each. Pick a language and choose **Start**, then **Explore with sample data** to open Meera, a fictional person with medicines, readings and a visit already added. To use your own empty profile instead, type a name and choose **Continue with my name**. On the microphone screen choose **Allow microphone** or **I will type instead**. **Skip, try the demo** on the first screen opens the sample data at once.
2. On **Today**, choose **Start a consultation**. To rehearse without a microphone, choose **Type or paste what was said**, pick English and enter `Start ramipril 2.5 mg tablets. Take one tablet before breakfast every day.`
3. On **Visit review**, expand **Transcript**, label the paragraph **Doctor** and save the new revision.
4. Choose **Review medicine** and check each field against its source words on one screen. Leave unstated values empty.
5. Choose **Read aloud** to hear the proposal. Reading aloud is a check, never verification. Select a verification method, tick every field and add it to the care plan.
6. On **Today**, check the dose and its reminder time. Use **Report this dose** to record a self-report, or **Talk to Ayu** and ask "What is due today?"
7. Open **Settings** for export, deletion, language, the emergency card, family sharing and, when signed in, the account.

**Today** also shows readings, symptoms, notes and refill nudges. **History** holds past consultations, documents and checklists. **Medicines** lists verified plans with corrections. **Visits** holds follow-up reminders and visit preparation.

The full care record stays in this browser. Optional sharing sends only the information covered by the permissions you grant. To start over, open **Settings** and use the delete and restore controls, which preview the exact records before anything is removed.

## Privacy and processing place

- Care records live only in the browser's IndexedDB, per profile. Export a profile as a file or delete it from Settings; the preview shows the exact records first.
- Audio is held in page memory, sent once to the speech service and discarded. The speech service keeps no database and never logs audio or transcripts.
- The server stores only what sharing and delivery need: accounts, care links and scopes, invites, consents, the consented shared summary, the emergency card fields you chose, the minimal dose schedule for nudges, SOS events, donor and blood request details, the notification outbox and the audit log.
- Every `/api` response is `Cache-Control: no-store`, and the service worker never caches API replies.
- The processing place is shown wherever it matters: on-device for VAD and OCR, the Sva server for speech and language requests, an external provider only after a separate consent.
- Optional external providers are off by default. Audio goes to Sarvam or Azure Speech only when `ALLOW_EXTERNAL_PROVIDERS=true`, a key exists and the user turns on the consent toggle for that session. Failures fall back to local recognition, labelled as local.
- No third-party analytics, fonts or CDNs.

## Languages and limits

- **Interface:** English, Malayalam and Hindi, chosen at onboarding and changeable in Settings. Malayalam and Hindi strings are machine drafted and marked unreviewed until a fluent speaker checks them.
- **Voice:** Ayu reads back spoken replies in all three languages, with Piper voices and an eSpeak NG fallback. The fallback voice is intelligible but robotic.
- **Recognition:** Malayalam and Hindi speech run locally on the API CPU. They have not been tested by a fluent speaker on real recordings yet, and a few seconds after startup these requests return a retryable "still loading" error. The first seconds of a call often miss the start of speech that is already under way. Typing the transcript always works.
- **Extraction:** reads English, Malayalam and Hindi phrasings, including spelled strengths. It has no drug dictionary, so a misheard medicine name is kept as written or left empty. A human must verify every field.
- **No diagnosis, no dosing advice.** Sva never changes a dose or frequency, never interprets a reading, and shows "not reported" rather than "missed". Urgent statements show a fixed message to call 112 and never claim that help is on the way.
- **No closed-app reminders in the browser.** Doses and nudges show while the app is open. The Android APK adds exact-alarm notifications where the phone allows them.
- **Without the speech service,** saved records, Today and typed questions keep working. See [offline care](docs/offline-care.md) and the [offline shell](docs/offline-shell.md).

## Development and tests

Run the commands for the package you changed. These are the same strings as `AGENTS.md` section 6, so keep the two in step.

| Package | Command |
| --- | --- |
| `contracts/ts` | `cd contracts/ts && npm ci && npm test` |
| `contracts/python` | `cd contracts/python && uv venv && uv pip install -r requirements.txt && uvx ruff==0.17.6 check --config ../../ruff.toml . && uvx pyright==1.1.414 --pythonpath .venv/bin/python sva_contracts && .venv/bin/python -m pytest -q` |
| `packages/db` | `cd packages/db && npm ci && npm run typecheck && npm run check` |
| `apps/server` | `cd apps/server && npm ci && npm run lint && npm run typecheck && npm test` |
| `backend` | `cd backend && uv venv && uv pip install -r requirements.txt && uvx ruff==0.17.6 check --config ../ruff.toml . && uvx pyright==1.1.414 --pythonpath .venv/bin/python app && .venv/bin/python -m pytest -q` |
| `apps/web` | `cd apps/web && npm ci && npm run lint && npm run typecheck && npm test && npm run build` |
| `apps/mobile` | `cd apps/mobile && npm ci && npx cap sync android` (the APK builds in CI) |
| `site` | `cd site && npm ci && npm run build` |
| Whole stack | `docker compose up --build`, then `bash scripts/smoke.sh` |

Integration tests in `apps/server` and `packages/db` need a Postgres; `docker compose up -d db` starts one on `127.0.0.1:5432`. Every command above also runs in CI ([workflow](.github/workflows/ci.yml)), together with a keyless Compose build and a privacy gate that fails on secrets, real-data patterns, third-party origins and browser storage outside IndexedDB.

Before you open a pull request, read [AGENTS.md](AGENTS.md). It holds the file ownership rules, the safety invariants and the branch and merge steps.

## Documents

| Document | Contents |
| --- | --- |
| [SPEC.md](SPEC.md) | Product scope, invariants, architecture, data scope, release gates |
| [DESIGN.md](DESIGN.md) | Visual system and screen specifications |
| [GLOSSARY.md](GLOSSARY.md) | Canonical words for people, records, safety and processing |
| [AGENTS.md](AGENTS.md) | Contributor and coding-agent rules, commands, ownership |
| [ROADMAP.md](ROADMAP.md) | What ships next, milestone by milestone |
| [docs/decisions.md](docs/decisions.md) | Architecture decision records and open choices |
| [docs/deploy/azure.md](docs/deploy/azure.md) | Azure runbook, cost plan, guardrails, verification log |
| [docs/android-release.md](docs/android-release.md) | APK signing and release runbook |
| [docs/validation.md](docs/validation.md) | What was measured and what was not |
| [docs/learnings.md](docs/learnings.md) | Traps that cost the team hours |
| [docs/pitch.md](docs/pitch.md) | Pitch narrative |

## Status

The [Playwright walkthrough](apps/web/e2e/golden-path.spec.ts) exercises sample consultation review, corrections, persistence after reload, reminder calls and the fixed urgent response. It uses synthetic service responses. Real speech recognition, especially Malayalam mixed with English, still needs testing with fluent speakers.

Phone-only speech remains under development. See the [roadmap](ROADMAP.md) and [changelog](CHANGELOG.md) for ongoing work and shipped changes.

Measured results are in [validation](docs/validation.md), the [release gate](docs/release-gate.md) and the [Indic fixture results](docs/indic-journey.md).

## License and acknowledgments

No license has been chosen yet. Until the project lead adds one, all rights are reserved.

Sva builds on [faster-whisper](https://github.com/SYSTRAN/faster-whisper) and its `base` model (MIT), AI4Bharat IndicConformer Malayalam and Hindi models in an ONNX export by OpenVoiceOS (MIT per the model card), [onnx-asr](https://pypi.org/project/onnx-asr/) (MIT), [Piper](https://github.com/rhasspy/piper) (MIT), [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0, used as a separate program), [Next.js](https://nextjs.org), [FastAPI](https://fastapi.tiangolo.com), [Caddy](https://caddyserver.com) (Apache-2.0), [Hono](https://hono.dev) (MIT), [Drizzle ORM](https://orm.drizzle.team) (Apache-2.0), [Better Auth](https://www.better-auth.com) (MIT), [PostgreSQL](https://www.postgresql.org) (PostgreSQL License) and [Astro](https://astro.build) (MIT). [Sarvam AI](https://www.sarvam.ai) and Azure Speech and Document Intelligence are optional external APIs and are not bundled. Voice licences are listed in [docs/voice-licences.md](docs/voice-licences.md); test audio sources are in [fixtures/audio/LICENSES.md](fixtures/audio/LICENSES.md). Each dependency keeps its own license.
