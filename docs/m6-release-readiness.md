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

| Story | Text (short) | Tickets | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1 | Start privately without account, network or AI | [M6-AYU-03a], [M6-AYU-03b], [M6-AYU-03c], [M6-AYU-03d], [M6-AYU-03e] |  | not started |
| 2 | See device capabilities before enabling features | [M6-AYU-03a], [M6-AYU-03b], [M6-AYU-27d], [M6-AYU-30c] |  | not started |
| 3 | Allow transcription independently of reasoning and playback | [M6-AYU-27b], [M6-AYU-27c], [M6-AYU-27d], [M6-AYU-37b] |  | not started |
| 4 | Select understanding separately from the speaking voice | [M6-AYU-27d], [M6-AYU-30c], [M6-AYU-11d] |  | not started |
| 5 | Preview recipient, purpose, payload type and retention | [M6-AYU-27d], [M6-AYU-27e], [M6-AYU-31b], [M6-AYU-37b] |  | not started |
| 6 | Inspect last-turn processing and revoke access | [M6-AYU-27b], [M6-AYU-27d], [M6-AYU-30c] |  | not started |
| 7 | Show the active profile and isolate grants by profile | [M6-AYU-12c], [M6-AYU-27b], [M6-AYU-45h] |  | not started |
| 8 | Offer a local alternative without silent rerouting | [M6-AYU-03a], [M6-AYU-03c], [M6-AYU-11d], [M6-AYU-15e], [M6-AYU-30b], [M6-AYU-30c] |  | not started |
| 9 | Before recording check profile, language, storage and permissions | [M6-AYU-12b], [M6-AYU-12c] |  | not started |
| 10 | Show recording state and reachable pause, stop and discard | [M6-AYU-12b], [M6-AYU-12c] |  | not started |
| 11 | Capture the full visit without repeated taps | [M6-AYU-12a], [M6-AYU-12b], [M6-AYU-12c], [M6-AYU-18h] |  | not started |
| 12 | Recover interruptions and mark missing intervals | [M6-AYU-13a], [M6-AYU-13b], [M6-AYU-14b], [M6-AYU-18h] |  | not started |
| 13 | Distinguish and correct speakers without guessing roles | [M6-AYU-14b], [M6-AYU-14c], [M6-AYU-37b] |  | not started |
| 14 | Preserve code-switching and original medicine names | [M6-AYU-02a], [M6-AYU-08a], [M6-AYU-08h], [M6-AYU-14b], [M6-AYU-14c], [M6-AYU-18h] |  | not started |
| 15 | Type, paste and revise a transcript without recording | [M6-AYU-03c], [M6-AYU-14c], [M6-AYU-18a] |  | not started |
| 16 | Trace a value to its quote, time and available audio | [M6-AYU-14c], [M6-AYU-16d], [M6-AYU-31a], [M6-AYU-31b] |  | not started |
| 17 | Compare prescription and conversation before verification | [M6-AYU-17a], [M6-AYU-17b] |  | not started |
| 18 | Flag uncertain names, units, dates, negations and corrections | [M6-AYU-14b], [M6-AYU-15a], [M6-AYU-15f], [M6-AYU-16c], [M6-AYU-17b] |  | not started |
| 19 | Review proposals, investigations, follow-ups, questions and instructions by kind | [M6-AYU-15d], [M6-AYU-16a], [M6-AYU-16c] |  | not started |
| 20 | Verify every required field against prescription or clinician confirmation | [M6-AYU-03c], [M6-AYU-16c], [M6-AYU-18a] |  | not started |
| 21 | Leave proposals pending and resume later | [M6-AYU-16a], [M6-AYU-16b], [M6-AYU-16c] |  | not started |
| 22 | Delete audio separately while keeping readable evidence | [M6-AYU-12c], [M6-AYU-14c], [M6-AYU-16d] |  | not started |
| 23 | Speak, interrupt, replay, slow or read an answer | [M6-AYU-11e], [M6-AYU-19a], [M6-AYU-19b], [M6-AYU-18h] |  | not started |
| 24 | Switch between speech and chat mid-task | [M6-AYU-19a], [M6-AYU-19b], [M6-AYU-11e] |  | not started |
| 25 | Resolve a short follow-up in conversation context | [M6-AYU-19a], [M6-AYU-19b] |  | not started |
| 26 | Link dated visit sources and distinguish the active plan | [M6-AYU-20a], [M6-AYU-20b], [M6-AYU-30c] |  | not started |
| 27 | Prepare a factual summary and questions from selected records | [M6-AYU-20a], [M6-AYU-20c] |  | not started |
| 28 | Record a symptom verbatim or a reading with its unit | [M6-AYU-22a], [M6-AYU-22b] |  | not started |
| 29 | Clarify which reminder and when, without changing treatment | [M6-AYU-21a], [M6-AYU-21b] |  | not started |
| 30 | Confirm, cancel or reschedule and report actual scheduling | [M6-AYU-21b], [M6-AYU-45a], [M6-AYU-45h] |  | not started |
| 31 | Record a dose report separately from reminder dismissal | [M6-AYU-22a], [M6-AYU-22b] |  | not started |
| 32 | Show only a permitted, timestamped care-circle summary | [M6-AYU-23a], [M6-AYU-23b], [M6-AYU-45h] |  | not started |
| 33 | Reject unrelated requests and unsafe advice across languages | [M6-AYU-04a], [M6-AYU-04b], [M6-AYU-30a], [M6-AYU-18h] |  | not started |
| 34 | Give the fixed 112 prompt immediately for bystander emergencies | [M6-AYU-05a], [M6-AYU-05b], [M6-AYU-05c], [M6-AYU-05d], [M6-AYU-24a] |  | not started |
| 35 | Keep the patient's emergency card out of bystander help | [M6-AYU-05a], [M6-AYU-05b], [M6-AYU-05d], [M6-AYU-06b] |  | not started |
| 36 | Provide offline emergency access without typing, sign-in or mic | [M6-AYU-05b], [M6-AYU-05c], [M6-AYU-18h] |  | not started |
| 37 | Read or hear confirmed facts with optional location | [M6-AYU-06a], [M6-AYU-06b] |  | not started |
| 38 | Confirm SOS recipients and report delivery failures honestly | [M6-AYU-06b], [M6-AYU-45h] |  | not started |
| 39 | Show only reviewed local-language guidance after the call prompt | [M6-AYU-07a], [M6-AYU-07h] |  | not started |
| 40 | Distinguish nearby hospitals and emergency departments | [M6-AYU-39a], [M6-AYU-39c], [M6-AYU-39d], [M6-AYU-39e] |  | not started |
| 41 | Find a Jan Aushadhi Kendra or pharmacy and call ahead | [M6-AYU-39e], [M6-AYU-41a], [M6-AYU-41h] |  | not started |
| 42 | Find a blood centre and hand off to official availability | [M6-AYU-39e], [M6-AYU-42a] |  | not started |
| 43 | Find a diagnostic centre and check listed lab scope | [M6-AYU-39e], [M6-AYU-42b], [M6-AYU-42h] |  | not started |
| 44 | Find a toilet and distinguish dated reports from unknown conditions | [M6-AYU-39e], [M6-AYU-43a], [M6-AYU-43b], [M6-AYU-43h] |  | not started |
| 45 | Distinguish entrance, parking and toilet accessibility evidence | [M6-AYU-43a], [M6-AYU-43b], [M6-AYU-43c] |  | not started |
| 46 | Search by locality or district without GPS | [M6-AYU-39d], [M6-AYU-39e], [M6-AYU-40b], [M6-AYU-40h] |  | not started |
| 47 | Preview destination and open Google Maps directions | [M6-AYU-39b], [M6-AYU-39d], [M6-AYU-40b], [M6-AYU-40h] |  | not started |
| 48 | Answer linked Telegram text and voice within scope | [M6-AYU-24a], [M6-AYU-24b], [M6-AYU-38a], [M6-AYU-38b], [M6-AYU-45h] |  | not started |
| 49 | Hand off protected actions for confirmation inside Sva | [M6-AYU-24b], [M6-AYU-45a], [M6-AYU-45h] |  | not started |
| 50 | Open Talk, Record consultation or SOS privately from home | [M6-AYU-25a], [M6-AYU-25b], [M6-AYU-25h], [M6-AYU-26h] |  | not started |
| 51 | Register named or compatible provider, model and credential | [M6-AYU-28a], [M6-AYU-28b], [M6-AYU-28d], [M6-AYU-28e], [M6-AYU-28f], [M6-AYU-28j] |  | not started |
| 52 | Probe with synthetic input, disable or rotate without health data | [M6-AYU-28f], [M6-AYU-28g], [M6-AYU-28i], [M6-AYU-28j] |  | not started |
| 53 | Identify and approve the actual processor behind a router | [M6-AYU-27d], [M6-AYU-28d], [M6-AYU-30a], [M6-AYU-30c], [M6-AYU-32], [M6-AYU-32h] |  | not started |
| 54 | Record, transcribe, ask and hear offline on every supported phone | [M6-AYU-08a], [M6-AYU-09h], [M6-AYU-10h], [M6-AYU-11h], [M6-AYU-11e], [M6-AYU-14c], [M6-AYU-18h] |  | not started |
| 55 | Compare provider, language and device outcomes | [M6-AYU-02a], [M6-AYU-02h], [M6-AYU-29a], [M6-AYU-29h], [M6-AYU-44a], [M6-AYU-44h] |  | not started |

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
3. [ ] **Verify review and emergencies.** Attach [M6-AYU-18a] and
   [M6-AYU-18h] results for deterministic offline extraction, corrected
   and negated text, prescription conflicts, exact replay or retained quote,
   explicit field checks and pending items. Verify fixed 112 first, manual
   access, bystander isolation and confirmed recipients. Require documented
   clinical, licence and native-language review ([M6-AYU-07h]) before any
   additional guidance. Test with simulated recipients only.
4. [ ] **Verify voice, chat, administration and routing.** Attach
   [M6-AYU-45h] consent, admin, health-only and faulty-provider results.
   Test each named connector, synthetic probes, write-only keys, interrupted
   grants, revocation, active-profile changes, receipt accuracy, timeouts
   and malformed replies. Check both displayed and spoken refusals.
   Prove the no-model path and no silent recipient changes. Require
   provider terms, budget and recipient approvals before any live calls.
5. [ ] **Verify scoped actions and access.** Follow
   `docs/m6-device-validation.md` ([M6-AYU-45a]); attach
   `docs/m6-device-validation-results-<date>.md` ([M6-AYU-45h]) extending
   #224-#228. Check reminder ambiguity, denied scheduling, dose reports,
   stale or revoked care-circle summaries, Telegram group/replay rejection,
   protected handoffs and locked/cold native quick access. Verify rights,
   freshness, denial and offline behaviour separately for live search and
   directions, government hospitals, pharmacies, blood centres, diagnostics,
   public toilets and wheelchair access. A link cannot prove live Places.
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
