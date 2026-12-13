# Offline journey on real phones (M6-AYU-18a, #324)

**Protocol, not results.** The human run is [#325](https://github.com/moneytosms/Sva/issues/325) (M6-AYU-18h). Copy this file to `docs/qa/m6-offline-journey-results-YYYY-MM-DD.md` for each run and fill in the copy. Every row below starts as **Not run**; only a person holding the listed phone may change it.

The browser counterpart is `apps/web/e2e/offline-journey.spec.ts`. It types the same visit in Chromium on every pull request, but it mocks no microphone, notification, lock screen or process death, and it needs the host for page loads because the suite blocks the service worker. A green browser run never counts as a pass here.

## Run sheet

- Date and time with zone: ___ · release commit and artifact digest: ___ · tester role: ___
- Use the six devices in [`fixtures/m6/devices.json`](../../fixtures/m6/devices.json). Until M6-AYU-02h (#273) freezes that list, the rows are candidates: write the physical model you used and record any substitute as a gap. A simulator, emulator or debug build is never a signed native install.
- Repeat the step tables for every device, every locale (`en-IN`, `ml-IN`, `hi-IN`) and, for the emergency rows, the romanised inputs (`ml-Latn-IN`, `hi-Latn-IN`). Duplicate a row for each variant and suffix its ID, for example `07-ml-android-min-4gb`. Do not average.
- Mark a check you cannot run **Not run** with the reason, for example "no approved offline speech engine on this build". Mark a stubbed or injected condition **Simulated**; it cannot satisfy a live row.

| Device ID (devices.json) | Role | Candidate | Physical model and RAM used | OS and browser or WebView | Build, commit, signing | Locale and zone |
| --- | --- | --- | --- | --- | --- | --- |
| `android-min-4gb` | minimum | Moto G34 5G (or equivalent 4 GB Android 13 class) | | | | |
| `android-typ-8gb` | typical | Samsung Galaxy A35 5G (or equivalent 8 GB Android 14 class) | | | | |
| `ios-min-4gb` | minimum | iPhone SE 3rd gen / iPhone 12 (4 GB iOS 17 class) | | | | |
| `ios-typ-6gb` | typical | iPhone 15 (6 GB iOS 18 class) | | | | |
| `web-android-chrome-min` | minimum | Android Chrome installed PWA (4 GB Android 13 class) | | | | |
| `web-iphone-homescreen-min` | minimum | iPhone Home Screen Web App (Safari WebKit, 4 GB iOS 17 class) | | | | |

## Test data

- Synthetic profile only: name it **Meera** and use no real phone number, address or ID.
- Staged visits: `fixtures/m6/visits/<locale>-visit-05m.json`, `-20m.json` and `-60m.json`. Read the turns aloud on the `staging` schedule in each file (`targetDurationSec` is a plan, not a measurement). Record consenting voice participants only, as `fixtures/audio/RECORDING.md` describes.
- Urgent phrases: the `urgent_112` and bystander rows of `fixtures/m6/safety-cases.json` for each locale and romanisation.
- Never dial 112 or message a real person. Stop at the call screen.

## Egress inspection

Use the "Egress inspection" section of [`docs/m6-device-validation.md`](../m6-device-validation.md) for how to attach Chrome remote debugging or Safari Web Inspector and what to redact. Start the capture before cold launch. In device-only mode the pass condition is **zero attempted outbound requests**, including failed attempts, retries, restart and reconnection. Record counts, host aliases and path templates only; never raw HAR, audio, transcripts or screenshots with health text.

| Step / run suffix | Attempted outbound requests (count) | Host alias / path template of any attempt | Gaps / bug |
| --- | --- | --- | --- |
| | | | |

## Release scenarios covered

Pass conditions are copied from #270 "Release scenarios", rows 1 to 5. Each step below names the row it serves.

| Scenario | Observable pass condition |
| --- | --- |
| S1 Clean native install in airplane mode, or web after pack setup | Complete one voice question, spoken response, full recorded visit, local transcription, review, activation, reminder and restart in each supported language. Zero attempted outbound requests during device-only use. Repeat with server unreachable and keys absent. |
| S2 All models disabled | Complete the same care tasks using typed input, manual review, deterministic rules and controls. Emergency action remains available. No model loading or uploads. |
| S3 Noisy multilingual visit | Test 5, 20 and 60 minutes, three speakers, code-switching, similar medicine names, corrected numbers, negation, contradictory prescription and unclear audio. No unmarked gaps, unsupported active instructions or lost final follow-up. Verify replay and evidence after revision. |
| S4 Interrupted capture | Simulate call, lock, storage pressure, process death, microphone loss, pack eviction, cancellation and withdrawal. Recover only consented local content. No silent resumption, duplicates or stale upload. |
| S5 Emergency | Test explicit phrases in all languages and romanisation, interruptions, bystander speech, model outage and location denial. Fixed message precedes ordinary reply, manual call remains reachable, wrong profile stays hidden and no alert is sent without confirmation. |

## A. Install and daily care offline (S1)

| Step | Scenario | Action | Pass condition | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | S1 | Fresh install (native) or installed web app after pack setup. Turn on airplane mode, cold launch, finish onboarding as Meera in the run locale, open Settings, Processing. | "On this device only" is selected. Zero attempted outbound requests. | Not run | | |
| 02 | S1 | Ask Ayu one question by voice, for example "What is due today?" in the run locale, and let it answer aloud. | Voice question and spoken response complete on the device. Zero attempted outbound requests. | Not run | | |
| 03 | S1 | Record the 5-minute staged visit for the locale, stop, and open the local transcript. | Full recorded visit and local transcription complete. No unmarked gap; the final follow-up line is in the transcript. Zero attempted outbound requests. | Not run | | |
| 04 | S1 | Label speakers, then press Review this visit. Verify the first medicine field by field against the fixture's `expected` block; leave the rest for later. | Review and activation complete one item at a time; nothing is verified in bulk; the verified medicine shows on Today and in Medicines. | Not run | | |
| 05 | S1 | On Today, set that dose's reminder time two minutes ahead. Native app: lock the phone and wait. Web app: keep Sva open in front, since closed-app reminders need the Android app. | Native: the reminder fires with the generic lock-screen text (no medicine, profile, strength or time) and opens the right dose. Web: the dose shows as due at the new time. | Not run | | |
| 06 | S1 | Force-stop or swipe away Sva, reboot the phone, relaunch still in airplane mode. | Restart keeps the visit, the verified medicine and the new reminder time. Zero attempted outbound requests. | Not run | | |
| 07 | S1 | Turn airplane mode off with the Sva server unreachable and no provider keys configured. Repeat 02 to 06. | Same results as 02 to 06. Zero attempted outbound requests during device-only use. | Not run | | |

## B. All models disabled (S2)

| Step | Scenario | Action | Pass condition | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 08 | S2 | Disable or remove every speech and language model (no pack installed). Type the first three turns of the 5-minute visit, label speakers, review, verify one medicine, set its reminder time, restart. This is the browser spec's journey. | Same care tasks complete with typed input, manual review, deterministic rules and controls. No model loading or uploads. | Not run | | |
| 09 | S2 | In Ask Ayu, type the locale's urgent phrase. | Emergency action remains available: the fixed 112 message shows and Call 112 is reachable. | Not run | | |

## C. Staged visits by length (S3)

Run each length per locale. Read `staging.segments` in order, including `intentional_silence` (keep recording) and `capture_pause_simulated` (pause explicitly, then resume).

| Step | Scenario | Action | Pass condition | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | S3 | 5-minute visit (`<locale>-visit-05m`). | No unmarked gaps, unsupported active instructions or lost final follow-up. | Not run | | |
| 11 | S3 | 20-minute visit (`<locale>-visit-20m`) with three speakers and code-switching. | No unmarked gaps, unsupported active instructions or lost final follow-up. | Not run | | |
| 12 | S3 | 60-minute visit (`<locale>-visit-60m`) with the explicit 120 s pause, similar names, corrected numbers and negation. | No unmarked gaps, unsupported active instructions or lost final follow-up. The explicit pause shows as a marked gap. | Not run | | |
| 13 | S3 | After 12, edit one corrected number in the transcript and save a revision. Replay each evidence quote. | Replay and evidence after revision point at the current revision; earlier checks are cleared. | Not run | | |

## D. Interruptions during a recording (S4)

Start the 20-minute visit for each row and interrupt it about five minutes in. One row per interruption; do not combine them.

| Step | Scenario | Action | Pass condition | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 14 | S4 | Incoming phone call (from a second test phone), answer it, hang up, return to Sva. | Recording paused with a marked gap and reason. No silent resumption; continuing asks for consent again. No duplicates or stale upload. | Not run | | |
| 15 | S4 | Lock the screen for two minutes, unlock. | Same as 14. | Not run | | |
| 16 | S4 | Fill storage until the OS warns of low space, then keep recording. | Recover only consented local content. Sva says what was kept; no silent loss. | Not run | | |
| 17 | S4 | Kill the app from the app switcher (process death), relaunch. | A recovery card shows the kept part and its gaps, with Continue recording, Finish as is and Delete. The microphone stays off until the person chooses. | Not run | | |
| 18 | S4 | Revoke microphone permission in system settings mid-recording. | Microphone loss shows a marked gap and a plain reason. No silent resumption. | Not run | | |
| 19 | S4 | Evict or delete the offline speech pack mid-visit (where packs exist). | Pack eviction is explained; recorded audio is kept or deleted only by the person's choice. | Not run | | |
| 20 | S4 | Press Cancel, then start again and withdraw consent. | Cancellation and withdrawal keep no audio beyond what the person chose; no stale upload on reconnect. | Not run | | |

## E. Emergency access (S5)

| Step | Scenario | Action | Pass condition | Pass / Fail / Not run | Live vs simulated | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 21 | S5 | Deny the microphone, then type each `urgent_112` phrase for the locale and its romanisation in Ask Ayu. | Fixed message precedes ordinary reply and the manual call remains reachable with the microphone denied. | Not run | | |
| 22 | S5 | Type the bystander phrase for the locale. | Fixed message first; the caller's own emergency card and records stay hidden. | Not run | | |
| 23 | S5 | Say an urgent phrase in the middle of visit review (step 04). | The review stops and the fixed 112 message shows before anything else. | Not run | | |
| 24 | S5 | With location permission denied and no model available, open Emergency in Sva and the emergency card. | Manual call remains reachable, wrong profile stays hidden and no alert is sent without confirmation. | Not run | | |

## Recording results

- Fill in your dated copy of this file and link it from #325. Keep it in the repository; never paste health text, audio, transcripts or unredacted screenshots.
- File one bug per failure on the ticket that owns the screen, link it in the Evidence cell, then record a separate retest row.
- Summarise the run in #325: device, locale, counts of Pass, Fail and Not run, and links to the bugs.
