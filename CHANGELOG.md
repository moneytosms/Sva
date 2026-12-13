# Changelog

All notable changes to Sva. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/). Every merged PR adds one line under `Unreleased` (see `AGENTS.md` section 2, step 6).

## [Unreleased]

### Fixed
- The landing site matches main: Ayu voice mode and dose reminder calls are listed, nearby care shows sourced access details, and it no longer says family check-ins arrive on WhatsApp and Telegram, which are switched off.
- Sign-in codes work from the iOS and Android apps: the account server trusts the native app origins (it answered 403 before), and the per-IP code limits are 20 sends and 30 checks per 15 minutes.
- "Near me" place searches use the phone's location, when allowed, to sort listed places by distance and show the km; the apps now declare location permission.
- The demo profile's SOS contact Arjun now receives the SOS text (opted in) at the lead-approved demo number.
- The voice-mode card test uses a reserved fixture phone number, so the privacy check passes on main again (#483).
- Pages no longer jump when moving through the tabs on iPhone: iOS skips the page transition animation.
- Overlapping speech requests now wait up to 15 s for the local voice instead of failing with BUSY, so several phones can hear Ayu at once.

### Security
- When the model provider is out of credits (Sarvam 402), Ayu's model route answers `unavailable` with reason `credits` instead of a generic provider error.
- Ayu's model route allows 30 uncached model calls per client every 10 minutes, so an open route cannot run up provider spend.

### Changed
- After a transcript arrives, one guided step names each voice (Doctor, Me, Caregiver, Someone else) and hides private words or lines; identifiers written in digits are masked before any transcript is saved or sent (#455).
- Voice mode offers Sarvam speech with one consent card when the server has it, so no trip to Settings is needed (#454).
- Processing settings say on-device voice is coming soon when "On this device only" is selected.
- New installs start with the Sva server for speech and Ayu instead of device-only, because no on-device voice models ship yet; device-only stays a choice in Settings.
- Today's SOS row fits one line at 360 px: recipients show on the SOS confirm step only, and the Today help moved into Customize Today.
- An App | Voice switch in the header slides into the live screen; on a device-only install the screen shows one quiet line with a link to Settings (#454).
- Live screen polish: primary-colour mic, typing behind the keyboard button, a layered aura and live state labels; fixes the finished verification card losing its region name (#454).
- Voice mode is a hands-free live conversation: it listens on entry and after each reply, you can talk over Ayu, a live orb shows listening, thinking and speaking, turns stay as a transcript and four chips run common actions (#454).
- One way into voice mode: the "Talk to Ayu" pill and the bottom-bar mic open it, the expand icon is gone, and the first-run tip cards are no longer shown (#455).

### Added

- A ten-slide pitch at `/pitch/` on the project site (story, problem, audience, solution, care receipt, Ayu, family and safety, architecture, status) with a numbered top nav, arrow keys and a Pitch link in the landing nav.
- With consent and operator opt-in, long visit recordings are transcribed with speaker turns by Sarvam, and sarvam-105b suggests medicines, follow-ups, tests, quoted advice and questions; every item quotes the transcript and still needs review (#455).
- A three-screen welcome guide with one big button each (language and Start, sample data first or your own name, microphone), and a Nearby care button on Today so phones reach care finding in one tap (#483).
- Answer CORS on `/api/*` for the origins in `SVA_EXTRA_ORIGINS`, so the iOS and Android apps can call the API once production lists `capacitor://localhost https://localhost` (ADR 0017).
- Autofilled interactive consultation review (`components/consultation/review/**`) with automatic extraction, inline field editing, tap-to-see evidence quotes, one-tap field-by-field verification, follow-up reminders, doctor's advice quotes, and one-tap questions for next time (#455).
- Add "Load demo data" in Settings with a confirmation step that creates or reuses a separate Demo profile and seeds medicines (verified and pending proposals), today doses, appointments, refills, documents, consultation review, local care circle entries, and emergency card details.
- Make voice-mode cards interactive (inline documents, live places search with consent and accessibility evidence, confirmed Taken/Snooze dose actions, compact appointments/refills/visit/summary cards) (Refs #461).
- Ayu incoming calls for dose reminders and a demo test reminder (#457).
- Offer the category map search handoff and wheelchair access notice when `find_places` matches no listed places (Refs #461).
- Add golden-path Playwright e2e spec (`apps/web/e2e/golden-path.spec.ts`) covering voice-mode onboarding, sample consultation, verification, persistence, Today, Places and 112 urgent flow, and update `docs/demo.md` step 10 (#459).
- Add voice tools for readings, symptoms, documents and care navigation, with confirmed local writes (#461).
- Voice mode speaks and captions the recording time warnings, and offers the labelled sample consultation when a visit cannot be recorded or transcribed (#455).
- Voice mode (#454): a full-screen Ayu screen (header button or `?voice=1`) with tap to talk, typed fallback, captions, result cards and the fixed 112 message. Cards, consent, Yes/No confirmation and medicine verification run on the voice agent.
- Run a visit from voice mode: confirmed recording (two minutes on the Sva server), transcript and unverified suggestions, a labelled sample consultation, and a resume card so a draft survives back and reload (#455).
- Voice verification of medicines: Ayu asks each field with the quoted words, takes yes, no or the person's own value (spoken or tapped), asks how the details were checked, and only then adds the medicine to the care plan (#456).
- Client agent loop and local tool registry for voice mode: offline fast path, on-device tools, confirmed dose logging (#453).
- Add consent-gated Ayu agent turns with local urgent checks and device-executed tool calls (#452).
- Define the voice-mode agent turn and tool contracts in TypeScript and Python, with per-tool argument checks and size limits (#451).
- Add a dev-only OpenAI-compatible agy proxy and smoke script for local Ayu agent testing (#462).
- Show signed-out people on /blood one short hint that signing in lets them ask for blood or join the donor circle, with a button to sign in (#445).
- Match opted-in donors who have no linked alert channel too, so they see matching requests under Donor requests in the app; only linked donors get an alert, and they are picked first (#446).
- Let a person choose an approved intent route for Ayu in Settings, label every outside answer with its provider, and offer Ask again or Use Sva without it on failure, never a silent fallback (#364).
- Let a person preview the exact visit text, send it to their approved extraction route, and compare its unverified suggestions beside the device's, with any suggestion whose quote does not match the visit text left out (#366).
- Let a person preview the recipient, storage and deletion support, send a recorded visit to their approved batch transcription route, follow or cancel it, and add the result as a new transcript version with speakers unknown and one paragraph per turn (#380).
- Add audit tests for live Places failures and revoke, quick-action side effects, the consent Not now button, batch transcription handles and logs, and urgent Telegram voice order; correct the speech bench README digest note (#288, #340, #347, #379, #383, #390).
- Bench ten larger and Indic-capable offline STT models on desktop and record a per-language shortlist for the phone runs; ADR 0018 stays a provisional no-go (#288).
- Script the offline visit-to-112 journey as a Chromium spec with zero `/api/` requests, plus a real-phone checklist for every candidate device (#324).
- Add `apps/web/scripts/check-pwa-build.mjs`, a browserless check of the local static build's manifest, icons, service worker and Ayu reduced-motion rules, and record its local results (#226).
- Compare a recorded visit with a saved prescription during review, choosing per differing field with nothing preselected; choices only prefill the receipt and are dropped when either source changes (#323).
- Prepare guarded Android and browser interfaces for offline speech and a cache-only desktop timing probe; ADR 0018 still keeps engines and model packs disabled (#292, #299).
- Review visit suggestions one at a time with exact local evidence and separate field confirmation; add Android speech asset verification, Sarvam structured chat, and opt-in Telegram voice replies without enabling external providers (#293, #320, #377, #383).
- Record the provisional offline speech no-go without selecting or downloading model weights (#289).
- Offer consent-gated recovery and confirmed local deletion for unfinished visit recordings (#308).
- Return cited Telegram guide answers and hand protected requests back to Sva without writing records (#339).
- Open Talk, Record visit and SOS confirmation from three navigation-only Android home-widget buttons (#341).
- Bind routed intent and extraction to current consent, exact evidence, and proposals only; no live rollout (#363, #365).
- Show separate toilet accessibility evidence and dated cleanliness observations, with a Maps search handoff (#398).
- Preview SOS recipients and read only checked bystander facts; first-aid content stays empty without recorded review (#285, #286).
- Align local visit transcript windows, preserve uncertain spans, and recover interrupted recordings with one atomic gap (#307, #310).
- Show dated care-plan sources and preview visit summaries, reminders, self-reports and permitted care-circle check-ins in Ayu (#330, #331, #333, #335, #337).
- Guard Telegram urgent responses and separate spoken-reply consent from linking (#338, #382).
- Show per-feature consent and bind external OCR to a current profile’s grant (#347, #348).
- Add admin provider management and policy-gated routing adapters without enabling live services (#358, #367, #369, #370, #373, #375, #379).
- Open device-local care-access filters, show optional live Places results separately, and add official pharmacy, blood centre, and lab handoffs (#388, #390, #392, #394, #395).
- Add speech benchmark size evidence, provider scorecards, and safe local quick-action shortcuts (#288, #340, #401).
- Keep each accessibility feature separate and show only dated cleanliness evidence within the proposed freshness window (#397).
- Kerala accessibility-tag and ODbL evaluation for link-out only; no OpenStreetMap import (#399).
- Connected-journey phone test protocol and evidence sheet (#403).
- M6 story coverage matrix, release checks, and lead decision template (#405).
- Stateless Google Places search proxy and shared search contracts (#389).
- Internal provider catalogue and usage endpoints (token-gated, `/internal/v1`) and an admin route probe via the processing service (#355).
- Record a whole visit (up to 60 minutes) from the consultation screen with per-visit consent, on-device audio, re-consent when someone joins, and a list to play or delete recordings (#306).
- Hospital emergency-department evidence (confirmed, no, or not confirmed with 112) and a destination preview before opening Google Maps (#387).
- Deferred medication, follow-up and measurement suggestions stay on the device as needs-review candidates, never active (#319).
- Field-by-field comparison of visit and prescription suggestions with resolution validity checks (#322).
- Bystander SOS read-aloud script built only from caller-confirmed facts (#284).
- Overlapping recognition window planning, word reconciliation and bounded transcript segmentation (#309).
- One-item-at-a-time visit review queue state with defer, resume, reject and recap (#318).
- Validated Google Maps directions and search URL builders for civic places, checked before any external map link opens (#385).
- Per-category detail and handoff slots on the places screen, four feature catalogs, all six category filters and URL prefiltering (#386).
- Admin provider route endpoints: create, edit, write-only credential, enable, disable and rollback, each audited; a new key disables the route and a new host or provider kind drops the stored key and policy review (#354).
- Long visit capture engine with consent gate, space checks, 2-minute parts and pause gaps; no UI yet (#305).
- On-device medication extraction (`extractLocal`), a port of the server rules with fixture parity tests (#315).
- Provider endpoint destination validation with an operator-approved host list on the account server (#352).
- Provider key encryption helpers (AES-256-GCM seal/open, KEK loader) on the account server (#353).
- Ayu routes detected tasks to their own views, after the SOS and urgent checks (#328).
- Admin provider route contracts with fixtures; no response schema returns a credential (#350).
- Visit audio is stored on this device as ordered, recoverable chunks in IndexedDB, DB v9 (#304).
- Pre-rendered 112 urgent message audio in English, Malayalam and Hindi, played offline on press with no `/api/speak` fallback (#283).
- Versioned Cache Storage management and SHA-256 verification for web speech packs (#298).
- OpenAI-compatible chat adapter and internal `POST /v1/routes/probe` for checking a provider route with fixed synthetic text before it is enabled (#357).
- Detect care-circle status questions and build shared-summary facts per person (#336).
- Follow-up date, cue, vague phrase and facility rules ported from Python to TypeScript (#314).
- Parse a spoken dose, symptom or reading into an unconfirmed draft, keeping the user's words and units (#334).
- Provider route and encrypted credential tables in migration 0003 (#349).
- Processing-service routed-provider registry and catalogue client that rejects stale or unavailable routes before any transfer (#356).
- Ayu follow-ups for tomorrow or yesterday from the day last shown, with Start over and a choice for Hindi "kal" (#327).
- Offline fallback that answers Ayu guide questions from bundled cited blocks, and scope filtering before any guide request (#280).
- Ayu parses reminder snooze requests; only 15, 30 or 60 minutes and never an implied duration (#332).
- Session-scoped, memory-only per-feature processing grants bound to profile, route and notice version (#345).
- Routed processing contracts: provider catalogue, consent binding, routed intent and extraction results, transcription job status (#351).
- Active-plan and visit-prep question detectors with dated plan facts (#329).
- Urgent help in Ask Ayu hides the active profile's emergency card, script and SOS contact names when the statement is about someone else or unclear, until an explicit press (#282).
- Ayu short-lived conversation context and day follow-ups (#326).
- Port Malayalam and Hindi rule patterns, normalization and code-point spans to TypeScript (#313).
- Settings > Processing lets people choose "On this device only"; status shows device-only and no server health check is made (#275).
- Health-scope check for Ayu requests: unrelated topics are refused and mixed requests keep only their health part (#278).
- Classify whose emergency card an urgent statement may show (self, other, unknown) for bystander mode (#281).
- Draft the M6 benchmark protocol, device matrix, thresholds, staged synthetic visit scripts and safety cases (#272).
- Add shared extraction parity fixtures with complete requests for English, Malayalam, Hindi and follow-ups (#312).
- Add device-wide processing settings that refuse and count API calls while device-only mode is on (#274).
- Add an on-device speech interface with readiness types, a 30 s utterance guard and a test fake (#290).
- Record the multi-device run (care circle, emergency card, blood composer; push-dependent rows blocked on VAPID) in `docs/validation.md` (#224).
- Link lab reports to visit tasks with an Ayu readback and explicit confirmation (#264).
- Add a 90-second demo video section under the landing-site hero (`site/public/media/sva-demo.mp4`, loads only on play).
- Add the Capacitor iOS app in `apps/mobile/ios` with the Sva icon and launch screen, installed from the lead's Mac with a free Personal Team (ADR 0017, #263).
- Add English spoken review of suggested visit tasks and voice navigation from the common Ayu mic (#260).
- Add `docs/ios.md`, the iPhone Home Screen install and free Xcode fallback runbook, and record Mac-side install checks in `docs/validation.md` (#187).
- Transcribe a saved whole visit through the Sva speech server after confirmation, then open the standard consultation review (#448).
- Route Ayu model requests through a restricted Caddy endpoint and wire its opt-in production settings to the speech service (#470).

### Changed
- Polish document proposal quote cards to remove side-tab accent borders (#467).
- Polish readings, customizer, and settings tap targets, chart label size, and reminder permission error recovery (#466).
- Polish emergency card, blood, and civic guidance tap targets, form controls, and borders (#467).
- Polish Today and onboarding tap targets, heading order, and readings error recovery (#466).
- Polish shared shell, global CSS contrast, tap targets, and side-border styling for launch (#467).
- Fill the M6 story matrix with evidence from main: landing merge, tests and CI run for each ticket, open gaps, and issues whose state differs from main; no story marked passed (#405).
- Add optional quote offset recovery and reasoning-effort selection to the local LLM evaluation harness.
- Cloud speech needs a per-feature, per-profile consent, is blocked in device-only mode, drops replies after consent is withdrawn, and no longer accepts a user Sarvam key (#346).
- Places split into per-category modules with optional evidence fields for accessibility, emergency care, accreditation and cleanliness (#384).
- New installs start device-only; installs with existing profiles stay connected (#277).
- Ask Ayu refuses off-topic requests on the device, before any request; a mixed request sends only its health part (#279).
- M6 Ayu roadmap table; offline speech and urgent 112 audio decisions recorded in ADR 0008, 0009, 0014 and the voice AGENTS.md (#271).
- Mark every Malayalam and Hindi catalog entry reviewed after the fluent-reader review, unify repeated labels, and fix the `{count}` placeholder in two `one` plural forms; record the review in `docs/i18n-review.md` (#137).
- Record the mobile Lighthouse results for the redesigned landing page (#250).
- Refine `site/` into a compact, viewport-fitted Porcelain glassmorphic showcase with a split 3D Ayu hero, `FeatureTabsSection`, `CareBentoSection`, `ToolsMarqueeSection`, border-beam `GlassCard`, and restored `AyuSwimBackdrop`, removing hero eyebrow clutter.
- Redesign `site/` into an Apple-clean Porcelain and Navy consumer product page (`StickyPhoneWalkthrough`, multilingual `VoiceAndReceiptScreen`, `DailyCareScreen`, `HorizontalToolsStrip`, `SafetyScreen`, and `GetSvaFinale`), removing `/guide`, `AyuSwimBackdrop`, and all technical jargon.

### Fixed
- Voice mode on a device-only install now says Ayu needs the Sva server and offers the processing setting, instead of asking for consent and then failing (#454).
- Browser tests no longer stall on the loading skeleton: the cause was the ad-hoc test server dropping chunk requests, not the app. Adds `apps/web/scripts/serve-static.mjs` and `load-loop.mjs` (#481).
-- Today's doses and medicines re-read after a voice action saves a record (#453).
 Make meal timing grammatical in Malayalam and Hindi, keep Malayalam medicine names and nav labels from overlapping at 360 px, and check plural placeholders per form (#441).
- Remove the empty divider above Install Sva, re-read a second invite link on the join page, and drop a stray merge marker from this file (#440).
- Run the built-client privacy gate in CI after the static export, and fail there when the export is missing instead of skipping (#432).
- Ask for blood no longer offers or shares a past "Needed by" date, and its hint names only the fields still missing (#424).
- Make the speech player chunk test drain pending work instead of counting microtask ticks, so it passes on Node 22 as well as 24 (#422).
- Allowlist the four reviewed official handoff links on the places route so the built-client privacy gate passes after a build (#430).
- Recognize more spoken Malayalam and Hindi place searches and apply the named district filter (#388).
- Keep account, speech, health, and OCR startup on the device until the saved processing mode is known; storage errors stay device-only (#412).
- Repair browser CI for device-only defaults and the current visit database without skipping connected or offline checks.
- Urgent help hides the active card for bare family words and they/them, and the report, walkthrough and visit review panels pass the subject (#411).
- Catch urgent chest pain with words in between (ml, ml-Latn, hi, hi-Latn, en) and Malayalam bystander wording such as "not waking up" in the web, backend and Telegram urgent rules; new terms pending native review (#423).
- Family circle: re-read after a dropped register or invite, show the load error with Retry instead of loading forever, re-enable Create invite code, refresh the caregiver's person page, and say when someone is already in the circle; add a two-person e2e for a hand-made profile and a dependant (#259).
- Stop `/circle` and the wallet renewals widget from staying stuck when the session is cancelled during their first load after sign-in (#258).
- Keep visit reminders, the donor heading, emergency sharing controls, and long Settings labels readable on narrow screens. Record the Sva 1.0 accessibility and performance measurements (#196).
- Fix `site/scripts/verify.mjs` apex base normalization and gitignored doc scanning, compress story backdrop JPGs, eliminate scroll jitter, refine hero and water-caustic framing, update the site favicon, and reach 100 Performance and 100 Accessibility in Lighthouse (#193).
- Point the landing page's Open Sva and Try Sva links to the deployed web app by default (#257).
- Open Talk to Ayu when the Ayu mascot on Consultation is pressed (#442).

### Added
- Pre-showcase security and privacy review (`docs/security-review.md`) and plain-language data/DPDP posture document (`docs/privacy.md`), covering the 11 `SPEC.md` section 8 threats, route-by-route authorization sweep, dependency audits, privacy checks, external processors, and breach runbook (#195).
- Add an accessible Ayu walkthrough to review upcoming visit tasks, hear transcript quotes, and confirm checklist completion in English, Malayalam and Hindi (#252).
- Add a build-gated synthetic showcase kit with two device profiles, rehearsal-only caregiver and donor seed tooling, and a three-minute walkthrough (#194).
- Motion-first Astro 7 + GSAP 3.15 + Lenis 1.3.1 landing showcase (`site/`) with a Deep Navy hero into 7 Porcelain and Navy story chapters, Astro View Transitions to `/guide/`, self-hosted Malayalam and Devanagari fonts, and a matching Hybrid Deep Navy and Porcelain sign-in screen redesign in `apps/web/components/account` (#193).
- Customize on Medicines, Visits, Records and Help; page transitions on tab and back navigation; a light pink Talk to Ayu pill and a Settings gear on phones; switches and sheets on React Aria Components (#239, #245).
- Settings is a grouped list with a page per topic, Today's header fits on one row (SOS, card, customize, help), and the SOS screen shows one countdown line, a cancelled state and an SMS button that opens the default Messages app on Android (#239, #240).
- One private local profile per device, named at onboarding; dependants, the family circle, caregivers, Telegram, Web Push and the donor circle need sign-in and are hidden when signed out, gated links return after sign-in, older multi-profile installs keep every record as dependants claimed on sign-in, `relation` on subjects and care links, a group view of the circle on Today and a dev-only `seed:dev` server script (#239).
- SOS contacts in Settings with SMS and WhatsApp buttons on the SOS screen, automatic texts on Android through an in-repo `SosSmsPlugin` (`SEND_SMS`), a compact ID-card view of the emergency card and Call 112 first (#240).
- Add responsive blood-request creation, tracking and donor response screens with Telegram response buttons and contact details gated by acceptance (#177).
- Add linked Telegram text and voice quick help for shared dose summaries, with an explicit inbox hand-off that expires after 72 hours (#156).
- Add a cited scam check and a profile-scoped 1930 report card with on-device read-aloud through Community help (#180).
- Telegram digests, missed-dose nudges and SOS alerts (#155): the `telegram` outbox channel renders summary counts, times and names at send time, escapes HTML, adds "Open in Sva", "Called them", "Mute 1 day" and location buttons, honours `muted_until` for digests and nudges but never for SOS, and a daily digest job enqueues one row per recipient, subject and local day.
- Telegram bot and account linking (#154): grammY bot with `/start <token>` single-use deep links (SHA-256 stored, 10 minute expiry), `/unlink`, a secret-header webhook, `POST /api/v1/telegram/link-token`, `GET /api/v1/telegram/link` and `DELETE /api/v1/telegram/link`, plus a Settings, Account section that states Telegram is not end-to-end encrypted before linking.
- Scripted asset pipeline (`assets/masters/ayu.svg`, `assets/pipeline/tokens.json`, `assets/pipeline/icons/generate.mjs`, `assets/pipeline/tools/check_manifest.mjs`, `assets/pipeline/Makefile`, and `manifest.json`) generating deterministic SVGs and PNG app icons (#191).
- Cited civic guide corpus (`apps/web/content/guides/*.json`, strict Zod validator, `docs/guides-sources.md`, and `scripts/check-guides.sh`) covering 1930 cyber fraud reporting, scam warning signs, PM-JAY, Ayushman Vay Vandana, KASP/Karunya, blood donation basics, and eSanjeevani (#179).
- Web Push (#152): VAPID-optional server sender with endpoint allowlist, subscription routes (5 per account, audited), service worker push and click handlers, and a Notifications section in Settings, Account. Pushes only say "Sva: you have an update."
- SOS alerts now reach the care circle through the server (#160); the owner's emergency card syncs to the circle with only the fields shown on the card.
- Native camera, share and notify seams for the Android app (#190): system camera and photo picker, card sharing through a temporary cache file, and an honest note instead of Web Push in the APK.
- `/admin` console and `/api/v1/admin/*` (admin only, 404 for others): service health, outbox counts, feature flags with audit, tester invite email, accounts and audit metadata; never health data. Admins reach it from the Account page (#162).
- SOS mode: hold 2 s (or confirm step) opens a full-screen card with Call 112 and 108, a 5 s cancel window, optional location on press, offline queue and read-aloud script; alert transport is a stub until #160 (#158).
- `/blood/donor`: step-by-step donor opt-in with consent, self-reported donation log, thank-you badges and downloadable card, one-tap withdraw and erase (#176).
- Guided first run: Ayu welcome, language, who it is for, microphone explainer and a try-Ayu question; skippable, replayable from Settings (#142).
- Blood requests: background donor matching in batches of 10 (up to 50) with outbox notification, contact revealed to both sides only after a donor accepts, 24 h expiry and rate limits (#175).
- `/blood/ask` composer: build a blood request in English, Malayalam or Hindi with a preview, then copy or share it yourself; nothing is stored or sent by Sva (#178).
- Donor circle API: opt-in with consent, self-reported donation log, one-call withdraw and erase, rate limited and audited (#174).
- `/blood` hub with an on-device blood donor eligibility self-check cited to NSBC 2022 Annexure 4, never-pay notice and official pointers (#172).

- Experience kit on Today, Medicines, Visits, Records and Settings: area "?" help sheets, Today first-run coach marks, "What does this mean?" explainers, shared loading/empty/error/offline states (#144).
- Today widgets: Readings to take, Medicine left (refill countdown), Family circle, and Renewals (documents now take an optional "Valid until" date); all customizable.
- Add a sourced Kerala facility directory with on-device filtering and optional distance sorting (#182).
- Emergency card QR pairs each line with English when the card is in Malayalam or Hindi.
- Customize Today: show, hide, reorder and place sections in columns, saved on the device; Emergency card shortcut back in the Today header.
- Add cited hospital and claim checklists with local wallet matches (#170).
- Offer consented Microsoft Azure photo reading when enabled, with dedicated wallet review spacing (#199).

- Review medicine suggestions from prescription photos with highlighted evidence and written-prescription verification (#168).
- Confirm bill details in the wallet and see yearly spending by payer (#169).

- Read and highlight printed English, Malayalam and Hindi text in wallet photos on this device (#166).
- WhatsApp share links (`waLink`, `WhatsAppShareButton`) and an optional, off-by-default Cloud API demo channel sending a content-free template to at most 5 allowlisted testers (#161).
- Native exact dose reminders on Android: 7-day rolling window, generic lock-screen text, and Taken or Snooze actions that open a confirm sheet before anything is recorded (#185).
- Playwright e2e specs for onboarding, consultation verification and the caregiver link, with a CI `e2e` job against the compose stack (#163).
- Ayu's gills and mouth follow the live mic level while listening and the server or pre-rendered audio while speaking; `concerned` beside the 112 card, `sleeping` when offline, and a short `happy` pulse after an answer (#129).
- Android release workflow: debug APK on pull requests, tag-triggered signed APK as a draft GitHub Release with SHA-256, and the lead runbook `docs/android-release.md` (#186).
- "Let me interrupt Ayu" setting (off by default, detect-only barge-in with a self-trigger guard) and a silence-length setting for hands-free listening (#122).
- Ask Ayu suggestion chips from the active profile's records, a help sheet of supported questions, first-run coach marks and mic tooltips (#127).
- Optional tablets-on-hand count per medicine on /medicines with a calm refill reminder when fewer than 5 days remain at the current schedule (#171).
- Capacitor 9 Android app (`apps/mobile`, `in.sva.app`) bundling the static UI with stage-time CSP injection, and the `apps/web/lib/platform` seam (`isNative`, `onAppResume`, `tap`) (#184).
- Add VM bootstrap, scheduled image refresh, encrypted Postgres backups, restore checks, and a cost guard (#113).
- Add Postgres verification and a privacy gate to CI, and publish runtime images from tested main revisions (#111).
- Run the static app, speech API, account server, Postgres and migrations together with keyless Docker Compose and an HTTPS smoke test (#110).
- Caddy edge image with the static web export, HTTPS, API routing, request limits, and local integration checks (#105).
- Piper local voices for en-IN, ml-IN and hi-IN in the speech API, with eSpeak NG fallback and an `X-Sva-Voice` header naming the engine that spoke (#123).
- Pre-rendered Ayu phrases (nine per locale in en-IN, ml-IN, hi-IN) as AAC `.m4a` from pinned Piper voices, replacing the MMS welcome clips (#125).
- Opt-in cloud voice: Azure Speech (F0) beside Sarvam, Sarvam `codemix` mode for Malayalam and Hindi, `Capabilities.cloud`, `ALLOW_USER_PROVIDER_KEYS` gate for bring-your-own keys, and `X-Sva-Voice: azure` (#126).
- Voice note, audio file (up to 20 MB) and text inbox (`/inbox`, `InboxRepository`) with confirmation-gated routing to consultation review, symptom note or Ask Ayu (#130).
- On-device document wallet (`/documents`, `DocumentRepository`, `OcrResult` contract) with JPEG EXIF normalization and scaling, PDF storage, type filters, viewer sheet, delete and metadata-only export (#165).

- IndexedDB v8 (sync-ready records): 8 pre-created 1.0 stores, `STORE_REGISTRY` with sync modes, UUIDv7 `newId()`, per-device `deviceId` in `meta`, and `stamp()` (`createdAt`, `updatedAt`, `rev`, `deviceId`) on every repository write; v7 rows read unchanged (`apps/web/lib/db`).
- Ayu `concerned` state, pure `mapVoiceToAyuState` mapping, and a real-level `--level` meter (`lib/voice/level.ts`) driving mouth and gills; the fixed talk, pulse and flutter loops are gone (#128).
- `POST /v1/ocr/extract` and `GET /v1/ocr/status`: consented, stateless external reading through Azure Document Intelligence `prebuilt-read`, off unless `ALLOW_EXTERNAL_PROVIDERS=true` and `AZURE_DOCINTEL_ENDPOINT`/`AZURE_DOCINTEL_KEY` are set, with `OcrMetadata`, `OcrExtractResponse` and `OcrStatus` contracts in both runtimes (#167).

- OCR bake-off: synthetic en/ml/hi document set in `fixtures/documents/`, Tesseract.js and Azure harness in `scripts/ocr-bakeoff/`, results in `docs/research/ocr-bakeoff.md` (#164).
- Sva 1.0 planning package: rewritten `SPEC.md` (milestones M0 to M6, feature catalog, architecture, data, gates), `AGENTS.md` for stateless agents, `ROADMAP.md`, `GLOSSARY.md`, ADRs 0001 to 0015 in `docs/adr/`, research in `docs/research/`, Azure runbook and cost plan in `docs/deploy/azure.md`, `docs/learnings.md`.
- GitHub milestones, tracking issues and implementation tickets for Sva 1.0.
- `packages/db` (`@sva/db`): full server schema in Drizzle with the init migration, UUIDv7 `newId`, advisory-locked `migrate`, erasure registry and feature flag seeds (#106).
- `apps/server` (`@sva/server`): Hono scaffold with validated env, Drizzle client, `ErrorEnvelope` errors with `no-store`, redacting JSON logger, in-memory rate limiter, `/api/v1/livez` and `/api/v1/health`, and a Dockerfile (#107).
- `contracts/ts/src/server`: frozen v1 account-server contracts (me, subjects, care links and invites, shared summary, emergency card, SOS, push, Telegram, doses, inbox relay, donors, blood requests, admin) with `ServerErrorEnvelope`, `SERVER_SCHEMAS` and fixtures (#109).
- `apps/server`: Better Auth email OTP sign-in with bearer tokens and EdDSA JWKS, `can()`, transactional `audit()`, account erasure, verified admin seeding, mailers, and `GET`/`PATCH`/`DELETE /api/v1/me` (#108).
- `apps/server`: care circle API: register and erase subjects, single-use 72 h invites (6-digit code or link, HMAC at rest), accept, list, scope edits and revoke for care links, and `activeLinksWithScope` (#146).
- `apps/server`: SOS trigger and cancel (`POST /api/v1/subjects/:id/sos`, `POST /api/v1/sos/:id/cancel`) with a 5 s cancel hold, outbox fan-out to `receive_sos` caregivers, rate limits and audit, and `PUT /api/v1/subjects/:id/emergency-card` (#159).
- `apps/server`: shared summaries (`PUT`/`GET /api/v1/subjects/:id/summary`) and `GET /api/v1/circle` with per-scope field filtering, 24 h stale flag, active SOS, audit rows; `packages/db`: RLS backstop migration with the `sva_app` role on `shared_summaries`, `emergency_cards` and `care_links` (#149).
- `apps/server/src/notify`: notification outbox with idempotent enqueue, `SKIP LOCKED` worker with backoff and dead-lettering, channel registry, en/ml/hi templates, advisory-locked `scheduleEvery` and `outboxStats` (#151).
- Sva can be installed as an app, with an install guide and storage check (#118).
- `scripts/llm-eval`: reproducible Tier 0 vs Gemma 4 E2B eval harness (schema, evidence, field F1, null fidelity, intent safety, latency) with Tier 0 baseline in `docs/research/llm-eval.md`; Tier 1 outcome deferred until a device run (#188).
- `apps/web/lib/i18n`: typed per-feature catalogs, `t`/`createT`, `Intl` formatters, `LocaleProvider`; app shell strings in en/ml/hi (ml/hi unreviewed drafts), "Early access" tags replace "Demo"; `scripts/check-i18n.mjs` (#116).
- `contracts/ts/src/blood/compatibility.ts`: cited ABO/RhD donor compatibility table per component (`donorGroupsFor`) for donor matching, verified against NSBC 2022 and Lifeblood, with `docs/research/blood-compatibility.md` (#173).
- Choose screen and Ayu voice language at onboarding and in Settings (#117).
- Optional sign-in with an email code and a server account section; health records stay on the device (#119).
- Readings view with a plain line chart of your own entries (#139).
- 14-day per-medicine strip of reported doses (#140).
- Experience kit: steps, state views, coach marks, help sheet and motion tokens (#143).
- Care circle: invite family by link, QR code or code, join from an invite, and manage what each person sees or revoke their access (#147).
- Device builds and publishes the shared summary, and a "What your family sees" page shows what is shared, with readings as an opt-in (#148).
- Caregiver status pill on Today and on the person summary view (#150).
- Guided `StepFlow` and `StateView` experience kit across consultation recording and medication, follow-up, measurement, and note receipts (#145).
- Missed-dose caregiver nudges: device dose schedule sync with per-medicine mute switches on `/circle/sharing` and server scan job enqueuing `missed_dose` outbox rows (#153).
- Rebuilt emergency card with per-field visibility switches, contacts list, age/hospital/notes, card language, UTF-8 QR code, PNG/PDF export and share, A6/wallet print, `/emergency` route, and `/#emergency` shortcut (#157).
- Sentence-chunked `SpeechPlayer` playback with sequential `/api/speak` synthesis, `BUSY` retry, `piper`/`azure` voice header labels, and `splitSentences` helper (#124).
- Client-side Silero VAD v5 hands-free end-of-turn for Ask Ayu commands with same-origin `/vad/` assets, MediaRecorder push-to-talk fallback, and `'wasm-unsafe-eval'` CSP token (#121).

### Removed
- Remove the user-supplied Sarvam key path; cloud speech uses only the server key (#344).

- Hugging Face Space deployment pipeline (`space/`, `scripts/build-hf-space.sh`, `deploy-hf.yml`, `keepalive-hf.yml`, `docs/deploy-hf.md`), `apps/web/lib/hosting.ts`, and hosted-demo UI copy (#102).

### Changed
- Settings Account tab: icons on sign in, sign out and Telegram actions, a Telegram mark on its card, and a quieter delete-account button.
- Reviewed Malayalam and Hindi `today.urgent.message`, `today.urgent.call112`, and `today.urgent.disclaimer` catalog copy (#137).
- README rewritten for Sva 1.0: the real Compose stack (Caddy on https://localhost, account server, Drizzle and Postgres), a served architecture overview, honest processing-place and limit notes, and the per-package commands from `AGENTS.md` (#120).
- Android release APK now runs only from Actions > Android > Run workflow on main with a version input; tag pushes no longer trigger it (#186).
- `/blood` and `/blood/ask`: two big tiles on the hub, one question per screen in the eligibility check with "None of these" lists, tap-button composer with message-bubble preview and Share first; shorter copy in en, ml and hi.
- Log reading offers only the units each known reading uses (BP as upper/lower boxes, sugar mg/dL or mmol/L, weight kg or lb, pulse bpm, oxygen %), a thermometer slider with a °C/°F switch for temperature, and no duplicate preset when the plan already has that reading.

- Ship only English UI strings in every page; Malayalam and Hindi load on first use (catalogs split into `messages/{en,ml,hi}/`, ADR 0012 amended). First-load JS per route drops by about 400 KB raw.
- Whole-app UI pass: Today as a configurable two-column dashboard, Records as a no-scroll tile hub with live counts, a stepped Emergency card editor with a live preview and a slim card toolbar, single-panel Readings, card-style Medicines, Upcoming-first Visits, sticky add bars on Documents and Inbox, consultation progress steps, sectioned Settings, and one Share menu for invites.
- Remove secondary subtext and "sample data"/"fictional" labels across the app; safety, consent and processing-place copy stays.
- Docker web build excludes Android output from its context and caches npm downloads.
- Overhauled Emergency Card into an Apple Health Medical ID layout with a single `Share & Print` menu and clean empty state, restored the clean 4-item sidebar with a `FolderHeart` icon for Records, added a `TodayReadingsChart` sparkline on Today, and seeded rich synthetic sample records for both Meera and Arjun (`demoSeed.ts`).
- Optimized static assets and bundle load (`copy-vad-assets.mjs` 90M to 17M, `fetch-ocr-assets.mjs` 25M to 12M, lazy-loaded `AskAyu`/`ProfileSwitcherSheet`/`CardScreen`/`DoseActionSheet`/`ReminderSync`, memoized `ProfileProvider`, cached `sw.js` shell lookup, stopped 30s IDB polling in `TodayDoses`, added `optimizePackageImports` + `browserslist`), fixed mobile tap highlights/selection, renamed History to Records, and overhauled desktop layouts and entry flows across Emergency Card, Today, Medicines, Visits, Readings, Consultation, Documents, Inbox, Care Circle, Settings, Install, and Summary.
- Simplified Today quick actions into sheets, added a 1-tap profile switcher and mobile `Ask Ayu` pill in `AppShell`, added session turn history and listening/speaking indicators to `AskAyu`, and added calm skeleton loading placeholders to `Onboarding`.
- Simplified Talk to Ayu (`AskAyu`) into a centered live-voice layout with an anchored bottom control dock, icon-tucked secondary actions, and matching `sva.` web app icons.

- `DESIGN.md`: updated to 1.0 early-access contract for animated Ayu states, readings, adherence strip, SOS/emergency card, caregiver status pill, inbox, documents and localization (#141).
- Product posture moves from hackathon demo to showcase product with invited testers; medical-safety rules unchanged (ADR 0001, 0014).
- Hackathon-era `AGENTS.md` issue protocol replaced by the cold-start ticket workflow (ADR 0015).
- The interim web edge sets the CSP and security headers, returns JSON errors for oversized requests and compresses responses (#104).
- Python CI, Dockerfile, and gates (`contracts/python`, `backend`) switched from `pip` to `uv` with `ruff` and `pyright`.
- The UI builds as a static export and calls the speech API through `apiUrl()`; Next.js proxy routes removed (#104).
- Onboarding, Settings and About copy moves from demo and hackathon wording to early access: "Early access: do not rely on Sva for medical decisions" on Onboarding and Settings, sample profiles labelled fictional, and About rewritten to list only shipped features and real limits (#103).
- Consultation screens translated into English, Malayalam and Hindi drafts (#131).
- Review and receipt screens translated, blocker messages included (#132).
- Today, medicines, doses, measurements and symptoms translated (#133).
- Visit preparation, appointments and the emergency card translated (#136).
- Today shows the next dose, a since-yesterday line and clearer empty states (#138).
- Ayu's panel, answers and read-aloud wording now come from the i18n catalogs; approved Malayalam and Hindi read-aloud text is unchanged (#134).
- Settings, About, export, delete, service status, onboarding and the pre-visit summary now follow the interface language; new Malayalam and Hindi text awaits native review (#135).

### Fixed
- Caregivers no longer see "SOS active" forever for an uncancelled SOS: it ends one hour after the SOS was raised (#240).
- Telegram alerts from a localhost dev server no longer fail: the app link button is left out, since Telegram rejects localhost URLs.
- SOS on Today sits in the page header as a 56 px button instead of its own row; the hold ring shows only while holding.
- Say all eight blood groups as positive or negative in emergency card and SOS audio in English, Malayalam, and Hindi while displaying compact symbols (#233).

- Keep quiet-hours donors out of the blood request HTTP test fixtures (#229).
- Run Azure Postgres backups with container-scoped access and schedule them before VM auto-shutdown (#214).
- Use a valid Azure Blob container name for encrypted Postgres backups and restore checks (#209).
- Fix the mobile header overflowing 360 px with wide fallback fonts; update the caregiver e2e to the code-and-Share invite sheet (#216).
- Demo seed no longer marks a dose taken before its slot when seeding just after midnight; boundary tests at 00:00, 11:59, 12:00, 12:01 and 23:59 in IST and UTC.
- Emergency card editor: live preview shows beside the form on desktop (no stray toggle), card rows stack instead of overlapping in narrow previews, and the card language picker no longer clips Malayalam.
- Android app: the top bar no longer sits under the status bar, and status bar icons stay dark (#184).
- Long Malayalam and Hindi labels wrap inside buttons, tabs and the sidebar instead of spilling over the page.
- Android app: the launcher icon, splash screen and notification icon now use the `sva.` wordmark instead of the Capacitor defaults (#184).
- Android app: reminders now reschedule as soon as a change is saved, and the Today footnote no longer says reminders only work while Sva is open (#185).
- Android app: opening a page address such as `/medicines/` directly now shows that page instead of Today (#184).
- Fix production PostgreSQL startup and remove privacy-check violations in WhatsApp test fixtures and demo CLI output (#206).
- Refill card: count and question no longer mix an untranslated unit into the sentence, and focus returns to Set/Update after saving (#171).

- Update the Caddy edge check to expect the CSP token required by local Silero VAD.
- Publish runtime images with tags and revision metadata derived from the tested commit, including detached checkouts (#204).

## [1.0.0-hackathon] - 2026-12-01

Hackathon build for Scaler x Wispr Flow "India Runs on Voice", extended through 2026-12-09.

### Added

- Reproducible Blender hero assets for Ayu, including a porcelain pond scene, silent videos, mobile posters, and a headless render check (#192).
- Cited guide answers in Ask Ayu, using local retrieval on the Sva server with explicit refusals outside the verified guides (#183).
- Cited health scheme guides with an offline age check and a direct link to scheme paperwork (#181).
- Consented consultation recording, local transcription (faster-whisper base for English, AI4Bharat IndicConformer for Malayalam and Hindi), editable transcripts with revisions.
- Rule-based extraction of medication, follow-up and measurement proposals with evidence spans in English, Malayalam and Hindi; field-by-field verification; versioned medication plans and corrections.
- Today view with dose occurrences, self-reported adherence, snooze, measurements, symptoms, follow-ups and notes; pre-visit summary; export, delete and reset.
- Ask Ayu by voice or text with deterministic intents, on-device fallback rules, readback in the profile language, urgent phrase handling (112 message).
- Prepared visit questions with transcript evidence matched by a local multilingual E5 model; visit recaps; checklist tasks from visits; emergency card.
- Optional Sarvam cloud speech with explicit consent; eSpeak NG local speech output.
- Shared contracts in `contracts/` (Pydantic and Zod) with drift checks; CSP, skip link, bundled Indic fonts, print styles.
- Hugging Face Space deployment, GitHub Pages landing site, pitch deck and demo video.
