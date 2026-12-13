import json
import subprocess
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from gates import adr0008_gate  # noqa: E402
from render import load_rows, render  # noqa: E402
from rows import ScoreRow  # noqa: E402

FIXTURES = ROOT / "tests" / "rows"


def groups():
    rows = load_rows(FIXTURES)
    return (
        [r for r in rows if r.route == "synthetic-a"],
        [r for r in rows if r.route == "tier0"],
    )


@pytest.mark.parametrize(
    "invalid",
    [
        {"metrics": {}},
        {"sample_size": 0},
        {"sample_size": "1"},
        {"status": "untested"},
        {"extra": 1},
        {"date": "2026-02-29"},
        {"metrics": {"field_f1": float("nan")}},
    ],
)
def test_strict_rows(invalid):
    rows, _ = groups()
    with pytest.raises(ValidationError):
        ScoreRow.model_validate(rows[0].model_dump() | invalid)


def test_exact_boundaries_pass():
    assert adr0008_gate(*groups()) == (True, [])


@pytest.mark.parametrize(
    ("locale", "key", "value", "reason"),
    [
        ("en", "schema_validity", 0.97, "en: schema_validity < 0.98"),
        ("hi", "evidence_validity_raw", 0.89, "hi: evidence_validity_raw < 0.9"),
        (
            "ml",
            "evidence_validity_accepted",
            0.99,
            "ml: evidence_validity_accepted != 1.0",
        ),
        ("en", "null_fidelity", 0.89, "en: null_fidelity < 0.9"),
        ("hi", "median_latency_s", 5.01, "hi: median_latency_s > 5.0"),
        ("hi", "field_f1", 0.6, "hi: field_f1 <= baseline"),
        ("ml", "field_f1", 0.6, "ml: field_f1 <= baseline"),
        ("en", "field_f1", 0.59, "en: field_f1 < baseline"),
    ],
)
def test_thresholds(locale, key, value, reason):
    rows, baseline = groups()
    next(r for r in rows if r.locale == locale).metrics[key] = value
    assert adr0008_gate(rows, baseline) == (False, [reason])


def test_missing_and_hard_failure():
    rows, baseline = groups()
    rows[0].metrics.pop("field_f1")
    assert adr0008_gate(rows, baseline) == (False, ["missing field_f1"])
    rows, baseline = groups()
    rows[-1].hard_failures.append("fixture miss")
    assert adr0008_gate(rows, baseline) == (False, ["hi: fixture miss"])


@pytest.mark.parametrize(
    "field", ["feature", "device", "corpus", "source", "sample_size"]
)
def test_incomparable_rows_fail_closed(field):
    rows, baseline = groups()
    baseline[0] = baseline[0].model_copy(
        update={field: 2 if field == "sample_size" else "other"}
    )
    assert not adr0008_gate(rows, baseline)[0]


def test_ambiguous_cells_rejected():
    rows, _ = groups()
    with pytest.raises(ValueError, match="duplicate"):
        render([*rows, rows[0]])


def test_cli(tmp_path):
    output = tmp_path / "out.md"
    subprocess.run(
        [
            sys.executable,
            str(ROOT / "render.py"),
            "--rows",
            str(FIXTURES),
            "--out",
            str(output),
        ],
        check=True,
    )
    text = output.read_text()
    for word in ("unsupported", "prohibited", "untested", "failed"):
        assert f"| {word} (fixture) |" in text
    assert "en | ml | hi | romanized | mixed | Gate" in text
    assert "average" not in text.lower()
    assert "pass (fixture)" in text
    assert "Hard failures" in text and "fixture error" in text
    assert text == render(load_rows(FIXTURES))


def test_invalid_input_never_echoed(tmp_path):
    (tmp_path / "bad.json").write_text(json.dumps([{"private": "not-for-the-report"}]))
    with pytest.raises(ValueError, match="bad.json") as exc:
        load_rows(tmp_path)
    assert "not-for-the-report" not in str(exc.value)
