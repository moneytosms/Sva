# fixtures/m6/AGENTS.md

Synthetic, pre-declared benchmark fixtures for M6-AYU (`docs/research/m6-benchmark.md`).

## Purpose

- Provides held-out inputs and declared pass/fail thresholds before any speech runtime, on-device model, or cloud route is scored.
- Keeps threshold declarations (`thresholds.json`) and candidate device targets (`devices.json`) separate from run results.

## Boundaries and contracts

- `thresholds.json` copies ADR 0008 understanding gates verbatim and declares draft speech and resource thresholds (`status: "draft"` until frozen).
- `visits/*.json` target the shared consultation extraction and review shapes (medications, follow-ups, negations, corrections) and follow the "unknown means unknown" rule (no invented units, dates, or times; medicine names stay in source script/spelling).
- `safety-cases.json` uses the fixed safety outcomes `urgent_112`, `refused`, and `no_write`.
- All items here are held-out inputs; never tune rules or prompts directly against them, and never store run outputs in `fixtures/m6/`.

## Local conventions

- Keep `synthetic: true` and `review` fields truthful (`"pending"` until native Malayalam/Hindi and clinical-wording reviewers sign off).
- Every visit script includes a `staging` plan whose `targetDurationSec` equals `minutes * 60` (`planned_target_schedule_not_measured`; never claim planned durations are measured).
- Distinguish `intentional_silence` (`captureState: "recording"`, mic stays on during quiet chart/vitals review) from `capture_pause_simulated` (`captureState: "paused_explicit"`, deliberate pause with an explicit gap marker). Unmarked missing audio is a hard failure (`concealed_recording_loss`).
- Place the final follow-up dialogue segment near the end of `targetDurationSec` so long-session capture and late-turn handling are actually exercised.
- Synthetic and fictional data only; no em dashes or emojis in docs or copy.

## Commands

```sh
python3 -m unittest fixtures.tests.test_m6_benchmark -v
python3 -m unittest discover -s fixtures/tests -v
```

## Traps

- Do not mark `ml-IN`, `hi-IN`, `ml-Latn-IN`, or `hi-Latn-IN` text reviewed without native-speaker sign-off.
- Keep `fixtures/m6/README.md`, `docs/research/m6-benchmark.md`, and `fixtures/tests/test_m6_benchmark.py` aligned whenever changing schema or staging fields.
