# Learnings

- A notification channel only sees `RenderedMessage` and the recipient context. If a channel needs a row id or a param for a button, add it to that interface and pass it in `worker.ts`; do not read the outbox row again or widen `ChannelSender.send` ad hoc.
- The notify `TemplateId` union is the only source of template names: `daily_digest`, `missed_dose`, `sos_alert`. Some tickets name dotted ids (`digest.daily`, `sos.cancelled`) that never existed. Check `notify/types.ts` before wiring a renderer.
- Telegram inline `callback_data` is capped at 64 bytes. `v1:called:<uuid>` is 45, so one uuid and one verb is the whole budget.

Things the team found out the hard way. Each entry: what happened, what to do instead. Newest first within each section. Add an entry when a ticket teaches something a future agent would otherwise rediscover; keep it to 2-4 lines and link the issue or PR.

## Process and agents

- **2026-12-10: Stateless agents need the ticket, not the repo history.** Free or smaller models skip long protocols and re-derive context badly. Tickets now carry their own context, file ownership, commands and acceptance checks (see `AGENTS.md` "Picking up a ticket cold"). Keep root instructions short; put detail in the ticket and the closest nested `AGENTS.md`.
- **2026-12-10: A 30-step claim protocol was not followed under deadline.** The hackathon `AGENTS.md` section 5 asked for sync loops every 10 minutes. Replaced by: assign, one comment, branch, PR. GitHub's native blocked-by links carry ordering.
- **2026-11-30: Native-speaker review is a real dependency.** Malayalam and Hindi wording waited on one reviewer (@nidheerakesh). Tickets that add user-visible ml/hi strings must say "needs native review" in the PR and not block merge on it; strings ship marked `reviewed: false` in the catalog.

## Voice and models

- **2026-12-10: Float `tessdata_best` crashes tesseract.js 7.** `tesseract.js-core` 7.0.0 aborts with `missing function: DotProductSSE` on float models. Use `tessdata_fast` or the integer `4.0.0_best_int` files from `@tesseract.js-data/<lang>` (#164).
- **2026-12-10: Tesseract with `mal` or `hin` alone drops Latin drug names.** Key-token recall on ml/hi pages more than doubles with `eng+mal` / `eng+hin`. Always load `eng` alongside the script language (#164).
- **2026-11-30: faster-whisper's default temperature fallback samples.** Identical requests gave different transcripts. Pin `temperature=0.0`, `beam_size=1`, `condition_on_previous_text=False` and a token budget scaled to clip length (`backend/app/providers/whisper.py`).
- **2026-11-30: Whisper base is weak for Malayalam and Hindi.** AI4Bharat IndicConformer ONNX int8 returns native script and is used for `ml-IN` and `hi-IN`; Whisper stays for English and auto-detect (`docs/stt-model-bench.md`).
- **2026-11-30: Synthetic eSpeak clips are bad test input.** Synthetic MMS-TTS clips transcribed well; eSpeak clips did not. Use human or high-quality TTS clips for STT tests and label their origin.
- **2026-11-30: eSpeak NG is intelligible but robotic.** It is the keyless fallback, not the showcase voice. See `docs/research/voice-pipeline.md`.

## Server and database

- **2026-12-10: `scheduleEvery` job names allow lowercase alphanumeric and underscores only.** Hyphenated ids (like `"missed-dose"`) throw `job name must be lowercase ids` on server startup when `NODE_ENV !== "test"` (#153).
- **2026-12-10: The Better Auth CLI moved to the `auth` package.** `@better-auth/cli` is deprecated and stuck at 1.4; use `npx -y auth@<better-auth version> generate --config ... --output ... -y` (#106).
- **2026-12-10: Integration tests should not assume port 5432 is free.** Other local stacks often hold it; run the test container on another host port and point `DATABASE_URL` at it (#106).

- **2026-12-10: Generic erasure must not match foreign ids.** `telegram_links.telegram_user_id` is a bigint Telegram id; a `WHERE col = <sva user id>` sweep failed with a bigint cast error and returned 500 on `DELETE /api/v1/me`. Skip such columns explicitly (#108).
- **2026-12-10: OTP sends are capped at 5 per client in tests too.** `signInTestUser` has no forwarded IP, so a test file signing in more than 5 users gets 429. Build a second `createApp` with its own `createAuth` over the same database for the extra users (#146).

## Web app

- **2026-12-10: `MicVAD.destroy()` calls `pauseStream` which stops caller tracks unless overridden.** Pass `pauseStream: async () => {}` and wrap `vad.destroy()` with an idempotent guard (`MicVAD.destroy()` throws if called twice or after failed init) (#121).
- **2026-11-30: This is not the Next.js in model training data.** Next 16 changed APIs. Read `apps/web/node_modules/next/dist/docs/` for the relevant guide before writing Next code.
- **2026-11-30: `react-hooks/set-state-in-effect` is enforced.** Set state in event handlers or promise callbacks, not synchronously in effects.
- **2026-11-30: CSP blocks `eval`.** Zod runs `jitless` (`lib/zodConfig.ts`, imported first). New browser code must not need `eval`, `new Function` or a third-party origin.
- **2026-11-30: npm 10/11 crash (`reading 'edgesOut'`) on vitest 4 optional peers.** `contracts/ts/.npmrc` sets `legacy-peer-deps=true`. Do not remove it without re-testing `npm ci`.
- **2026-11-30: `@sva/contracts` is a copied `file:` dependency.** After editing `contracts/ts`, rerun `npm install` in `apps/web` so the copy and lockfile refresh.
- **2026-11-30: Stale async results are the main source of cross-profile bugs.** Every async voice/review path goes through `lib/session/session.ts` (`guard`, `commit`, abort signal). Keep this for every new feature, including server calls.
- **2026-12-10: `db.execute<T>()` needs a `type`, not an `interface`.** Drizzle constrains `T` to `Record<string, unknown>`; an interface has no index signature and fails typecheck, a type alias passes. Alias raw-SQL columns to camelCase in `RETURNING` because `execute` skips Drizzle's mapping.
- **2026-12-10: RLS tests must drop superuser.** The test connection `sva` is a superuser and bypasses RLS even with `FORCE`. Use `SET LOCAL ROLE sva_app` inside a transaction (and roll it back), and set `app.user_id` with `set_config(..., true)`. Roles are cluster-wide, so the role-creating migration must tolerate a concurrent create from another test database.
- **2026-12-10: Better Auth lowercases emails.** Test sign-in helpers that look up the captured OTP by a mixed-case email find nothing; use lowercase test emails.
- **2026-12-10: Machine-drafted ml/hi strings ship `reviewed: false`.** They stay drafts until the human review in #137 sets the flag; `check:i18n` only requires the flag to be a boolean, so it will not catch an unreviewed string.
- **2026-12-10: Pure modules take `t: TFunction = createT("en-IN")`.** English output and existing tests stay unchanged with no caller change. Logic keys (enum values, ids, status codes) never pass through `t()`; only display text does.

- Tesseract.js 7 embeds CDN defaults and does not expose its worker handle until initialization finishes. The OCR asset script builds a same-origin distribution and exposes the handle at spawn time for cancellation. Run the privacy gate after a static build to check the shipped chunks.

## Hosting

- **2026-12-10: Image metadata git mode can fail on shallow detached commits.** For exact-SHA checkouts in `workflow_run`, use workflow context and derive the SHA tags and OCI revision label from `git rev-parse HEAD` (#204).

- **2026-12-10: A static export plus no proxy moves security to the edge.** Next cannot set headers, body caps or error envelopes for `/api` once the UI is `output: "export"` (ADR 0002). Caddy (#105) owns them, so a request that skips the edge skips them too.
- **2026-12-10: Callers validate replies themselves.** With no Next route in between, nothing on the server checks the speech API's reply. Every browser caller parses the reply with the contract schema (`@sva/contracts`) before using it.
- **2026-11-30: Hugging Face Spaces sleep and need keepalive workflows.** The free Space needed a keepalive cron and a Gradio wrapper, and every hosting difference leaked into UI code (`isHostedDemo`). Sva 1.0 moves to one Azure VM with the same Compose file as local (ADR 0006).
- **2026-11-30: API image size is dominated by models.** 1.61 GB API image with Whisper base + IndicConformer ml/hi. Budget RAM and disk for every model added; the 4 GB VM is the hard ceiling.
- **2026-12-10: jsonb reorders object keys.** Comparing a stored jsonb value with the request body by `JSON.stringify` reports false changes; compare with keys sorted.
- **2026-12-10: The outbox worker polls every 5 s by default** (`startWorker` `intervalMs`), so an SOS alert lands about 5 to 10 s after the cancel window closes, not immediately. Not changed here (notify is #151's file).
- **2026-12-10: `sos_events.status` stays `pending` after delivery.** Nothing flips it to `sent` on worker delivery, and `sosActive` in the summary treats any `pending` event as active forever. Needs a follow-up in the worker or summary.

- **2026-12-10: Piper cold start is slow.** `piper-tts` 1.9.0: import `PiperVoice` from `piper_tts`, not `piper` (deprecated alias that warns). The first synthesis after start takes about 10 s on a laptop CPU (ONNX warm-up), close to the 15 s speak timeout; later ones take about 1 s. `synthesize_wav` writes into a `wave.Wave_write`, so wrap a `BytesIO`.

## On-device LLM eval

- **2026-12-10: Committed ml/hi extraction fixtures are Tier 0 output.** `extract-ml-hi.json` and `extract-followups.json` are regenerated from the rules, so any eval on them scores Tier 0 at 100% by construction. A model can only tie or lose there; add independently labelled cases before trusting a Tier 0 vs Tier 1 comparison.
- **2026-12-10: Ollama 0.30.8 cannot pull `gemma4:e2b`** (registry 412, newer client required). The tag is 3.5 GB of weights plus a 0.99 GB vision projector.
- **2026-12-10: Closing the `AudioContext` behind `createMediaElementSource` silences that element for good.** The element stays routed into the closed context, so never replay an `<audio>` after its `useAyuLevel` cleanup; create one element per chunk.
- **2026-12-10: httpx logs full request URLs at INFO, and httpcore at DEBUG.** For Azure OCR that would put the endpoint and operation ids in logs, so `providers/azure_docintel.py` attaches drop-all filters to those loggers (a level change in a test or deployment cannot undo a filter). `backend/requirements.txt` marks `httpx` under "test-only" but it is a runtime import (`sarvam.py`, `azure_docintel.py`) and the image installs the whole file.
- **2026-12-10: Piper renders are not byte-stable across runs.** Two `assets/pipeline/voice/render.sh` runs gave the same text and different `.m4a` hashes, so the committed `phrases.manifest.json` hashes are the only reproducibility check. Re-render only when phrases or voices change, and commit the new files with their manifest.
- **2026-12-10: `piper-tts` 1.9.0 installs the module as `piper_tts`.** `import piper` works but raises a deprecation warning; the render script imports `piper_tts`.
- **2026-12-10: `beforeinstallprompt` fires once at page load.** Capture it app-wide in `lib/platform/install.ts`, not in the component that shows the install button; a component mounted later misses the event.
- **2026-12-10: Account tokens live in their own IndexedDB database.** They sit in `sva-auth`, separate from `sva`, so health resets never sign out and account deletion never touches health records.

## Cloud speech

- **2026-12-10: `Capabilities.cloud` is a required key.** Any web test or fixture that builds a `Capabilities` object fails the zod parse without it (`cloud: { provider: null, userKeysAllowed: false }`); `cloudAvailable()` then silently reports false.
- **2026-12-10: Azure Learn pages now show custom-subdomain hosts** (`<name>.cognitiveservices.azure.com`). The regional `<region>.stt.speech.microsoft.com` and `<region>.tts.speech.microsoft.com` hosts used here were not re-confirmed against a live key; verify on the first real call.
- **2026-12-10: Sandbox tests without jsdom** can still render a client component: mock `react` `useState`/`useEffect` and use `renderToStaticMarkup` (see `apps/web/tests/cloud-speech-ui.test.ts`).

## Copy and wording gates

- **2026-12-11: A new feature catalog is registered in four files, not one.** `messages/index.ts`, `messages/all.ts`, `locales/ml.ts` and `locales/hi.ts` each list every catalog; `tests/i18n.test.ts` fails until all four have the new entry (#154).

- **2026-12-11: The README "no Hugging Face" grep also hits model links.** The `rg -i "hugging ?face"` check matches `huggingface.co` URLs in the acknowledgments, so name those models in code ticks instead of linking the model page (#120).

- **2026-12-10: Copy greps match code comments.** The #103 acceptance grep (`rg -i "open demo|this demo|..." apps/web/app apps/web/components`) also hits `//` comments, so `components/ProfileProvider.tsx` (line 131, "Open demo profiles") fails it even though no user sees it. Reword such comments in the ticket that owns the file, or exclude comments from the grep.
- **2026-12-10: `EXPORT_NOTICE` is asserted by tests.** `lib/db/export.ts` still says "Fictional demo data" and `tests/export.test.ts` asserts it, so copy tickets for the UI leave that string alone.

## Care circle and sharing

- **2026-12-10: `qrcode-generator` does not encode UTF-8 by default.** Malayalam and Hindi text need UTF-8 bytes (`TextEncoder` / `stringToBytesFuncs["UTF-8"]`) or scanned QR text corrupts non-ASCII characters (#157).
- **2026-12-10: The interim Caddy edge returns 503 for `/api/v1`.** Circle flows are tested with a stubbed `fetch` only until the account server sits behind the edge, so two-browser checks wait for that.
- **2026-12-10: `tests/a11y-gate.test.ts` pins the exact list of files that render `Sheet`.** A new sheet must be added to that list, or the gate does not cover it.

## Voice, refills and Android (Wave of #122, #127, #171, #184)

- **2026-12-10: vad-web reports an utterance only after speech plus the end-silence wait.** Barge-in starts its own minimum-speech timer from `onSpeechStart` and cancels it on `onMisfire`. Browsers without `permissions.query({ name: "microphone" })` (iOS Safari) never arm barge-in, by design (#122).
- **2026-12-10: A new store in `EXPORT_STORES` also needs a label in `components/ExportProfile.tsx` `LABELS`**, or typecheck fails (#171).
- **2026-12-10: `apps/mobile` needs `typescript` installed or `cap` cannot read `capacitor.config.ts`.** The generated Android template has CRLF and trailing whitespace, so `apps/mobile/.gitattributes` sets `android/** -whitespace` to keep `git diff --check` clean (#184).
- **2026-12-10: Ayu's level meter has two taps only: `recorder.liveStream()` and `player.onAudioElement`.** It reuses the recorder's `MediaStream`, so never call `getUserMedia` again for it; barge-in's stream must not feed the avatar, and the device voice (`speechSynthesis`) has no audio node, so `liveLevel` stays false (#129).
- **2026-12-10: Release APKs are signed with `apksigner` after `zipalign` in the workflow, not in Gradle,** so no signing secret reaches Gradle (#186).
- **2026-12-10: e2e must use `https://localhost`, not `127.0.0.1`.** Caddy serves host `localhost` only. OTP sends are limited to 5 per 15 minutes per IP, so one stack allows about two caregiver-spec runs; reset with `docker compose down -v`. An erased subject id cannot be registered again (403), so the spec leaves Meera's circle in place (#163).
- **2026-12-10: `npm run lint` scans `playwright-report/` after a local e2e run** because `eslint.config.mjs` does not ignore it; delete the report or add the ignore in the ticket that owns the config (#163).
- **2026-12-10: `LocalNotifications.schedule()` opens the Android "Alarms and reminders" settings on every call unless the notification is inexact.** Check the exact-alarm setting first and schedule inexact with a warning when it is denied (#185).

## WhatsApp demo
- **2026-12-10: The log redactor hides keys, not values.** `createLogger` redacts keys such as `token` or `phone`, but a token or number inside a string value is logged as is. The WhatsApp adapter logs only status, provider code and a reason enum; never pass provider error text or `error.message` to the logger.
- **2026-12-10: `wa.me` needs digits only.** `+`, spaces and leading zeros break the link; `waLink` strips them and drops numbers outside 10 to 15 digits rather than sending a half-valid link.
- **2026-12-11: Turbopack does not split a module's exports across chunks.** A catalog exporting `en`, `ml` and `hi` from one file shipped all three in the shell even when only `en` was used eagerly. Separate files per locale are the only reliable split. Also, a top-level `Object.assign(...)` export is never tree-shaken, so keep three-locale aggregates (`lib/i18n/all.ts`) out of client imports.
- **2026-12-11: The privacy gate forbids localStorage entirely.** UI preferences go in the IndexedDB `meta` store under their own key (see `lib/ux/coach.ts`, `lib/today/layout.ts`) and must be excluded from deletion counts in `lib/db/deletion.ts`.


## Blood request tests need their own districts

Donor matching is by district, so integration tests that share one database must use a different district per scenario or donors from earlier tests join later batches. Also `signInTestUser` shares one OTP rate-limit bucket: at most about 5 sign-ins per test file; create other users with `createTestUser`.

## Push and SOS (#152, #160, #190)

`tests/privacy-gate.test.ts` forbids localStorage, sessionStorage and cookies anywhere under lib, components and app: keep small client state in memory or IndexedDB. The SOS machine maps both `not_signed_in` and `no_recipients` to kind `none`, and it never emits a cancel after a server `sosId` exists (it sends only after the 5 s window), so `cancelSos` is exported but unused by the UI. `@capacitor/camera` 9 marks `Camera.getPhoto` deprecated in favour of `takePhoto`/`chooseFromGallery`.

## Native phone SOS cannot be triggered by an app (#240)
iPhone Emergency SOS and Android Emergency SOS, Safety and Samsung SOS messages have no public API for web, PWA, Capacitor or native apps. Android blocks `ACTION_CALL` to emergency numbers, so `tel:112` only opens the dialer and the person taps Call. Do not build "trigger phone SOS" or auto-dial (it would also hide the card a bystander needs), and never imply Sva does either.

## SEND_SMS on Google Play needs a declaration (#240)
`SEND_SMS` is a restricted permission: a Play release needs a Play Console permissions declaration (emergency alert use), reviewed case by case. The CI debug and GitHub Release APKs are unaffected. The SOS text goes only to contacts the person opted in, after the 5 s cancel window; iPhone and web use `sms:` and `wa.me` links the person taps.

## Plural placeholders are checked per form (#137, #441)
`scripts/check-i18n.mjs` now also compares `{placeholders}` form by form, so a `one` form that hard-codes `1` instead of `{count}` fails (Hindi selects `one` for 0). Seven catalogs (`admin`, `blood`, `bloodCompose`, `donor`, `notifications`, `sos`, `telegram`) set `reviewed` once in a `map` line instead of per entry.

## A guarded first load can hang after a same-profile cancel (#258)
`ProfileProvider` calls `session.invalidate("cancel")` when the visible profile set changes (right after sign-in). That keeps the profile, so an effect keyed on the profile id does not re-run and a read dropped by `guard` leaves the screen loading. Use `loadGuarded` from `lib/session/load.ts` for a screen's first read.

## Local compose stack for e2e (#259)
`compose.yaml` sets `name: sva`, so `docker compose up` in a second checkout reuses (and can replace) another checkout's running containers; use `docker compose -p <name>` and `SVA_DB_PORT` for a separate stack. Keyless dev makes a new `BETTER_AUTH_SECRET` on every server start, so restarting only the server breaks sign-in (`BetterAuthError` on `/me`) until the database volume is reset (`down -v`). The OTP send limit is 5 per 15 minutes, so reset the stack between repeated e2e runs. Pass `E2E_OTP_LOG_CMD="docker compose -p <name> logs --no-log-prefix server"` and `E2E_LATENCY_MS=400` to `circle-real-profile.spec.ts` to widen race windows.

## iOS Simulator on Xcode 27 (#187)
Xcode 27 has no `Simulator.app`; the simulator window is `Xcode.app/Contents/Applications/DeviceHub.app`. `xcrun simctl` boots devices, opens URLs, installs and takes screenshots headless, but taps only land when Device Hub is the front window, and synthetic typing arrives garbled. The Simulator got no audio from the Mac microphone, so test Ayu's voice on a real iPhone.

## Native apps call the API cross-origin (#263)
The Android app runs at `https://localhost` and the iOS app at `capacitor://localhost`, so every `apiUrl()` call is cross-origin and needs CORS at the edge (JSON POSTs send a preflight `OPTIONS`). `SVA_EXTRA_ORIGINS` only relaxes the Caddy Origin check; it adds no CORS headers. Do not turn on `CapacitorHttp` to dodge this: it returns `audio/wav` bodies as text and ignores `AbortSignal`.

- `currentMode()` is a memory mirror that starts at the default. Anything calling `apiUrl()` on page load must wait for the stored mode, or it runs as connected even when device-only is stored (#275).

- Wave numbering from milestone issues alone is wrong when a blocker sits outside the milestone (#266); compute waves from the blocked_by API (#271).
- JavaScript match `index` and lengths are UTF-16 units; evidence spans are code points. Convert with `cpLen(text.slice(0, index))` before calling `span` (#313).

- `tests/sos-safety.test.ts` pins exact JSX and call literals in `AskAyu.tsx` and `UrgentHelp.tsx`; adding a prop on those lines fails it (#282).

- Whole-word matching misses Malayalam inflected forms (അമ്മയ്ക്ക്), so bystander terms need a prefix rule, not just more words (#411).

- Guide sources carry an `id` that the strict `GuideCitation` contract rejects; strip it when building a `GuideAnswerMatch` (#280).

- On a new install's very first load there is no localStorage mirror, so `apiUrl()` callers that run before `ProcessingModeLoader` resolves still see "connected" (#277).
- A table with a user id column must be added to `ERASURE_USER_TABLES` and `EXPECTED_TABLES` together or the schema test fails (#349).

- Python `_plus_months` returns None (not a clamped date) when the day does not exist in the target month; the TypeScript port does the same (#314).

## OpenAI strict json_schema rejects oneOf

Pydantic tagged unions emit `oneOf`/`discriminator`; rewrite to `anyOf` (see `_strict_schema` in `backend/app/probe.py`). Not yet confirmed by a live call.

## Adding an exported store cascades

A new `EXPORT_STORES` entry also needs labels in `components/ExportProfile.tsx` and updates to tests that pin DB_VERSION, store counts, export counts and the release-gate seed.

## Validating destination URLs

`isIP()` returns 0 for bracketed IPv6 from `URL.hostname`, and `URL.search`/`hash` are empty for a bare `?` or `#`. Strip brackets and check `href`.

## Porting Python regex rules to JS

Python `\b`/`\w` are Unicode-aware, JS `\b` is ASCII: use lookarounds on `[\p{L}\p{N}_]`. Python `$` also matches before a trailing newline (`(?=\n?$)`).

## MediaRecorder flush is late

The last chunk arrives after `stop()` returns: stamp it with the clock value captured at stop.

## a11y gate lists files

`tests/a11y-gate.test.ts` lists every file using `<Sheet>` or `<audio>`; add new ones there.

## Key rotation keeps the route version

Guard late writes with the credential's `rotatedAt` as well as the version.

## Missing evidence is caught only in the receipt UI

`PlanRepository.applyMedication` accepts a medication whose present field has no evidence; only `blockers()` in the receipt asks for words. Prefill code that clears a field's evidence must rely on the receipt blocking, and domain tests should not expect the repository to refuse it.

## Do not count microtask ticks in tests

`Response.blob()` resolves in a different number of microtask ticks on Node 22 and 24, so a `flush()` of N `Promise.resolve()` calls can stop before playback starts. Drain with `await new Promise((r) => setTimeout(r, 0))` instead (not under fake timers).

## Compose case-marked phrases as whole keys (#441)
Malayalam and Hindi change the noun before a postposition ("रात के खाने के बाद", "...ത്തിന് ശേഷം"), so a `{meal}` slot filled with the standalone word reads wrong. Give each combination its own key (`today.mealTiming.<relation>.<meal>`) through a static map; keys are never built from pieces.

## eSpeak Indic clips cannot rank STT models

Every model up to Omnilingual 1B scores about 0.93 CER on the eSpeak ml and hi fixture clips, but 0.05 to 0.15 on the MMS renderings of the same scripts. Split results by voice before calling a model failing; pooled ml and hi CER mostly measures the corpus.

## Routed endpoints have no Caddy route yet

`/api/intent/routed`, `/api/extract/routed` and `/api/transcribe/jobs` are called by the web clients, and the backend serves `/v1/intent/routed`, `/v1/extract/routed` and `/v1/transcribe/jobs`, but `deploy/Caddyfile` only rewrites exact paths such as `/api/intent`, so these return the 404 "Unknown API path" in a deployed stack. The clients show their failure states. Adding the routes (and a body limit for audio on the jobs path) is deploy work.
- **2026-12-13: An app stuck on the loading skeleton in local tests may be the server.** `python -m http.server` drops some chunk requests (`net::ERR_SOCKET_NOT_CONNECTED`), so React never hydrates: 2 to 7 of 20 loads stalled, against 0 of 140 on a keep-alive server. Serve `out/` with `node scripts/serve-static.mjs`, check with `node scripts/load-loop.mjs <url>`.
- **2026-12-13: A proxy in front of `next dev` must pass the `/_next/hmr` WebSocket.** If the upgrade fails, the dev app never hydrates: skeleton, disabled buttons, no page errors, only a WebSocket 400 in the console.
- **2026-12-13: A grantee sees its own care link as `active`.** `GET /subjects/:id/links` returns only the caller's link for a non-owner, so "some link is active" does not mean "I own this profile". Sync tasks use `ownsActiveLink(links, userId)`; sample profiles have fixed ids, so two signed-in browsers on sample data hit this.
