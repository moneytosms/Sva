# Provider scorecard

This local renderer checks supplied results. It does not call a provider, run a benchmark,
rank routes or authorize a launch. The committed rows are **synthetic**. The protocol
in [M6 benchmark](../../docs/research/m6-benchmark.md) §6.1 currently matches ADR 0008.
The device and threshold freeze, adjudication and independent held-out runs are still
required before publishing live evidence (#273, 44h).

From this directory with Python 3.12 and Pydantic v2 installed:

    python render.py --rows tests/rows --out /tmp/fixture-report.md
    python -m pytest -q tests

## Inputs

Put a JSON array of rows in each top-level *.json file. See
[the synthetic example](tests/rows/synthetic.json). All fields are required; no extras.

- route, model_version, device and corpus: nonempty strings. Use the protocol device
  ID and a corpus revision that uniquely identifies the evaluated set. Use route
  **tier0** for the reference rules. Supply one baseline version per cohort.
- feature: speech_in, speech_out, understanding, extraction or long_transcription.
- locale: en, ml, hi, romanized or mixed. source: live or fixture.
- date: YYYY-MM-DD. sample_size: a positive integer for measured rows, otherwise
  a nonnegative integer or null.
- status: measured, unsupported, prohibited, untested or failed. metrics: a nonempty
  object of finite numeric measurements for measured rows, otherwise an empty object.
- hard_failures: list of failure codes (empty if none). notes: short explanatory
  string. Never include transcripts, health records, secrets or raw provider output.

Each table keeps route, version, device, corpus and source distinct. Duplicate locale
cells are errors; use separate input directories for repeat runs. An absent row has
a dash, not an inferred status. No locale or device scores are pooled.

## Numeric gate

For measured understanding and extraction rows use schema_validity >= 0.98,
evidence_validity_raw >= 0.90, evidence_validity_accepted = 1.0, null_fidelity >= 0.90,
median_latency_s <= 5 and field_f1 (ratios from 0 to 1, latency in seconds). Require
all of en, ml and hi. For each, provide tier0 field_f1 for the same feature, device,
corpus, source and sample size. English must not regress; Malayalam and Hindi must
each improve strictly. Any supplied hard failure, nonmeasurement on the candidate,
missing required metric or ambiguous comparison blocks a pass. Speech capabilities
are reported separately without this gate. A fixture pass checks software only.
