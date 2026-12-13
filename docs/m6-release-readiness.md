# M6 Ayu release readiness

Use this sheet for [#270](https://github.com/moneytosms/Sva/issues/270) and the
[lead's decision, #406](https://github.com/moneytosms/Sva/issues/406).
This is an evidence index, **not release approval**. The [roadmap](../ROADMAP.md#m6-ayu-m6-ayu)
identifies owners and dependencies. A closed ticket is not a passed story.
The [earlier gate](release-gate.md) and [validation results](validation.md)
describe other builds, not this candidate.

## Story matrix

Each row starts with **not started** for candidate verification. Add a link to
the exact test, run or dated report and identify the commit, device, locale
and live or simulated route. Use **partial**, **blocked**, **failed** or
**passed**. Only mark passed when evidence covers the complete story.
Record missing proof under Gaps. Use synthetic examples only. Do not attach
health records, recordings, keys, credential values or raw network traces.

**Evidence pass, 2026-12-13.** The Evidence column below records what is on
`main` at [af48142][C416], not a frozen candidate. "Code" lists the tickets
whose code or document is on `main`, with the merge that landed it (see
[Evidence on main](#evidence-on-main)). Every named test ran and passed in
[main CI at af48142][CI416]. Exceptions are noted (Android JVM, benchmark and
scorecard tests are not in CI). **partial** means some automated evidence
exists and phone, live or human checks are still open. No story is **passed**:
no phone, live provider or human check has been run. Phone steps refer to the
[connected-journey protocol][P] (#403), whose rows are all Not run.

| Story | Text (short) | Tickets | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1 | Start privately without account, network or AI | [M6-AYU-03a], [M6-AYU-03b], [M6-AYU-03c], [M6-AYU-03d], [M6-AYU-03e] | Code: 03a-03d [W0], 03e [#413]. Tests: `processing-mode`, `processing-cold-load`, `device-only-journey`, e2e `device-only`. Phone run not done. | partial |
| 2 | See device capabilities before enabling features | [M6-AYU-03a], [M6-AYU-03b], [M6-AYU-27d], [M6-AYU-30c] | Code: 03a, 03b [W0]; 27d [#414]. No code: 30c. Phone: [step 02][P], not run. | partial |
| 3 | Allow transcription independently of reasoning and playback | [M6-AYU-27b], [M6-AYU-27c], [M6-AYU-27d], [M6-AYU-37b] | Code: 27b, 27c [W0]; 27d [#414]. No code: 37b. Tests: `consent-grants`, `cloud-speech-ui`. Phone: [step 03][P], not run. | partial |
| 4 | Select understanding separately from the speaking voice | [M6-AYU-27d], [M6-AYU-30c], [M6-AYU-11d] | Code: 27d [#414] only. No code: 11d, 30c, so there is no separate voice choice yet. Phone run not done. | partial |
| 5 | Preview recipient, purpose, payload type and retention | [M6-AYU-27d], [M6-AYU-27e], [M6-AYU-31b], [M6-AYU-37b] | Code: 27d, 27e [#414]. No code: 31b, 37b. Tests: `cloud-speech-ui`, `ocr-external`. Phone: [steps 02-03][P], not run. | partial |
| 6 | Inspect last-turn processing and revoke access | [M6-AYU-27b], [M6-AYU-27d], [M6-AYU-30c] | Code: 27b [W0], 27d [#414]. No code: 30c. Phone: [step 06][P], not run. | partial |
| 7 | Show the active profile and isolate grants by profile | [M6-AYU-12c], [M6-AYU-27b], [M6-AYU-45h] | Code: 12c, 27b [W0]. Tests: `record-visit`, `consent-grants`. Phone: [step 18][P] (45h), not run. | partial |
| 8 | Offer a local alternative without silent rerouting | [M6-AYU-03a], [M6-AYU-03c], [M6-AYU-11d], [M6-AYU-15e], [M6-AYU-30b], [M6-AYU-30c] | Code: 03a, 03c [W0]; 15e [#414]; 30b [#415]. No code: 11d, 30c. Tests: `extract-local`, `routed-intent`. Phone: [steps 07-09][P], not run. | partial |
| 9 | Before recording check profile, language, storage and permissions | [M6-AYU-12b], [M6-AYU-12c] | Code: 12b, 12c [W0]. Tests: `visit-capture`, `record-visit`. The manual 60-minute Chrome capture is not done (#306 comment). | partial |
| 10 | Show recording state and reachable pause, stop and discard | [M6-AYU-12b], [M6-AYU-12c] | Code: 12b, 12c [W0]. Tests: `visit-capture`, `record-visit`. Phone run not done. | partial |
| 11 | Capture the full visit without repeated taps | [M6-AYU-12a], [M6-AYU-12b], [M6-AYU-12c], [M6-AYU-18h] | Code: 12a-12c [W0]. Tests: `visit-audio`, `visit-capture`, `record-visit`. Phone (18h) not run. | partial |
| 12 | Recover interruptions and mark missing intervals | [M6-AYU-13a], [M6-AYU-13b], [M6-AYU-14b], [M6-AYU-18h] | Code: 13a, 14b [#414]; 13b [#415]. Tests: `visit-recovery`, `recover-visit`. Synthetic Chromium reload check only ([#416] body). Phone (18h) not run. | partial |
| 13 | Distinguish and correct speakers without guessing roles | [M6-AYU-14b], [M6-AYU-14c], [M6-AYU-37b] | Code: 14b [#414] (`transcribe-visit`). No code: 14c, 37b, so there is no speaker correction screen yet. | partial |
| 14 | Preserve code-switching and original medicine names | [M6-AYU-02a], [M6-AYU-08a], [M6-AYU-08h], [M6-AYU-14b], [M6-AYU-14c], [M6-AYU-18h] | Code: 02a fixtures [W0]; 14b and 08a desktop research [#414]. No code: 14c. Native-language and phone checks (08h, 18h) not run. | partial |
| 15 | Type, paste and revise a transcript without recording | [M6-AYU-03c], [M6-AYU-14c], [M6-AYU-18a] | Code: 03c [W0] (`device-only-journey`). No code: 14c, 18a. | partial |
| 16 | Trace a value to its quote, time and available audio | [M6-AYU-14c], [M6-AYU-16d], [M6-AYU-31a], [M6-AYU-31b] | Code: 31a [#415] (`test_routed_extract`). No code: 14c, 16d, 31b, so cited audio cannot be replayed yet. | partial |
| 17 | Compare prescription and conversation before verification | [M6-AYU-17a], [M6-AYU-17b] | Code: 17a [W0] (`reconcile`). No code: 17b, the side-by-side review screen. | partial |
| 18 | Flag uncertain names, units, dates, negations and corrections | [M6-AYU-14b], [M6-AYU-15a], [M6-AYU-15f], [M6-AYU-16c], [M6-AYU-17b] | Code: 15a [W0]; 14b, 15f [#414]; 16c [#416]. Tests: `test_extract_en_fixture`, `test_extract`, `visit-verification`. No code: 17b. | partial |
| 19 | Review proposals, investigations, follow-ups, questions and instructions by kind | [M6-AYU-15d], [M6-AYU-16a], [M6-AYU-16c] | Code: 15d, 16a [W0]; 16c [#416]. Tests: `rules-parity`, `review-queue`, `visit-verification`, e2e `visit-verification`. Phone and user testing not done (#320 comment). | partial |
| 20 | Verify every required field against prescription or clinician confirmation | [M6-AYU-03c], [M6-AYU-16c], [M6-AYU-18a] | Code: 03c [W0]; 16c [#416]. Tests: `visit-verification`, e2e `visit-verification`. No code: 18a. | partial |
| 21 | Leave proposals pending and resume later | [M6-AYU-16a], [M6-AYU-16b], [M6-AYU-16c] | Code: 16a, 16b [W0]; 16c [#416]. Tests: `review-queue`, `pending-review`, `visit-verification`. | partial |
| 22 | Delete audio separately while keeping readable evidence | [M6-AYU-12c], [M6-AYU-14c], [M6-AYU-16d] | Code: 12c [W0] (play or delete recordings, `record-visit`). No code: 14c, 16d. | partial |
| 23 | Speak, interrupt, replay, slow or read an answer | [M6-AYU-11e], [M6-AYU-19a], [M6-AYU-19b], [M6-AYU-18h] | Code: 19a, 19b [W0]. No code: 11e, which waits on the offline speech decision ([ADR 0018][ADR18]). Phone (18h) not run. | partial |
| 24 | Switch between speech and chat mid-task | [M6-AYU-19a], [M6-AYU-19b], [M6-AYU-11e] | Code: 19a, 19b [W0] (`ayu-context-flow`). No code: 11e. Browser checks were not run at merge time (#327 comment). | partial |
| 25 | Resolve a short follow-up in conversation context | [M6-AYU-19a], [M6-AYU-19b] | Code: 19a, 19b [W0]. Tests: `ayu-context`, `ayu-context-flow`. | partial |
| 26 | Link dated visit sources and distinguish the active plan | [M6-AYU-20a], [M6-AYU-20b], [M6-AYU-30c] | Code: 20a [W0]; 20b [#414]. Tests: `ayu-task-plan`, `ayu-plan-task`. No code: 30c. | partial |
| 27 | Prepare a factual summary and questions from selected records | [M6-AYU-20a], [M6-AYU-20c] | Code: 20a [W0]; 20c [#414]. Tests: `ayu-task-plan`, `ayu-visit-prep`. | partial |
| 28 | Record a symptom verbatim or a reading with its unit | [M6-AYU-22a], [M6-AYU-22b] | Code: 22a [W0]; 22b [#414]. Tests: `ayu-task-self-report`, `ayu-self-report-task`. Phone: [step 15][P], not run. | partial |
| 29 | Clarify which reminder and when, without changing treatment | [M6-AYU-21a], [M6-AYU-21b] | Code: 21a [W0]; 21b [#414]. Tests: `ayu-task-snooze`, `ayu-snooze-task`. Phone: [steps 11 and 13][P], not run. | partial |
| 30 | Confirm, cancel or reschedule and report actual scheduling | [M6-AYU-21b], [M6-AYU-45a], [M6-AYU-45h] | Code: 21b [#414] (snooze of 15, 30 or 60 minutes); protocol 45a [#414]. Cancel beyond snooze is not shown by any test. Phone: [steps 11-14][P] (45h), not run. | partial |
| 31 | Record a dose report separately from reminder dismissal | [M6-AYU-22a], [M6-AYU-22b] | Code: 22a [W0]; 22b [#414]. Tests: `ayu-task-self-report`, `ayu-self-report-task`. Phone: [step 15][P], not run. | partial |
| 32 | Show only a permitted, timestamped care-circle summary | [M6-AYU-23a], [M6-AYU-23b], [M6-AYU-45h] | Code: 23a [W0]; 23b [#414]. Tests: `ayu-task-circle`, `ayu-circle-task`. Phone: [steps 16-17][P] (45h), not run. | partial |
| 33 | Reject unrelated requests and unsafe advice across languages | [M6-AYU-04a], [M6-AYU-04b], [M6-AYU-30a], [M6-AYU-18h] | Code: 04a, 04b [W0]; 30a [#414]. Tests: `ayu-scope`, `ayu-scope-routing`, `test_routed_intent`. Phone (18h) not run. | partial |
| 34 | Give the fixed 112 prompt immediately for bystander emergencies | [M6-AYU-05a], [M6-AYU-05b], [M6-AYU-05c], [M6-AYU-05d], [M6-AYU-24a] | Code: 05a-05d [W0]; 24a [#414]. Tests: `urgent-subject`, `urgent-bystander`, `phrases`, `telegram-urgent`. Phone: [step 20][P], not run. | partial |
| 35 | Keep the patient's emergency card out of bystander help | [M6-AYU-05a], [M6-AYU-05b], [M6-AYU-05d], [M6-AYU-06b] | Code: 05a, 05b, 05d [W0]; 06b [#414]. Tests: `urgent-subject`, `urgent-bystander`, `sos-bystander-ui`. | partial |
| 36 | Provide offline emergency access without typing, sign-in or mic | [M6-AYU-05b], [M6-AYU-05c], [M6-AYU-18h] | Code: 05b, 05c [W0] (bundled 112 audio, `phrases`). Phone (18h) not run. | partial |
| 37 | Read or hear confirmed facts with optional location | [M6-AYU-06a], [M6-AYU-06b] | Code: 06a [W0]; 06b [#414]. Tests: `sos-bystander-script`, `sos-bystander-ui`. | partial |
| 38 | Confirm SOS recipients and report delivery failures honestly | [M6-AYU-06b], [M6-AYU-45h] | Code: 06b [#414] (`sos-safety`). Simulated recipients only. Phone (45h) not run. | partial |
| 39 | Show only reviewed local-language guidance after the call prompt | [M6-AYU-07a], [M6-AYU-07h] | Code: 07a [#414] gate (`first-aid-gate`); first-aid content stays empty. Clinical and language review (07h) not done. | partial |
| 40 | Distinguish nearby hospitals and emergency departments | [M6-AYU-39a], [M6-AYU-39c], [M6-AYU-39d], [M6-AYU-39e] | Code: 39a, 39c, 39d [W0]; 39e [#414]. Tests: `civic-places`, `civic-places-preview`, `ayu-place-intent`. Phone: [steps 26 and 34][P], not run. | partial |
| 41 | Find a Jan Aushadhi Kendra or pharmacy and call ahead | [M6-AYU-39e], [M6-AYU-41a], [M6-AYU-41h] | Code: 39e, 41a [#414] (`civic-pharmacy`). Pilot listing (41h) not verified. Phone: [steps 27-28][P], not run. | partial |
| 42 | Find a blood centre and hand off to official availability | [M6-AYU-39e], [M6-AYU-42a] | Code: 39e, 42a [#414] (`civic-blood-centre`). Phone: [step 29][P], not run. | partial |
| 43 | Find a diagnostic centre and check listed lab scope | [M6-AYU-39e], [M6-AYU-42b], [M6-AYU-42h] | Code: 39e, 42b [#414] (`civic-lab`). Pilot lab (42h) not verified. Phone: [step 30][P], not run. | partial |
| 44 | Find a toilet and distinguish dated reports from unknown conditions | [M6-AYU-39e], [M6-AYU-43a], [M6-AYU-43b], [M6-AYU-43h] | Code: 39e, 43a [#414]; 43b [#415]. Tests: `civic-access`, `civic-toilet`; synthetic 360 px image in the [#415] body. Freshness policy (43h) not approved. Phone: [step 31][P], not run. | partial |
| 45 | Distinguish entrance, parking and toilet accessibility evidence | [M6-AYU-43a], [M6-AYU-43b], [M6-AYU-43c] | Code: 43a [#414]; 43b [#415]. The 43c [research note][OSM] recommends link-out only, with Kerala coverage not measured. Phone: [step 32][P], not run. | partial |
| 46 | Search by locality or district without GPS | [M6-AYU-39d], [M6-AYU-39e], [M6-AYU-40b], [M6-AYU-40h] | Code: 39d [W0]; 39e, 40b [#414]. Tests: `ayu-place-intent`, `civic-live`. Live Places key (40h) not approved. Phone: [steps 33-35][P], not run. | partial |
| 47 | Preview destination and open Google Maps directions | [M6-AYU-39b], [M6-AYU-39d], [M6-AYU-40b], [M6-AYU-40h] | Code: 39b, 39d [W0]; 40b [#414]. Tests: `civic-maps`, `civic-places-preview`. Phone: [step 36][P], not run. | partial |
| 48 | Answer linked Telegram text and voice within scope | [M6-AYU-24a], [M6-AYU-24b], [M6-AYU-38a], [M6-AYU-38b], [M6-AYU-45h] | Code: 24a, 38a [#414]; 24b [#415]; 38b [#416]. Tests: `telegram-urgent`, `guides-client`, `telegram-voice`. Mocked Telegram only; ml/hi `/voice` wording needs native review. Phone: [steps 19-23][P], not run. | partial |
| 49 | Hand off protected actions for confirmation inside Sva | [M6-AYU-24b], [M6-AYU-45a], [M6-AYU-45h] | Code: 24b [#415] (`quickhelp`); protocol 45a [#414]. Phone: [steps 19 and 22-23][P], not run. | partial |
| 50 | Open Talk, Record consultation or SOS privately from home | [M6-AYU-25a], [M6-AYU-25b], [M6-AYU-25h], [M6-AYU-26h] | Code: 25a [#414]; 25b Android widget [#415]. Tests: `quick-actions`, `quick-action-handler`; Android JVM tests not run in main CI. Phone (25h, 26h; [steps 24-25][P]) not run. | partial |
| 51 | Register named or compatible provider, model and credential | [M6-AYU-28a], [M6-AYU-28b], [M6-AYU-28d], [M6-AYU-28e], [M6-AYU-28f], [M6-AYU-28j] | Code: 28a, 28b, 28d, 28e, 28f [W0]; 28j [#414]. Tests: `provider-destination`, `provider-secrets`, `admin-providers` (server and web). No live provider. | partial |
| 52 | Probe with synthetic input, disable or rotate without health data | [M6-AYU-28f], [M6-AYU-28g], [M6-AYU-28i], [M6-AYU-28j] | Code: 28f, 28g, 28i [W0]; 28j [#414]. Tests: `internal-catalogue`, `test_probe`, `test_routed_compatible`. No live probe. Phone: [step 04][P], not run. | partial |
| 53 | Identify and approve the actual processor behind a router | [M6-AYU-27d], [M6-AYU-28d], [M6-AYU-30a], [M6-AYU-30c], [M6-AYU-32], [M6-AYU-32h] | Code: 28d [W0]; 27d, 30a, 32 [#414]. No code: 30c. Live OpenRouter probe (32h) not done. Phone: [step 05][P], not run. | partial |
| 54 | Record, transcribe, ask and hear offline on every supported phone | [M6-AYU-08a], [M6-AYU-09h], [M6-AYU-10h], [M6-AYU-11h], [M6-AYU-11e], [M6-AYU-14c], [M6-AYU-18h] | Offline speech is a provisional no-go ([ADR 0018][ADR18], #289). Only the 08a desktop research [#414] exists. No code: 11e, 14c. Phone runs (09h, 10h, 11h, 18h) not done. | blocked |
| 55 | Compare provider, language and device outcomes | [M6-AYU-02a], [M6-AYU-02h], [M6-AYU-29a], [M6-AYU-29h], [M6-AYU-44a], [M6-AYU-44h] | Code: 02a [W0]; 29a, 44a [#414] (harness and scorecard generator, not run in CI). Freeze (02h), live comparison (29h) and published scorecard (44h) not done. | partial |

## Gaps

- No story lacks a related ticket. A related ticket may cover only part of
  the requirement. In particular, verify separate voice selection (4),
  all proposal categories (19), slower playback (23), cancellation beyond
  snooze (30), Telegram voice input as well as output (48) and in-app
  confirmation after handoff (49). If the named work does not cover a
  control, record a follow-up ticket and leave the story incomplete.
- Some ticket contexts use earlier numbering. This matrix follows the
  **current wording** in #270. Capture, recovery, transcript and review
  (#304, #306, #308, #311, #318, #320, #322, #323, #380) belong under
  9-22. Telegram (#338, #339, #382, #383) is 48-49, not Maps directions
  (47) or admin probes (52). Admin controls (#358) belong under 51-52.
  The [cold-load fix][M6-AYU-03e] and [bystander correction][M6-AYU-05d]
  supplement the original roadmap snapshot.
- Blank evidence, unrun checks, historical measurements and fixture-only
  demonstrations do not prove a mandatory path. Attach a dated issue or
  report for each remaining gap, with an owner and next check.
- **No code on `main` (checked 2026-12-13):** 11d, 11e, 14c, 16d, 17b, 18a,
  30c, 31b and 37b. These leave stories 4, 13, 16, 17 and 54 without their
  main user-facing control, and stories 2, 3, 5, 6, 8, 15, 20, 22-24, 26
  and 53 incomplete.
- **Human and phone checks not run:** 02h, 07h, 08h, 09h, 10h, 11h, 18h,
  25h, 26h, 29h, 32h, 40h, 41h, 42h, 43h, 44h and 45h. Every row of the
  [connected-journey protocol][P] is Not run, and no
  `docs/m6-device-validation-results-<date>.md` exists.
- **Not in CI:** Android JVM tests (`QuickActionUrisTest`), benchmark
  fixture tests and scorecard tests ran only locally, per their PR or issue
  notes.

## Evidence on main

Traced on 2026-12-13 from each ticket's owned files, the `CHANGELOG.md` line
that names it and its issue comments. A merge is listed when it added the
ticket's new files or changelog line to `main`. This is a code audit, not
acceptance: it does not confirm each ticket's acceptance criteria.

| Merge | What landed | Commit | CI on main | Checks on the PR head | Runtime images |
| --- | --- | --- | --- | --- | --- |
| [W0] | Direct push, "land M6 Ayu integration wave", with no PR | [1b9b81f][W0] | [failed](https://github.com/moneytosms/Sva/actions/runs/49043127948) (e2e job) | none | none |
| [#413] | CI repair and cold-load fix | [0c2ccb6][C413] | [passed](https://github.com/moneytosms/Sva/actions/runs/49050012669), first green run with the W0 code | [ci](https://github.com/moneytosms/Sva/actions/runs/49047508446), [Android](https://github.com/moneytosms/Sva/actions/runs/49047508520), [Site](https://github.com/moneytosms/Sva/actions/runs/49047508447) | [passed](https://github.com/moneytosms/Sva/actions/runs/49050418100) |
| [#414] | Wave 1 | [dcece5f][C414] | [passed](https://github.com/moneytosms/Sva/actions/runs/49056331816) | [ci](https://github.com/moneytosms/Sva/actions/runs/49055611640), [Android](https://github.com/moneytosms/Sva/actions/runs/49055611635), [Site](https://github.com/moneytosms/Sva/actions/runs/49055611634) | [passed](https://github.com/moneytosms/Sva/actions/runs/49056773460) |
| [#415] | Wave 2 | [e2ea043][C415] | [passed](https://github.com/moneytosms/Sva/actions/runs/49057874092) | [ci](https://github.com/moneytosms/Sva/actions/runs/49057280157), [Android](https://github.com/moneytosms/Sva/actions/runs/49057280156), [Site](https://github.com/moneytosms/Sva/actions/runs/49057280161) | [passed](https://github.com/moneytosms/Sva/actions/runs/49058320477) |
| [#416] | Wave 3 | [af48142][C416] | [passed on attempt 2][CI416]; attempt 1 failed in `e2e (circle-real-profile)` (see #417) | [ci](https://github.com/moneytosms/Sva/actions/runs/49061578324), [Android](https://github.com/moneytosms/Sva/actions/runs/49061578327), [Site](https://github.com/moneytosms/Sva/actions/runs/49061578344) | [passed](https://github.com/moneytosms/Sva/actions/runs/49062977306) |

The CI run on `main` covers contracts, db, server, backend, web (lint,
typecheck, Vitest, build), the privacy gate, Compose with smoke and edge
checks, and three Playwright suites. Android only builds a debug APK on PRs;
no signed release job has run (the manual runs on `main` on 2026-12-10
skipped `release`).

| Ticket | Issue | Code on main | Tests or document | Note |
| --- | --- | --- | --- | --- |
| [M6-AYU-02a] | closed | [W0] | `docs/research/m6-benchmark.md`, `test_m6_benchmark.py` | Benchmark fixture tests are not in CI. |
| [M6-AYU-02h] | open | human check |  | Protocol is still a draft; freeze not done. |
| [M6-AYU-03a] | closed | [W0] | `processing-mode.test.ts`, `platform-api.test.ts` |  |
| [M6-AYU-03b] | closed | [W0] | `processing-settings.test.ts` |  |
| [M6-AYU-03c] | closed | [W0] | `device-only-journey.test.ts`, e2e `device-only.spec.ts` | The e2e spec runs in the CI browser job. |
| [M6-AYU-03d] | closed | [W0] | `processing-mode.test.ts` |  |
| [M6-AYU-03e] | closed | [#413] | `processing-cold-load.test.ts` |  |
| [M6-AYU-04a] | closed | [W0] | `ayu-scope.test.ts` |  |
| [M6-AYU-04b] | closed | [W0] | `ayu-scope-routing.test.ts` |  |
| [M6-AYU-05a] | closed | [W0] | `urgent-subject.test.ts` |  |
| [M6-AYU-05b] | closed | [W0] | `urgent-bystander.test.ts` |  |
| [M6-AYU-05c] | closed | [W0] | `phrases.test.ts` | Bundled 112 audio in en, ml, hi. |
| [M6-AYU-05d] | closed | [W0] | `urgent-subject.test.ts` |  |
| [M6-AYU-06a] | closed | [W0] | `sos-bystander-script.test.ts` |  |
| [M6-AYU-06b] | closed | [#414] | `sos-bystander-ui.test.ts`, `sos-safety.test.ts` |  |
| [M6-AYU-07a] | closed | [#414] | `first-aid-gate.test.ts` | Gate only; first-aid content stays empty. |
| [M6-AYU-07h] | open | human check |  | Clinical, licence and language review not done. |
| [M6-AYU-08a] | open | [#414] | `docs/research/offline-speech-runtime.md` | Open, `needs-info`. Doc now lists download bytes. Desktop only. |
| [M6-AYU-08h] | open | human check |  | Not run. |
| [M6-AYU-09h] | open | human check |  | Not run; offline speech is a provisional no-go (#289, ADR 0018). |
| [M6-AYU-10h] | open | human check |  | Not run; same no-go. |
| [M6-AYU-11d] | open | none |  | No code. Held behind ADR 0018. |
| [M6-AYU-11e] | open | none |  | No code. Held behind ADR 0018. |
| [M6-AYU-11h] | open | human check |  | Not run; same no-go. |
| [M6-AYU-12a] | closed | [W0] | `visit-audio.test.ts` |  |
| [M6-AYU-12b] | closed | [W0] | `visit-capture.test.ts` |  |
| [M6-AYU-12c] | closed | [W0] | `record-visit.test.tsx` | Manual 60-minute Chrome capture still needs a person (issue comment). |
| [M6-AYU-13a] | closed | [#414] | `visit-recovery.test.ts` |  |
| [M6-AYU-13b] | open | [#415] | `recover-visit.test.tsx` | Open, but code is on main. Synthetic Chromium reload check is described in #416; no phone test. |
| [M6-AYU-14b] | closed | [#414] | `transcribe-visit.test.ts` |  |
| [M6-AYU-14c] | open | none |  | No code. |
| [M6-AYU-15a] | closed | [W0] | `test_extract_en_fixture.py`, `test_extract_indic.py`, `test_extract_followup.py` |  |
| [M6-AYU-15d] | closed | [W0] | `rules-parity.test.ts` |  |
| [M6-AYU-15e] | closed | [#414] | `extract-local.test.ts` |  |
| [M6-AYU-15f] | closed | [#414] | `test_extract.py` |  |
| [M6-AYU-16a] | closed | [W0] | `review-queue.test.ts` |  |
| [M6-AYU-16b] | closed | [W0] | `pending-review.test.ts` |  |
| [M6-AYU-16c] | closed | [#416] | `visit-verification.test.tsx`, e2e `visit-verification.spec.ts` | #320 comment: real-user and screen-reader testing on a phone is separate. |
| [M6-AYU-16d] | open | none |  | No code. |
| [M6-AYU-17a] | closed | [W0] | `reconcile.test.ts` |  |
| [M6-AYU-17b] | open | none |  | No code; another task is building it. |
| [M6-AYU-18a] | open | none |  | No code; another task is building it. |
| [M6-AYU-18h] | open | human check |  | Not run. |
| [M6-AYU-19a] | closed | [W0] | `ayu-context.test.ts` |  |
| [M6-AYU-19b] | closed | [W0] | `ayu-context-flow.test.ts` |  |
| [M6-AYU-20a] | closed | [W0] | `ayu-task-plan.test.ts` |  |
| [M6-AYU-20b] | closed | [#414] | `ayu-plan-task.test.ts` |  |
| [M6-AYU-20c] | closed | [#414] | `ayu-visit-prep.test.ts` |  |
| [M6-AYU-21a] | closed | [W0] | `ayu-task-snooze.test.ts` |  |
| [M6-AYU-21b] | closed | [#414] | `ayu-snooze-task.test.ts` |  |
| [M6-AYU-22a] | closed | [W0] | `ayu-task-self-report.test.ts` |  |
| [M6-AYU-22b] | closed | [#414] | `ayu-self-report-task.test.ts` |  |
| [M6-AYU-23a] | closed | [W0] | `ayu-task-circle.test.ts` |  |
| [M6-AYU-23b] | closed | [#414] | `ayu-circle-task.test.ts` |  |
| [M6-AYU-24a] | closed | [#414] | `telegram-urgent.test.ts`, `telegram-dedupe.test.ts` |  |
| [M6-AYU-24b] | closed | [#415] | `guides-client.test.ts`, `quickhelp.test.ts` |  |
| [M6-AYU-25a] | open | [#414] | `quick-actions.test.ts`, `quick-action-handler.test.tsx` | Open, but code is on main; its earlier integration blocker is not recorded as resolved. |
| [M6-AYU-25b] | closed | [#415] | `QuickActionsWidget.java`, `QuickActionUrisTest.java` | Android JVM tests are not run in main CI (PR #417 adds them). |
| [M6-AYU-25h] | open | human check |  | Not run. |
| [M6-AYU-26h] | open | human check |  | Not run. |
| [M6-AYU-27b] | closed | [W0] | `consent-grants.test.ts` |  |
| [M6-AYU-27c] | closed | [W0] | `cloudSpeech.test.ts`, `cloud-speech-ui.test.ts` |  |
| [M6-AYU-27d] | open | [#414] | `ProcessingConsentSection.tsx`, `cloud-speech-ui.test.ts` | Open, but code is on main; #347 comment confirms with 18 passing tests. |
| [M6-AYU-27e] | closed | [#414] | `ocr-external.test.ts` |  |
| [M6-AYU-28a] | closed | [W0] | migration `0003_provider_routes.sql`, `schema.test.ts` |  |
| [M6-AYU-28b] | closed | [W0] | contract fixtures `contracts/ts/tests/fixtures/server/*Provider*` |  |
| [M6-AYU-28d] | closed | [W0] | `provider-destination.test.ts` |  |
| [M6-AYU-28e] | closed | [W0] | `provider-secrets.test.ts` |  |
| [M6-AYU-28f] | closed | [W0] | `admin-providers.test.ts` (server) |  |
| [M6-AYU-28g] | closed | [W0] | `internal-catalogue.test.ts` |  |
| [M6-AYU-28i] | closed | [W0] | `test_routed_compatible.py`, `test_probe.py` |  |
| [M6-AYU-28j] | closed | [#414] | `admin-providers.test.tsx` (web) |  |
| [M6-AYU-29a] | closed | [#414] | `docs/research/litellm-routing.md`, `scripts/routing-compare/` | Harness is not run in CI. |
| [M6-AYU-29h] | open | human check |  | Not run. |
| [M6-AYU-30a] | open | [#414] | `test_routed_intent.py` | Open, `needs-info`, but code is on main. Urgent and refusal replies return local metadata before any route lookup, which looks like it answers the contract question in the issue. |
| [M6-AYU-30b] | closed | [#415] | `routed-intent.test.ts` |  |
| [M6-AYU-30c] | open | none |  | No code. |
| [M6-AYU-31a] | closed | [#415] | `test_routed_extract.py` |  |
| [M6-AYU-31b] | open | none |  | No code. |
| [M6-AYU-32] | closed | [#414] | `test_routed_openrouter.py` |  |
| [M6-AYU-32h] | open | human check |  | Not run. |
| [M6-AYU-37b] | open | none |  | No code. |
| [M6-AYU-38a] | closed | [#414] | migration `0004_telegram_spoken_replies.sql` |  |
| [M6-AYU-38b] | open | [#416] | `telegram-voice.test.ts` | Open, but code is on main. Mocked Telegram only; ml/hi wording needs native review. |
| [M6-AYU-39a] | closed | [W0] | `civic-places.test.ts`, `civic-categories.test.ts` |  |
| [M6-AYU-39b] | closed | [W0] | `civic-maps.test.ts` |  |
| [M6-AYU-39c] | closed | [W0] | `civic-places-ui.test.tsx` |  |
| [M6-AYU-39d] | closed | [W0] | `civic-places-preview.test.tsx` |  |
| [M6-AYU-39e] | open | [#414] | `ayu-place-intent.test.ts` | Open, but code is on main. |
| [M6-AYU-40b] | open | [#414] | `civic-live.test.ts`, `civic-live.test.tsx` | Open, but code is on main. |
| [M6-AYU-40h] | open | human check |  | Not run. |
| [M6-AYU-41a] | closed | [#414] | `civic-pharmacy.test.tsx` |  |
| [M6-AYU-41h] | open | human check |  | Not done. |
| [M6-AYU-42a] | closed | [#414] | `civic-blood-centre.test.tsx` |  |
| [M6-AYU-42b] | closed | [#414] | `civic-lab.test.tsx` |  |
| [M6-AYU-42h] | open | human check |  | Not done. |
| [M6-AYU-43a] | closed | [#414] | `civic-access.test.ts` |  |
| [M6-AYU-43b] | closed | [#415] | `civic-toilet.test.tsx` |  |
| [M6-AYU-43c] | open | [#414] | `docs/research/osm-accessibility.md` | Open, but the note is on main. Recommends link-out only; Kerala coverage not measured. |
| [M6-AYU-43h] | open | human check |  | Not done. |
| [M6-AYU-44a] | closed | [#414] | `scripts/scorecard/tests/test_scorecard.py` | Scorecard tests are not in CI. |
| [M6-AYU-44h] | open | human check |  | Not run. |
| [M6-AYU-45a] | open | [#414] | `docs/m6-device-validation.md` | Open, but the protocol is on main. All rows are Not run. |
| [M6-AYU-45h] | open | human check |  | Not run. |

### Issue state differs from main

- Open, but code or a document is on `main`: 08a (#288), 13b (#308), 25a
  (#340), 27d (#347), 30a (#362), 38b (#383), 39e (#388), 40b (#390), 43c
  (#399), 45a (#403) and this ticket, 46a (#405). An acceptance audit can
  close the ones that pass; a rebuild is not needed.
- 25a (#340): the test conflict in its issue comment is resolved; the
  emergency-card test now expects four shortcuts.
- 30a (#362): urgent and refusal replies return local metadata
  (`processingPlace: sva_server`, no processors) before any route lookup,
  which looks like it answers the contract question in its `needs-info`
  comment. The lead should confirm.
- #186 (Android signing) is open and assigned to moneytosms. The signing
  workflow exists in `.github/workflows/android.yml`; no signed build exists.

## Release checklist

Run on one immutable candidate. Record its SHA, artifact digest, date and
test environment alongside the results. Repeat affected checks after changes.
Paths in code spans below are expected outputs, not claims that they exist.

### Delivery and ownership (#270)

1. [ ] **Freeze scope before evaluation.** Reconcile [SPEC](../SPEC.md),
   [roadmap](../ROADMAP.md) and [ADRs](adr/) 0003/0017, 0004, 0007-0010,
   0014 and 0016. Verify the 0009 amendment precedes any speech default
   change. Models cannot call tools. Link a signed-off device, threshold,
   independently reviewed fixture and scorecard freeze ([protocol](research/m6-benchmark.md),
   [M6-AYU-02h]), consent matrix by profile/feature/recipient and named
   clinical and language owners. The draft alone does not count.
   *Evidence so far:* draft protocol 02a [W0]; [ADR 0018][ADR18] records a
   provisional offline speech no-go. Freeze (02h) not done. Open.
2. [ ] **Prove the offline journey before expanding UI.** Run
   `docs/qa/m6-offline-journey.md` and attach
   `docs/qa/m6-offline-journey-results.md` ([M6-AYU-18h]). On the lowest
   supported Android and iPhone and installed web apps after pack setup,
   test English, Hindi and Malayalam with zero outbound attempts. Repeat
   with server unreachable, keys absent and all models off. Measure bundle,
   download and install size, pack repair, native speech, interrupted
   recovery and bilingual/trilingual 5, 20 and 60 minute visits. Require
   question, spoken answer, recording, transcription, review, verification,
   reminder and restart; use typed/manual equivalents when models are off.
   *Evidence so far:* neither `docs/qa/m6-offline-journey.md` nor its
   results exist; 18a (#324) has no code on `main`. Open.
3. [ ] **Verify review and emergencies.** Attach [M6-AYU-18a] and
   [M6-AYU-18h] results for deterministic offline extraction, corrected
   and negated text, prescription conflicts, exact replay or retained quote,
   explicit field checks and pending items. Verify fixed 112 first, manual
   access, bystander isolation and confirmed recipients. Require documented
   clinical, licence and native-language review ([M6-AYU-07h]) before any
   additional guidance. Test with simulated recipients only.
   *Evidence so far:* code and tests for 05a-05d, 06a, 06b, 07a, 16a-16c and
   17a (see [Evidence on main](#evidence-on-main)). 17b and 18a have no code;
   07h review not done. Open.
4. [ ] **Verify voice, chat, administration and routing.** Attach
   [M6-AYU-45h] consent, admin, health-only and faulty-provider results.
   Test each named connector, synthetic probes, write-only keys, interrupted
   grants, revocation, active-profile changes, receipt accuracy, timeouts
   and malformed replies. Check both displayed and spoken refusals.
   Prove the no-model path and no silent recipient changes. Require
   provider terms, budget and recipient approvals before any live calls.
   *Evidence so far:* mocked and synthetic tests for 27b-27e, 28a-28j, 30a,
   30b, 31a, 32, 38a and 38b. 30c, 31b and 37b have no code; no live provider
   probe has run; 45h not run. Open.
5. [ ] **Verify scoped actions and access.** Follow
   `docs/m6-device-validation.md` ([M6-AYU-45a]); attach
   `docs/m6-device-validation-results-<date>.md` ([M6-AYU-45h]) extending
   #224-#228. Check reminder ambiguity, denied scheduling, dose reports,
   stale or revoked care-circle summaries, Telegram group/replay rejection,
   protected handoffs and locked/cold native quick access. Verify rights,
   freshness, denial and offline behaviour separately for live search and
   directions, government hospitals, pharmacies, blood centres, diagnostics,
   public toilets and wheelchair access. A link cannot prove live Places.
   *Evidence so far:* the protocol is on `main` ([#414]); every row is Not
   run and no results file exists. Wheelchair data stays link-out only per
   the [43c note][OSM]. Open.
6. [ ] **Publish evidence and decide.** Attach the reviewed
   `docs/research/m6-scorecard.md` ([M6-AYU-44h]), real-device reports,
   safety and privacy checks, open limitations and disabled routes. Compare
   like capabilities by route, model revision, feature, language and device;
   keep unsupported, prohibited, untested and failed distinct. Apply
   [ADR 0008](adr/0008-ml-tiering-on-device-first.md); #189 stays no-go
   without passing target-device evidence and runtime approval. The lead
   records the decision below and shares it with #270 and #101. A workflow
   is not a signed build: the owner separately verifies [Android signing](android-release.md)
   (#186) and [signed iPhone builds](ios.md). No deployment or release is
   authorised by this sheet.
   *Evidence so far:* scorecard generator 44a [#414]; 44h not run; #406 has
   no decision. #186 is assigned and its signing workflow exists, but no
   signed build has run. Open.

### Candidate checks

Use a clean, disposable checkout with dependencies prepared per
[package gates](../AGENTS.md#6-commands). Run from the repository root.
Keep production secrets and real recipients out of these checks.

- [ ] **Production image and end-to-end:** reproduce the keyless
  [CI compose and e2e jobs](../.github/workflows/ci.yml) with no `.env`.
  Run `docker compose up --build -d --wait --wait-timeout 300`,
  `bash scripts/smoke.sh`, `bash deploy/scripts/check-edge.sh` and
  `npm --prefix apps/web run test:e2e` with Playwright Chromium installed.
  Record image IDs and the exact CI run. No skipped or failed mandatory job.
  *Latest on `main`, not a candidate:* [ci at af48142][CI416] passed on
  attempt 2 with all ten jobs; [runtime images](https://github.com/moneytosms/Sva/actions/runs/49062977306) passed.
- [ ] **Safety and privacy:** run the commands below in order, building
  before the built-client scan. Inspect device-only requests on cold load
  and restart, cross-profile writes, no-store responses, caches and logs
  using the [gate procedure](release-gate.md#privacy). Require zero
  outbound attempts while device-only, including no queued retry.
- [ ] **Accessibility:** run the browser tests below, then repeat the
  [manual checks](release-gate.md#accessibility) on new surfaces:
  captions, focus, keyboard, assistive technology, Indic text, 320/360 px
  layouts and 200% zoom in all three languages. Record device results.
- [ ] **Performance:** repeat [build size and runtime measurements](validation.md)
  and the [frozen benchmark](research/m6-benchmark.md) on the candidate.
  Report cold/warm latency, worst cases, memory, heat, battery and storage
  by device and language against predeclared thresholds. Do not substitute
  desktop timings for phones.
- [ ] **Showcase validation:** run the [isolated rehearsal](demo.md)
  with disposable synthetic data. Check each step and fallback, record the
  rehearsal log, and verify the ordinary production build excludes the kit.

```sh
set -e
bash scripts/privacy-gate.sh
(
  cd apps/web &&
  npx tsc --noEmit -p . &&
  npm run -s lint &&
  npm run -s build &&
  npx vitest run &&
  npx vitest run tests/release-gate.test.ts tests/privacy-gate.test.ts tests/a11y-gate.test.ts
)
(
  cd backend &&
  .venv/bin/python -m pytest -q &&
  .venv/bin/python -m pytest -q tests/test_privacy_logs.py
)
```

**Stop conditions:** no go for any missing or failed mandatory journey on
any supported device. Never exclude a device silently or substitute cloud.
Block unverified activation, unsafe advice, missing fixed urgent response,
out-of-scope action, invented accepted evidence, unauthorised transfer,
wrong-profile disclosure or concealed recording loss. Disable failed optional
routes, link their tickets and recheck isolation before reconsidering.

## Decision

- Candidate commit:
- Date:
- Decision (go/no-go):
- Mandatory failures:
- Disabled optional routes:
- Outstanding limitations:
- Owner:

[M6-AYU-02a]: https://github.com/moneytosms/Sva/issues/272
[M6-AYU-02h]: https://github.com/moneytosms/Sva/issues/273
[M6-AYU-03a]: https://github.com/moneytosms/Sva/issues/274
[M6-AYU-03b]: https://github.com/moneytosms/Sva/issues/275
[M6-AYU-03c]: https://github.com/moneytosms/Sva/issues/276
[M6-AYU-03d]: https://github.com/moneytosms/Sva/issues/277
[M6-AYU-03e]: https://github.com/moneytosms/Sva/issues/412
[M6-AYU-04a]: https://github.com/moneytosms/Sva/issues/278
[M6-AYU-04b]: https://github.com/moneytosms/Sva/issues/279
[M6-AYU-05a]: https://github.com/moneytosms/Sva/issues/281
[M6-AYU-05b]: https://github.com/moneytosms/Sva/issues/282
[M6-AYU-05c]: https://github.com/moneytosms/Sva/issues/283
[M6-AYU-05d]: https://github.com/moneytosms/Sva/issues/411
[M6-AYU-06a]: https://github.com/moneytosms/Sva/issues/284
[M6-AYU-06b]: https://github.com/moneytosms/Sva/issues/285
[M6-AYU-07a]: https://github.com/moneytosms/Sva/issues/286
[M6-AYU-07h]: https://github.com/moneytosms/Sva/issues/287
[M6-AYU-08a]: https://github.com/moneytosms/Sva/issues/288
[M6-AYU-08h]: https://github.com/moneytosms/Sva/issues/291
[M6-AYU-09h]: https://github.com/moneytosms/Sva/issues/295
[M6-AYU-10h]: https://github.com/moneytosms/Sva/issues/297
[M6-AYU-11d]: https://github.com/moneytosms/Sva/issues/301
[M6-AYU-11e]: https://github.com/moneytosms/Sva/issues/302
[M6-AYU-11h]: https://github.com/moneytosms/Sva/issues/303
[M6-AYU-12a]: https://github.com/moneytosms/Sva/issues/304
[M6-AYU-12b]: https://github.com/moneytosms/Sva/issues/305
[M6-AYU-12c]: https://github.com/moneytosms/Sva/issues/306
[M6-AYU-13a]: https://github.com/moneytosms/Sva/issues/307
[M6-AYU-13b]: https://github.com/moneytosms/Sva/issues/308
[M6-AYU-14b]: https://github.com/moneytosms/Sva/issues/310
[M6-AYU-14c]: https://github.com/moneytosms/Sva/issues/311
[M6-AYU-15a]: https://github.com/moneytosms/Sva/issues/312
[M6-AYU-15d]: https://github.com/moneytosms/Sva/issues/315
[M6-AYU-15e]: https://github.com/moneytosms/Sva/issues/316
[M6-AYU-15f]: https://github.com/moneytosms/Sva/issues/317
[M6-AYU-16a]: https://github.com/moneytosms/Sva/issues/318
[M6-AYU-16b]: https://github.com/moneytosms/Sva/issues/319
[M6-AYU-16c]: https://github.com/moneytosms/Sva/issues/320
[M6-AYU-16d]: https://github.com/moneytosms/Sva/issues/321
[M6-AYU-17a]: https://github.com/moneytosms/Sva/issues/322
[M6-AYU-17b]: https://github.com/moneytosms/Sva/issues/323
[M6-AYU-18a]: https://github.com/moneytosms/Sva/issues/324
[M6-AYU-18h]: https://github.com/moneytosms/Sva/issues/325
[M6-AYU-19a]: https://github.com/moneytosms/Sva/issues/326
[M6-AYU-19b]: https://github.com/moneytosms/Sva/issues/327
[M6-AYU-20a]: https://github.com/moneytosms/Sva/issues/329
[M6-AYU-20b]: https://github.com/moneytosms/Sva/issues/330
[M6-AYU-20c]: https://github.com/moneytosms/Sva/issues/331
[M6-AYU-21a]: https://github.com/moneytosms/Sva/issues/332
[M6-AYU-21b]: https://github.com/moneytosms/Sva/issues/333
[M6-AYU-22a]: https://github.com/moneytosms/Sva/issues/334
[M6-AYU-22b]: https://github.com/moneytosms/Sva/issues/335
[M6-AYU-23a]: https://github.com/moneytosms/Sva/issues/336
[M6-AYU-23b]: https://github.com/moneytosms/Sva/issues/337
[M6-AYU-24a]: https://github.com/moneytosms/Sva/issues/338
[M6-AYU-24b]: https://github.com/moneytosms/Sva/issues/339
[M6-AYU-25a]: https://github.com/moneytosms/Sva/issues/340
[M6-AYU-25b]: https://github.com/moneytosms/Sva/issues/341
[M6-AYU-25h]: https://github.com/moneytosms/Sva/issues/342
[M6-AYU-26h]: https://github.com/moneytosms/Sva/issues/343
[M6-AYU-27b]: https://github.com/moneytosms/Sva/issues/345
[M6-AYU-27c]: https://github.com/moneytosms/Sva/issues/346
[M6-AYU-27d]: https://github.com/moneytosms/Sva/issues/347
[M6-AYU-27e]: https://github.com/moneytosms/Sva/issues/348
[M6-AYU-28a]: https://github.com/moneytosms/Sva/issues/349
[M6-AYU-28b]: https://github.com/moneytosms/Sva/issues/350
[M6-AYU-28d]: https://github.com/moneytosms/Sva/issues/352
[M6-AYU-28e]: https://github.com/moneytosms/Sva/issues/353
[M6-AYU-28f]: https://github.com/moneytosms/Sva/issues/354
[M6-AYU-28g]: https://github.com/moneytosms/Sva/issues/355
[M6-AYU-28i]: https://github.com/moneytosms/Sva/issues/357
[M6-AYU-28j]: https://github.com/moneytosms/Sva/issues/358
[M6-AYU-29a]: https://github.com/moneytosms/Sva/issues/360
[M6-AYU-29h]: https://github.com/moneytosms/Sva/issues/361
[M6-AYU-30a]: https://github.com/moneytosms/Sva/issues/362
[M6-AYU-30b]: https://github.com/moneytosms/Sva/issues/363
[M6-AYU-30c]: https://github.com/moneytosms/Sva/issues/364
[M6-AYU-31a]: https://github.com/moneytosms/Sva/issues/365
[M6-AYU-31b]: https://github.com/moneytosms/Sva/issues/366
[M6-AYU-32]: https://github.com/moneytosms/Sva/issues/367
[M6-AYU-32h]: https://github.com/moneytosms/Sva/issues/368
[M6-AYU-37b]: https://github.com/moneytosms/Sva/issues/380
[M6-AYU-38a]: https://github.com/moneytosms/Sva/issues/382
[M6-AYU-38b]: https://github.com/moneytosms/Sva/issues/383
[M6-AYU-39a]: https://github.com/moneytosms/Sva/issues/384
[M6-AYU-39b]: https://github.com/moneytosms/Sva/issues/385
[M6-AYU-39c]: https://github.com/moneytosms/Sva/issues/386
[M6-AYU-39d]: https://github.com/moneytosms/Sva/issues/387
[M6-AYU-39e]: https://github.com/moneytosms/Sva/issues/388
[M6-AYU-40b]: https://github.com/moneytosms/Sva/issues/390
[M6-AYU-40h]: https://github.com/moneytosms/Sva/issues/391
[M6-AYU-41a]: https://github.com/moneytosms/Sva/issues/392
[M6-AYU-41h]: https://github.com/moneytosms/Sva/issues/393
[M6-AYU-42a]: https://github.com/moneytosms/Sva/issues/394
[M6-AYU-42b]: https://github.com/moneytosms/Sva/issues/395
[M6-AYU-42h]: https://github.com/moneytosms/Sva/issues/396
[M6-AYU-43a]: https://github.com/moneytosms/Sva/issues/397
[M6-AYU-43b]: https://github.com/moneytosms/Sva/issues/398
[M6-AYU-43c]: https://github.com/moneytosms/Sva/issues/399
[M6-AYU-43h]: https://github.com/moneytosms/Sva/issues/400
[M6-AYU-44a]: https://github.com/moneytosms/Sva/issues/401
[M6-AYU-44h]: https://github.com/moneytosms/Sva/issues/402
[M6-AYU-45a]: https://github.com/moneytosms/Sva/issues/403
[M6-AYU-45h]: https://github.com/moneytosms/Sva/issues/404
[W0]: https://github.com/moneytosms/Sva/commit/1b9b81f4e301f958465d284cfe442e53f66a6572
[C413]: https://github.com/moneytosms/Sva/commit/0c2ccb626ebf0dc5be1a52a6206224f052a9a04d
[C414]: https://github.com/moneytosms/Sva/commit/dcece5fa8e5d46de2b7215378ab11c1f14e9d0ff
[C415]: https://github.com/moneytosms/Sva/commit/e2ea04338e1179ae9e90738a5ba75dbbeda82cd4
[C416]: https://github.com/moneytosms/Sva/commit/af48142c89bcce774f7e764765aea9b4d303e59c
[#413]: https://github.com/moneytosms/Sva/pull/413
[#414]: https://github.com/moneytosms/Sva/pull/414
[#415]: https://github.com/moneytosms/Sva/pull/415
[#416]: https://github.com/moneytosms/Sva/pull/416
[CI416]: https://github.com/moneytosms/Sva/actions/runs/49062282105
[P]: m6-device-validation.md
[OSM]: research/osm-accessibility.md
[ADR18]: adr/0018-offline-speech-runtime.md
