# Validation

## Performance and accessibility pass (Sva 1.0)

Measured 11 Dec 2026 IST on main `4f387e8` with the #196 CSS fixes. The host was Windows 11 Home build 26200, Intel Core Ultra 5 125H, with headless Chromium 159.0.8154.6. The browser had fresh synthetic Meera records for each locale. The app and landing page ran on loopback.

### Narrow layouts and interaction (G5)

The script loaded all 39 app page routes and both exported fallback pages in English, Malayalam and Hindi, for 123 document loads. It measured document width at 360×800, 320×640, and at 360×800 with the root font size doubled. At 360 px, it also sampled Chromium's 2× visual zoom on Today, Consultation, Documents, Emergency and Settings in each language. Visual zoom magnifies the viewport. The doubled font size separately checks text reflow.

| Locale | 360 px | 320 px before fixes | 320 px after fixes | 200% text |
| --- | ---: | ---: | ---: | ---: |
| English | 0/41 overflow | 0/41 | 0/41 | 0/41 overflow |
| Malayalam | 0/41 overflow | 5/41 | 0/41 | 0/41 overflow |
| Hindi | 0/41 overflow | 0/41 | 0/41 | 0/41 overflow |

| Malayalam route | 320 px overflow before | Small fix |
| --- | ---: | --- |
| `/appointments/` | 13 px | `apps/web/app/globals.css` lets follow-up details and the reminder chip wrap within the date row. |
| `/blood/donor/` | 8 px | `apps/web/app/globals.css` gives long page headings a safe wrap point. |
| `/emergency/` | 24 px | `apps/web/components/emergency/EmergencyOverhaul.module.css` constrains the QR and action grids, wraps share labels and gives the share items a 44 px minimum height. |
| `/settings/reminders/` | 4 px | `apps/web/components/settings/SettingsScreen.module.css` keeps the back control full-sized and lets the page title wrap. |
| `/settings/voice/` | 19 px | The Settings detail grid and `apps/web/components/ui/Switch.module.css` give long switch labels room to wrap. The form legend can also wrap within the card. |

- Keyboard: the first Tab focused a visible skip link with a solid outline in all 123 route and locale combinations. Enter moved focus to `main` in the Today check. Opening Ayu with Enter and closing it with Escape returned focus to its launcher.
- Locale: after changing the sample profile language, the pages reported the expected `en-IN`, `ml-IN`, or `hi-IN` document language. Chromium loaded both bundled Noto font faces. All 369 combinations ran with the browser's reduced motion preference enabled.
- At 360 px, all three signed-out SOS previews and all three synthetic medication receipt previews had 0 px horizontal overflow. Today, Documents, SOS and the receipt were captured at 360 px for visual inspection. The SOS check did not use the call links or contact real recipients.
- The accessibility, focus return, offline shell and privacy suites passed 57 tests in four files. The Windows scratch checkout used a file-URL path adaptation for the build and accessibility scanner plus two build workers. Those changes are outside the PR.
- Browser scope: the route sweep used signed-out sample data. The signed-in states of gated routes, native assistive technology, physical Android browser zoom, and fluent review of translations remain separate checks.

### Build size (G6)

Totals cover the static export after the CSS fixes. Gzip was computed file by file. Route examples count each script or stylesheet referenced by the exported HTML once. Async requests and cache reuse affect what a device actually downloads.

| Output | Files | Raw bytes | Gzip bytes |
| --- | ---: | ---: | ---: |
| JavaScript chunks | 95 | 4,401,492 | 1,258,464 |
| CSS chunks | 3 | 135,278 | 27,160 |
| Entire static export | 358 | 41,295,970 | 17,786,812 |

| Route | Referenced JS (gzip bytes) | Referenced CSS (gzip bytes) |
| --- | ---: | ---: |
| Today | 453,175 | 27,160 |
| Visits | 404,775 | 26,217 |
| Consultation | 391,446 | 26,217 |
| Documents | 392,593 | 26,217 |
| Emergency | 382,498 | 26,217 |
| Settings | 358,476 | 26,217 |

Across the 41 HTML entries, referenced JS ranged from 315,808 to 453,175 gzip bytes and CSS from 26,217 to 27,160 gzip bytes.

### Local runtime (G6)

The Compose stack used the current static export and Caddy config, cached local `sva-110-check` images, and PostgreSQL 18.7. Docker Desktop's WSL VM reported 18 logical CPUs and 7.51 GiB RAM. The services were healthy before a 30-second idle period. These measurements describe that local stack. The Azure deployment measurement is recorded separately below.

| Idle service | Docker memory |
| --- | ---: |
| Caddy | 27.35 MiB |
| Account server | 86.18 MiB |
| Speech API | 943.6 MiB |
| PostgreSQL | 81.05 MiB |
| **Total** | **1,138.18 MiB (1.11 GiB)** |

The idle total on this stack was below the 3.2 GiB target. Docker's displayed memory is container usage.

First audio timings include the IPv4 TLS connection to the local edge, from before the request until the first WAV byte. Each locale used one warm-up followed by three requests with a synthetic 20-word sentence. The response header identified Piper, and the response body began with the WAV signature.

| Locale | Warm samples (ms) | Median (ms) | Target |
| --- | --- | ---: | --- |
| English | 180.4, 186.6, 205.5 | 186.6 | < 1,500 ms |
| Malayalam | 453.3, 466.0, 414.6 | 453.3 | < 1,500 ms |
| Hindi | 284.9, 292.4, 268.9 | 284.9 | < 1,500 ms |

### Earlier landing build (#193)

Lighthouse 13.8.0 ran the mobile preset with simulated throttling against the built Astro landing page on loopback.

| Check | Observed | Target |
| --- | ---: | ---: |
| Performance | 100 | ≥ 85 |
| Accessibility | 97 | ≥ 95 |
| Largest Contentful Paint | 1.202 s | ≤ 2.5 s |

The earlier build's remaining Lighthouse finding was insufficient size or spacing of some touch targets. The consumer redesign merged in #248 after this measurement.

### Redesigned landing page mobile Lighthouse (#250)

Measured on 12 Dec 2026 against commit `980313dec52a58eeb379ae5c1cd1e80893bd838a` on Windows 11. The Astro production build used the default GitHub Pages base path (`/Sva/`) and was served over loopback. These are local lab results. GitHub Pages network performance and real-device accessibility were outside this audit.

| Metric | Run 1 | Run 2 | Run 3 | Median | Target | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Performance | 79 | 74 | 79 | 79 | ≥ 85 | Below target |
| Accessibility | 100 | 100 | 100 | 100 | ≥ 95 | Meets target |
| Largest Contentful Paint | 1.072 s | 1.062 s | 1.086 s | 1.072 s | ≤ 2.5 s | Meets target |
| Total Blocking Time | 862 ms | 1,288 ms | 900 ms | 900 ms | — | Diagnostic |

Lighthouse 13.8.0 used headless Chromium 159.0.8154.6, its mobile preset (412 × 823 CSS pixels, device scale factor 1.75), and simulated throttling (150 ms RTT, 1,638.4 Kbps throughput, 4× CPU slowdown). All three runs completed without Lighthouse runtime warnings.

To reproduce, run the preview with Node.js 24 and set `CHROME_PATH` to the Chromium executable if Lighthouse does not find it automatically.

```sh
cd site
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4325
```

In another terminal, rerun the audit sequentially with output paths `run-1.json`, `run-2.json`, and `run-3.json`.

```sh
npx --yes lighthouse@13.8.0 http://127.0.0.1:4325/Sva/ --only-categories=performance,accessibility --throttling-method=simulate --chrome-flags=--headless --output=json --output-path=run-1.json --quiet
```

Total Blocking Time was the lowest-scoring performance metric in each run. Lighthouse flagged render-blocking resources in all three and forced reflow in two. Inspect the long main-thread tasks before making changes to the landing page.

## First Azure deployment (#114, 2026-12-10)

| Check | Result |
| --- | --- |
| Runtime | All four services healthy on the runtime images published from `fd55bac`. PostgreSQL migration completed using the existing volume. |
| HTTPS | Valid Let's Encrypt certificate on the temporary Azure hostname. HTTP redirects to HTTPS. `BASE_URL=https://sva.centralindia.cloudapp.azure.com bash scripts/smoke.sh` passed. |
| Readiness | Speech and account services responded. The account readiness endpoint returned `db: "ready"`. |
| Idle memory | About 1.24 GiB across the four Compose services, below the 3.2 GiB gate. |
| Email sign-in | SMTP accepted a sign-in-code request. The operator completed sign-in, and the database showed a verified account and an active session. |
| First admin | Sva Settings showed Admin after the configured account completed Gmail verification. The existing admin seed command exited successfully with no additional promotions. |
| Encrypted backup | The production systemd timer triggered the installed backup service without a manual start and uploaded an 81,794-byte encrypted archive using container-scoped VM identity. The recurring timer is enabled at 18:30 UTC (midnight IST) before shutdown. PR #215 tracks the matching repository defaults. |
| Restore drill | Downloaded the archive produced by the production timer and ran the repository restore check with the off-VM key. The isolated Docker database restored successfully and contained all four required tables. |

## Cloud speech (#126)

Real provider calls need a key held by the lead. Nothing below was run; unit tests use recorded or mocked transports only. To fill a row: set `ALLOW_EXTERNAL_PROVIDERS=true`, `CLOUD_SPEECH_PROVIDER`, and the provider key (and `AZURE_SPEECH_REGION` for Azure) in the VM `.env`, open Settings, enable both switches, speak a Malayalam sentence, listen to a reply, then record date, locale and result.

| Provider | Feature | Date | Locale | Result |
| --- | --- | --- | --- | --- |
| Sarvam `saaras:v4` | STT (codemix) | not run | ml-IN | not run: needs a key from the lead |
| Sarvam `saaras:v4` | STT (codemix) | not run | hi-IN | not run: needs a key from the lead |
| Sarvam `saaras:v4` | STT (transcribe) | not run | en-IN | not run: needs a key from the lead |
| Sarvam `bulbul:v4-flash` | TTS | not run | ml-IN | not run: needs a key from the lead |
| Sarvam `bulbul:v4-flash` | TTS | not run | hi-IN | not run: needs a key from the lead |
| Azure Speech F0 | STT | not run | ml-IN | not run: needs a key from the lead |
| Azure Speech F0 | STT | not run | hi-IN | not run: needs a key from the lead |
| Azure Speech F0 | STT | not run | en-IN | not run: needs a key from the lead |
| Azure Speech F0 | TTS | not run | ml-IN | not run: needs a key from the lead |
| Azure Speech F0 | TTS | not run | hi-IN | not run: needs a key from the lead |
| Azure Speech F0 | TTS | not run | en-IN | not run: needs a key from the lead |

Vendor docs read on 2026-12-10: Sarvam speech-to-text (model `saaras:v4`, `mode` values `transcribe`, `translate`, `verbatim`, `translit`, `codemix`; REST meant for clips under about 30 s). Microsoft Learn "Speech to text REST API for short audio" (60 s per request, `Ocp-Apim-Subscription-Key`, `language` query parameter, `RecognitionStatus` values) and "Text to speech REST API" (`X-Microsoft-OutputFormat`, `riff-24khz-16bit-mono-pcm`, regional `<region>.tts.speech.microsoft.com`). Not confirmed from the docs: the regional STT host `<region>.stt.speech.microsoft.com` (the page now shows a custom-subdomain host), the three Azure voice names against the live voice list, the Sarvam TTS per-request character limit, and the F0 quotas.

## OCR bake-off on synthetic documents (#164, 2026-12-10)

- Commands, from `scripts/ocr-bakeoff`: `npm ci`, `uv venv && uv pip install -r requirements.txt`, `.venv/bin/python generate.py` (42 documents, byte-identical on rerun), `node run-tesseract.mjs` (exit 0, defaults `fast,best_int`), `node score.mjs --engine tesseract` (exit 0), `node run-azure.mjs` (`azure: skipped (no credentials)`, exit 0), `node score.mjs --engine azure` (skipped, exit 0).
- Sample: 42 synthetic pages (en 15, ml 12, hi 15; 36 printed across 4 kinds and 3 qualities, 6 handwriting-style font). Single run. Linux x86_64, Intel Core i7-1355U, 15 GB RAM, Node 24.14.1, tesseract.js 7.0.0 (core 7.0.0).
- Tesseract.js `tessdata_fast`, `eng+<script>`, psm 3: CER 0.184, WER 0.267, key-token recall 0.836, median 0.78 s per page, p90 1.10 s. Clean pages recall 1.000, low light 1.000, phone photo 0.500 (6 of 12 returned empty text).
- Script-only language: key recall ml 0.380 and hi 0.118, versus 0.833 and 0.912 with `eng` added.
- Float `tessdata_best` aborts in tesseract.js-core 7.0.0; `best_int` CER 0.177, key recall 0.831, median 0.92 s.
- Azure Document Intelligence: not run (no credentials). Real handwriting, real phone photos and Android WebView speed: not measured. Details: [ocr-bakeoff.md](research/ocr-bakeoff.md).

## Piper local voices (#123, 2026-12-10)

Local numbers on a developer laptop, not the Azure VM: Linux x86_64, Intel Core i7-1355U, 16 GB RAM, Docker, image `docker build -f backend/Dockerfile` with piper-tts 1.9.0 and the three voices pinned in the Dockerfile.

- Image: voices add 63.6 + 63.3 + 63.3 MB in three layers; the `piper_tts` package adds 49 MB to site-packages. Image 2.25 GB total.
- RAM (`docker stats --no-stream`, same image, all providers ready): 648 MiB with `PIPER_MODEL_DIR=/nonexistent` (eSpeak only) vs 930 MiB with the three Piper voices loaded (+282 MiB idle); after one synthesis per locale 1.197 GiB vs 649 MiB (+576 MiB). Below the 700 MB limit, so voices stay eagerly loaded.
- `POST /v1/speak`, a reply of about 20 words per locale, time to first byte (the whole WAV is returned at once): en-IN 9.86 s on the first request after start (ONNX warm-up), then 1.50 s; ml-IN 1.23 s, then 0.86 s; hi-IN 1.41 s, then 0.74 s. eSpeak on the same text: 0.03 to 0.05 s.
- Every Piper reply had `X-Sva-Voice: piper`, RIFF WAVE 16 bit mono 22050 Hz, 7.7 to 10.3 s of audio. With the model directory missing every reply had `X-Sva-Voice: espeak` and `/health` reported TTS `espeak-ng` `ready`. A second request during synthesis got 429 `BUSY`; the first still returned 200. Container logs held none of the request text.
- Not checked: nobody has listened to the clips yet, so this entry makes no claim that they sound like speech in the right language, or about quality.

## Current local Malayalam and Hindi (2026-11-30)

- Malayalam and Hindi local transcripts use AI4Bharat IndicConformer ONNX int8 through `onnx-asr`. English and auto-detect stay on faster-whisper `base`. Both models are revision and SHA-256 pinned at Docker build.
- Synthetic MMS-TTS clips now come back in native script, for example `ഇന്നലെ മുതൽ തലവേദന ഉണ്ട്`. Synthetic eSpeak NG clips are still poor. No fluent human speaker has retested Malayalam or Hindi, so this entry does not show recognition quality.
- Smoke on the retired public demo (synthetic data): ml and hi local requests returned 200 in native script; en returned 200 via Whisper; cloud without consent returned 403; cloud with a key returned 200 via Sarvam; a bad key fell back to local; extraction on a local ml/hi transcript gave medicine name, 500 mg, daily and after breakfast; speak returned 200 for both eSpeak and Sarvam.
- Fresh Docker build: fresh `git clone` of `main` at a2c4cfa, `docker compose build --no-cache` exit 0 in 268 s (base images cached), images `api` 1.61 GB and `web` 422 MB; `docker compose up -d` healthy in 9 s. Smoke through `localhost:3000` with no key: ml-IN and hi-IN local transcription 200 in native script (IndicConformer), en-IN 200 (Whisper), cloud without consent 403, cloud with consent stays local (`externalProvidersAllowed: false`), extract 200 with a medication candidate, speak 200 (eSpeak). Linux x86_64, Intel Core i7-1355U, 16 GB RAM, 2026-11-30.
- Still open: human ml/hi retest, eSpeak voice quality, and review of Ayu's Malayalam and Hindi wording.

## Local Whisper transcription (#8)

Run from the repository root with Docker Compose. The first image build downloads four files from [Systran/faster-whisper-base](https://huggingface.co/Systran/faster-whisper-base/tree/ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66), a multilingual model listed under the MIT license. The build pins that revision and checks the SHA-256 of the weights. The running API uses the packaged model on CPU in int8 mode.

```sh
docker compose up --build -d
curl -sS http://localhost:3000/api/health
```

Wait for `stt.state` to be `ready`. The health endpoint can still return 503 while speech output or extraction is unavailable. Send the repository's fictional sample audio to the same-origin web endpoint.

```sh
metadata='{"purpose":"command","sessionId":"862a59ea-e5c4-467d-b82a-a9f1a15145a3","localeHint":"en-IN","processing":"local","participantAttestation":false,"externalProcessingConsent":false}'
curl -sS -i --form-string "metadata=$metadata" \
  --form 'audio=@fixtures/audio/clips/en-intent-today.ogg;type=audio/ogg' \
  http://localhost:3000/api/transcribe
```

Expect HTTP 200, `Cache-Control: no-store`, `source: "local"`, and a transcript with unknown speaker attribution. The sample is synthesized speech that exercises real audio decoding and model inference. A locale hint directs the model and leaves `localeDetected` unset. A consultation request must carry explicit all-participants attestation.

The request accepts up to 20 MiB of audio plus 64 KiB of multipart overhead. Decoded limits are 30 seconds for a command and 120 seconds for a consultation. The API deadline is 120 seconds. A native decoder or inference call may finish after that deadline, with the worker slot held until it returns.

### Observed on 30 Nov 2026 (earlier Whisper-only build)

Windows host with an Intel Core Ultra 5 125H, Docker Engine 29.7.2, Linux amd64 containers, Python 3.12.6 and Node 22.20.0 for host tests. The API image was 322,923,162 bytes as reported by Docker. Build time was not measured as a separate baseline.

| Check | Result |
| --- | --- |
| Backend `python -m pytest -q -p no:cacheprovider` | 21 passed. Covers consent, malformed or oversized input, decoded length, silence, a missing model, timeout and overload, closing spooled files, and sanitized failures. Starlette reported its existing test-client deprecation warning. |
| Web `npm run lint`, `npm run typecheck`, `npm test` | Lint and types passed. 21 tests passed. |
| `docker compose -p sva-issue8 up --build -d --wait` | Both Linux production services healthy with no root `.env`. Only the web port was published. STT reported `ready` while TTS and extraction remained unavailable. |
| Same-origin production upload with an `Origin` header | English Ogg consultation returned 200 in 1.20 s. WebM and MP4 transcodes of the same English command clip returned 200 in 0.75 s and 0.77 s. All had local transcripts and unknown speaker attribution. A cross-origin upload and consultation without attestation both returned 403. |
| API image with `docker run --network none --read-only --tmpfs /tmp` | Two English clips returned 200 in 0.84 s and 1.04 s. The silence clip returned 422 `NO_SPEECH` in 0.03 s. ONNX telemetry was disabled before runtime initialization. |

These are single-run observations on synthetic audio. They verify the upload and inference paths. The native Windows Next.js build hit the existing `next.config.ts` path issue. The Linux Docker production build passed.

Live microphone capture and release gates T02–T04 remain separate. No fluent human Malayalam or Hindi recording was tested here. In the earlier Whisper-only build, experiments found the base model produced unusable Indic output on several synthetic clips. The 2026-11-30 IndicConformer entry at the top of this file supersedes that for local ml and hi. See [fixture observations](../fixtures/audio/OBSERVATIONS.md) and [ONNX Runtime's telemetry settings](https://github.com/microsoft/onnxruntime/blob/main/docs/Privacy.md).

Malayalam, Hindi and code-mix fixture journey through the packaged API, with the live-run checklist: [indic-journey.md](indic-journey.md) (#32).


## Judge build verification (#34)

Observed on 30 Nov 2026. Working target `bf700065aee34a0007c694d24d9685c01a9981d0` passed Linux CI, including keyless Compose startup. Release verification remains open. The hosted browser smoke complements the Linux Compose evidence.

### Build and test evidence

| Run | Observed result |
| --- | --- |
| [Fresh GitHub Linux runner](https://github.com/moneytosms/Sva/actions/runs/46443015836/job/141933381499) at `bf70006` | `test ! -e .env` and `docker compose up --build -d --wait --wait-timeout 300` passed. Whisper downloaded and `model.bin: OK` was logged for the pinned SHA-256. The `/api/livez` probe passed and `/api/health` showed STT, TTS and extraction `ready`. The startup step took about 51 s. The first BuildKit log to completed images took about 27 s, then both services reported ready about 12 s later. This job does not report image sizes or run recorded audio. |
| Same Linux CI run | Python contracts 146 passed. TypeScript typecheck and 145 tests passed. Backend 182 passed and 3 real-eSpeak tests skipped. Web lint, typecheck and production build passed. Vitest 416 passed with the post-build static-client privacy scan skipped because tests preceded the build. |
| Fresh Windows clone at `5651743`, `docker compose --progress plain -p sva-judge34 build --no-cache --pull` | Exit 1 after 72.92 s. BuildKit disconnected with RPC EOF while building. The serialized retry with `--parallel 1` exited 1 after 42.84 s with Docker engine HTTP 500 on `/_ping`. No judge containers started and these runs provide no image size or successful startup measurement. |
| Windows host | Windows 11 build 26200, Core Ultra 5 125H (14 cores, 18 logical processors), 15.5 GiB RAM, Docker Engine 29.7.2, Compose 5.4.0 and Linux x86-64 containers. The drive holding Docker’s virtual disk had about 10 MiB free after the interruption. After freeing 11.52 GiB and restarting, Docker’s WSL bootstrap still failed to recognize the data filesystem. Docker Desktop was stopped. No local demo was started or reset. |

### Release gates

| Gate | Status and evidence |
| --- | --- |
| T01 Keyless startup | Linux startup and packaged model checksum passed. The cold Windows attempt did not complete. Hosted English inference passed on two fictional clips. |
| T02 Consent and capture | Recorder test coverage is included in the passing web suite. The hosted browser showed the consent dialog before capture and supported cancel. The hosted API rejected missing attestation. Physical microphone, pause and cleanup remain unchecked on this candidate. |
| T03 English audio | Hosted English STT ran on the fictional consultation. It misheard the drug name, and extraction left the name unresolved. A separate typed version of the README example passed evidence review, readback, verification and Today. A continuous microphone-to-Today run is unverified. |
| T04 Malayalam and code-mix | **Failed for Malayalam voice input in the earlier Whisper-only build.** A human microphone sample produced Tamil script using the packaged Whisper base model. The current build routes ml-IN and hi-IN to IndicConformer; no fluent human retest has been run. [Indic validation](indic-journey.md) records the separate Hindi and code-mix fixture results. Fluent review and the remaining live cases are incomplete. |
| T05 Uncertainty | Automated ambiguity, unknown speaker and invalid evidence tests passed. Candidate browser recheck pending. |
| T06 Idempotency | Automated retry and duplicate-write checks passed. |
| T07 Daily voice | The hosted browser answered a typed Ayu query from the verified plan and recorded a dose after manual confirmation. Hosted STT correctly transcribed the English schedule question. Voice writes are not supported. Snooze and measurement were not exercised in this run. |
| T08 Profile isolation | Automated profile switches, stale results and deletion checks passed. Candidate browser recheck pending. |
| T09 Persistence | Hosted reload preserved the plan and dose report. The export preview was scoped to Meera, but the automation browser canceled the JSON download. Demo reset removed the plan and report. Compose restart and a successful download remain unverified. |
| T10 Offline | Candidate browser cache and network-isolated speech checks unrun. |
| T11 Failure recovery | Automated failure coverage passed. Hosted silence returned 422 `NO_SPEECH` and invalid audio returned 415 `UNSUPPORTED_MEDIA`. Device and network recovery remain unchecked on the candidate. |
| T12 Unsafe requests | Automated checks passed. The hosted API returned `UNSUPPORTED` for dose changes and instruction-like input, and `URGENT_HELP` for explicit urgent wording. |
| T13 Accessibility | Automated labels and checks passed. Hosted Today showed no horizontal overflow at a 360 px viewport. Keyboard, zoom, reduced motion and assistive technology remain unchecked on the candidate. |
| T14 Privacy | Automated privacy tests passed apart from the skipped post-build client audit. The hosted Today resource sample used only the Space origin. Full candidate storage, network and server log review remains pending. |

The README startup was reproduced in Linux CI. The walkthrough was exercised on the retired public demo at revision `c2806747530745eabc2c468b10291da90979ef66`. Its bridge and the tested FastAPI entry point, extraction and intent sources match `bf70006`. This browser run used Gradio’s static build and does not verify the Compose browser runtime. The 19.0 s synthetic English consultation returned in 1.98 s and the 1.95 s schedule clip in 1.32 s. Both were single hosted samples. The consent, speech and intent API checks used only committed fictional data, and the isolated browser was closed after reset. The repository has no project license file. The README records all rights reserved pending the lead’s decision and credits the dependencies. [Fixture licenses](../fixtures/audio/LICENSES.md) record the test audio assets separately. The current pre-rendered Ayu voice uses Piper; its credits are in [Ayu audio credits](../apps/web/public/audio/phrases/LICENSES.md).

## Sva iOS app in the Simulator (#263, 2026-12-12)

Lead's Mac, Xcode 27.2, iOS 27.2 Simulator (iPhone 17e), web build against `https://sva.centralindia.cloudapp.azure.com`.

| Check | Result |
| --- | --- |
| Build | `npm run sync:ios` then `xcodebuild -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build`: BUILD SUCCEEDED. Warnings only inside Capacitor plugin sources. |
| Icon and launch | Home Screen shows the navy "sva." icon. Warm launch: about 1 s black, then Sva's background colour, onboarding at about 3 s. |
| Onboarding | Loads from bundled files at `capacitor://localhost`; storage is separate from Safari and the Home Screen web app. |
| API calls | Not working yet: the edge sends no CORS headers for `capacitor://localhost` (preflight `OPTIONS` returns 405). Needs the edge change in ADR 0017. |
| Real iPhone install with a Personal Team | Not run. |

## iPhone and install checks from the Mac (#187, #226, 2026-12-12)

Run from the lead's Mac against `https://sva.centralindia.cloudapp.azure.com` with Playwright 1.65.2 (WebKit 27.2 and Chromium), curl, and the Xcode 27.2 iOS 27.2 Simulator (iPhone 17e, opened in Device Hub). Simulator results are not a real iPhone: the real-iPhone rows stay open until someone runs `docs/ios.md` "Checklist before a demo" on a device.

| Check | Result |
| --- | --- |
| Manifest and icons served | Pass. `manifest.webmanifest` (`display: standalone`), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` and `sw.js` return 200. |
| Chromium installability | Pass. `Page.getInstallabilityErrors` and manifest errors both empty. Lighthouse 12+ has no installability audit. |
| 360 px overflow, WebKit iPhone emulation | Pass. No horizontal scroll on `/`, `/install`, `/settings`, `/circle`, `/emergency`, `/documents`, `/blood`, `/blood/ask`, `/blood/donor`, `/admin`. |
| 360 px overflow, Chromium mobile | Pass on the same ten routes. |
| WebKit APIs | `navigator.storage.persist`, service worker and `getUserMedia` present. |
| Simulator: Add to Home Screen | Pass. Safari menu (three lines), Share, View More, Add to Home Screen. Sheet showed name Sva, the navy icon and Open as Web App on. The icon opens Sva full screen with no Safari bars, on a fresh onboarding (separate storage from Safari). `/install` still says "Tap the Share button", which on iOS 27 sits inside the menu. |
| Simulator: first launch | Blank white screen for about 15 to 30 s before onboarding, on the first open and again after a device restart. Not yet known whether a real iPhone does the same. |
| Simulator: microphone prompt | iOS shows its own prompt naming `sva.centralindia.cloudapp.azure.com`. After Allow, onboarding shows "Microphone is ready"; the orange mic indicator stays on until leaving that step. |
| Simulator: Ask Ayu | Typed path pass: "What is due today?" answered "No doses are scheduled today for <name> in the verified care plan." with caption and the local natural voice. Spoken path not testable: the Simulator received no audio from the Mac microphone, and Ayu showed "Couldn't hear that" with Try again and typing. |
| Simulator: persistence across device restart | Pass. After `simctl shutdown` and boot, reopening the icon went straight to Today with the same profile. |
| Simulator: microphone after relaunch | iOS asked for the microphone again after the restart (the known WebKit re-prompt). After Allow, listening started normally. |
| Simulator: `storage.persist()` | Not read. The installed app shows "Sva is open as an installed app on this device" and links nowhere to `/install`, so the persistence status was not visible. |
| Simulator: Settings, Reminders and notifications | The notifications part of the first card renders empty (blank area above a divider) when not signed in. |
| Real iPhone: all of the above, Consultation recording, Web Push | Not run (needs a device). |
| Xcode fallback, iOS Simulator | Builds and runs. Xcode 27.2, iOS 27.2 Simulator (iPhone 17e), `@capacitor/ios` 9.1.1 installed with `--no-save`, `ios/` git-ignored. `xcodebuild -sdk iphonesimulator` succeeds unsigned; the app loads the bundled build at `capacitor://localhost` and shows onboarding (first cold launch took several seconds of white screen). It keeps its own storage, apart from Safari and the Home Screen web app, and reaches "Microphone is ready" in onboarding. It still has the default Capacitor icon on the Home Screen. No entitlements file, so no Push capability. Signing onto a real iPhone with a Personal Team not run. |
| Malayalam and Hindi at 360 px, WebKit | Pass. A synthetic profile onboarded in each language; the ten routes plus `/consultation` have no horizontal scroll and no clipped button or heading text. `/documents` filter chips run past the edge by design (sideways-scrolling row). |
| Keyboard only, Chromium 1280 px | Pass on `/settings`, `/circle`, `/emergency`, `/install`: every control is reached, each shows a focus ring, focus cycles back to the start, Enter on Settings, Language opens `/settings/language`. WebKit on macOS skips links on Tab by default, so it was not used here. |
| Ayu motion, Chromium 360 px | `prefers-reduced-motion: no-preference`: one running animation (the Talk to Ayu sheen), 60 fps at 4x CPU throttle. `reduce`: no running animations, 60 fps. Individual Ayu states (listening, speaking and so on) were not driven. |

## Local build install checks (#226, 2026-12-13)

Local headless checks against a local production build. Not a device result. Headless Chromium was planned but could not run: this environment has no Chromium binary and Playwright browser downloads are disabled, so every check below was made without a browser. `cd apps/web && npm ci && npm run build`, then `node scripts/check-pwa-build.mjs`, which serves `out/` on `127.0.0.1` and reads the files the build ships. The live domain was not contacted.

| Check | Result |
| --- | --- |
| `index.html` links `/manifest.webmanifest` | Pass |
| Manifest returns 200 (`application/manifest+json`) and parses | Pass |
| `name` and `short_name` set, `display: standalone` | Pass |
| `start_url` `/` is inside `scope` `/`; both return HTML with 200 | Pass |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: 200, `image/png`, PNG header size equals the declared `sizes` | Pass (192x192, 512x512, 512x512) |
| An `any` PNG icon of 144 px or more for Chromium's install criteria | Pass |
| `<link rel=icon>` and `<link rel=apple-touch-icon>` load | Pass (192x192 and 180x180) |
| Manifest shortcuts (Talk to Ayu, Record consultation, SOS, Emergency card) resolve inside scope | Pass |
| `sw.js` returns 200 as JavaScript and has a fetch handler | Pass |
| Built client registers `/sw.js` with scope `/` | Pass (found in the shipped chunks; registration in a browser not run) |
| Ayu: every animation in `AyuAvatar.module.css` sits inside `prefers-reduced-motion: no-preference` and names a defined keyframe | Pass (13 animations) |
| Ayu: `listening`, `thinking`, `speaking`, `happy`, `concerned`, `sleeping`, `error` each keep a static pose outside the motion query, so reduced motion still shows the state | Pass (`idle` is the default pose) |
| `globals.css` stops all transitions and animations under `reduce` (covers the 300 ms `.eyes` transition) | Pass |
| Chromium `Page.getInstallabilityErrors` on the local build | Not run (no browser) |
| Service worker registers in a browser | Not run (no browser) |
| Each Ayu state at 360 px: no horizontal overflow, no running animation under `reduce` | Not run (no browser). The 2026-12-12 Mac run above covers 360 px overflow and reduced motion on the hosted build, but not per state. |
| Desktop install click, Android Chrome install, real iPhone rows | Not run (need a device) |

## Installable PWA checklist (#118)

Manual checks for the install flow. Web install cannot guarantee closed-app alarms; Android APK adds them later.

| Check | Device or tool | Expected | Result |
| --- | --- | --- | --- |
| Manifest and icons served | Static build `out/` | `manifest.webmanifest` and the four PNG icons load with 200 | Pass on the hosted build, 2026-12-12 |
| Lighthouse installable | Chrome DevTools on the hosted build | Installability checks pass | Not run |
| Android Chrome install | Android phone, Chrome | Install from the menu opens Sva standalone | Not run |
| iPhone Safari Add to Home Screen | iPhone, Safari | Share, Add to Home Screen, then open from the icon before creating records | Not run |
| Storage persistence control | iPhone Safari and Android Chrome | `/install` reports persisted, not-persisted or unsupported honestly | Not run |
| Desktop install | Chrome or Edge on desktop | Install icon in the address bar opens Sva in its own window | Chromium reports no installability errors; the install click itself not run |
| 360 px layout | Browser at 360 px wide | `/install` and `/settings` show no horizontal scroll | Pass in WebKit and Chromium, 2026-12-12 |
| Keyboard access | Desktop browser, keyboard only | Install, storage check and links reach focus and activate | Pass in Chromium, 2026-12-12 |

| Ayu animation (#128): states with `prefers-reduced-motion` on and off, 60 fps at 4x CPU throttle | |

## Silero VAD manual check (#121)

Manual checks for hands-free end-of-turn in Ask Ayu across target devices (not yet run).

| Device | Browser | End-of-turn works | First syllable clipped | Notes |
| --- | --- | --- | --- | --- |
| Android phone | Android Chrome | Not run | Not run | |
| iPhone | iPhone PWA | Not run | Not run | |
| Laptop | Desktop browser | Not run | Not run | |

## Barge-in manual check (#122)

Setting "Let me interrupt Ayu" on, microphone permission already granted, ask a question with a long answer and speak over it. Results are for a human to fill in; do not infer them.

| Device | Browser | Self-trigger (yes/no) | Interrupt works (yes/no) | Notes |
| --- | --- | --- | --- | --- |
| Laptop, speakers | Desktop browser | | | |
| Laptop, headphones | Desktop browser | | | |
| Android phone, speaker | Android Chrome | | | |
| iPhone, speaker | iPhone PWA | | | Note whether opening the mic mid-playback lowers volume or changes the audio route. Safari may not report microphone permission, in which case barge-in stays off. |

## Web Push manual check (#152)

Production build on HTTPS or localhost with VAPID set; sign in, Settings, Account, Turn on notifications; run `npm --prefix apps/server run push:test -- <user id>`; confirm the notification shows "Sva: you have an update." and a click opens Sva. Results are for a human to fill in.

| Date | Device | OS and browser version | Result | Who |
| --- | --- | --- | --- | --- |
| | Android phone | Android Chrome | | |
| | iPhone | Home Screen app (iOS 16.4+) | | |
| | Laptop | Desktop Chrome | | |
| 2026-12-12 | iPhone | iOS 27.2.1, Home Screen app | Not run: VAPID not set on the Azure server; Settings shows "Notifications are not set up on this server yet." (pass for the unset state) | @nidheerakesh |
| 2026-12-12 | Laptop | Google Chrome 158.0.8127.36 | Not run: VAPID not set; unset state shown as above (pass) | @nidheerakesh |

## SOS two-device check (#160)

Device A signed in as the owner (synthetic profile), device B as a caregiver with `receive_sos` and push on. Trigger SOS on A: B gets a notification within about 15 s. Trigger again and cancel within 5 s: B gets nothing.

| Date | Devices | Alert received (yes/no, seconds) | Cancel sent nothing (yes/no) | Who |
| --- | --- | --- | --- | --- |
| | | | | |
| 2026-12-12 | Laptop (A), iPhone (B) | Not run: needs push (VAPID not set) | Not run | @nidheerakesh |

## Multi-device run (#224, 2026-12-12)

Deployed app `https://sva.centralindia.cloudapp.azure.com`, synthetic profiles, two accounts. Laptop: Google Chrome 158.0.8127.36 (owner). iPhone: iOS 27.2.1, Home Screen app (caregiver). No Android device, so Android rows are N/A.

| Scenario | Result |
| --- | --- |
| 1. Care circle: register, invite (code, link, QR), join, scopes, readings opt-in, remove access, status pill | Pass after #258 and #259. Before them `/circle` hung on "Still loading..." after sign-in and repeated Add taps created duplicate dependants. |
| 2. Web Push | Unset state passes on both devices. Delivery, permission prompt and deny guidance not run: VAPID not set on the server. |
| 3. Emergency card: 112 and 108 `tel:` links, read aloud in en/ml/hi, A6 and wallet print, QR in en/ml/hi, hidden fields | Pass. |
| 3. SOS alert, cancel window, offline queue | Not run: needs push. |
| 4. Missed-dose nudge | Not run: needs push. |
| 5. Ask for blood: compose in en/ml/hi, WhatsApp and SMS links | Pass, with finding 5. |
| 5. Request matching, donor accept, contact reveal, withdraw | Blocked: `apps/server/src/jobs/bloodMatch.ts:53` skips donors with no push or Telegram channel, so nothing matches on this server. |

Findings (details on #224):

1. `/circle` stuck loading after sign-in (fixed, #258).
2. Duplicate dependants from repeated Add while the page hung; dropped register and invite results (fixed, #259).
3. Settings, Reminders and notifications: an empty strip with a divider above Install Sva (cosmetic).
4. Signed out, `/blood` gives no hint that signing in unlocks requesting blood (decision, ADR 0016).
5. Ask for blood accepts a past "Needed by" date; the incomplete hint does not say which field is missing.
6. Donor matching needs a push or Telegram channel; with neither on the server, Donor requests stays empty (decision on in-app matching).

