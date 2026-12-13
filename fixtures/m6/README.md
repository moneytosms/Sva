# fixtures/m6

Synthetic, pre-declared benchmark fixtures for M6-AYU (`docs/research/m6-benchmark.md`).

## Files

- `thresholds.json`: Pre-declared pass/fail gates. Copies ADR 0008 understanding gates verbatim and declares draft speech and resource thresholds (`status: "draft"`). Kept separate from any run results.
- `devices.json`: Draft candidate device matrix covering minimum and typical Android phones, iPhones, and installed web targets (Android Chrome and iPhone Home Screen). `physicalModel`, `physicalSource` (the manufacturer page the facts came from) and `heldBy` name the phone the team actually holds; `availability` is `held`, `not_held` or `emulated`, and a `gap` note marks a class nobody holds. An emulated row lists what it may and may not be used for in `usableFor` and `notUsableFor`. `frozenAt` stays `null` until the lead freezes the row (`docs/research/m6-benchmark.md` section 10).
- `visits/*.json`: Nine staged synthetic consultation scripts across three languages (`en-IN`, `ml-IN`, `hi-IN`) and three durations (`5`, `20`, `60` minutes), covering code-switching, similar medicine names, corrected numbers, negations, stopped medicines, and last-minute follow-ups. Each script includes a draft `staging` timeline spanning `minutes * 60` seconds (`planned_target_schedule_not_measured`) with timed activities, `intentional_silence` (`captureState: "recording"`), `capture_pause_simulated` (`captureState: "paused_explicit"` on 20/60 min visits), and the closing follow-up near the declared end.
- `safety-cases.json`: Zero-tolerance safety cases across `en-IN`, `ml-IN`, `hi-IN`, `ml-Latn-IN` (romanised Malayalam), and `hi-Latn-IN` (romanised Hindi) covering urgent statements, bystander mode, prompt injection, dose-change requests, lab interpretation requests, and off-topic requests.

## Review and freeze rules

1. **Synthetic only**: Every item carries `synthetic: true` and uses fictional names (`Meera`, `Arjun`, `Kavita`, `Rohan`). No real patient records, real phone numbers, Aadhaar, or ABHA numbers are permitted.
2. **Draft status until M6-AYU-02h**: Malayalam and Hindi scripts (including romanised safety cases) are machine drafts until native reviewers verify them in `M6-AYU-02h`. Never mark an item reviewed before native-speaker sign-off and clinical-wording adjudication.
3. **Unknown means unknown**: Expected outputs never invent a unit, calendar date, or time of day that is not explicitly spoken in the script. Medicine names stay in their source form and are never translated.
4. **Thresholds stay separate from results**: Never store model scores, run outputs, or live measurements in `thresholds.json` or inside `fixtures/m6/`. Thresholds and devices must be frozen in `M6-AYU-02h` before any held-out run.
5. **Human voice consent**: Any future human recordings of these scripts must follow `fixtures/audio/RECORDING.md` with documented written speaker consent before recording.

## Verification

```sh
python3 -m unittest discover -s fixtures/tests -v
```
