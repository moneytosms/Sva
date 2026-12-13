"""Read local results only. Never invoke providers or infer missing scores."""

import argparse
import html
from collections import defaultdict
from pathlib import Path

from gates import adr0008_gate
from pydantic import TypeAdapter, ValidationError
from rows import ScoreRow

LOCALES = ("en", "ml", "hi", "romanized", "mixed")
ROW_LIST = TypeAdapter(list[ScoreRow])


def load_rows(directory: Path) -> list[ScoreRow]:
    rows = []
    for path in sorted(directory.glob("*.json")):
        try:
            rows.extend(ROW_LIST.validate_json(path.read_bytes(), strict=True))
        except ValidationError:
            raise ValueError(f"Invalid score rows: {path.name}") from None
    if not rows:
        raise ValueError("No score rows found")
    return rows


def clean(text: str) -> str:
    return (
        html.escape(" ".join(text.splitlines()))
        .replace("\\", "\\\\")
        .replace("|", "&#124;")
    )


def cell(row: ScoreRow | None) -> str:
    if row is None:
        return "—"
    value = row.status
    if row.status == "measured":
        metrics = ", ".join(f"{k}={v}" for k, v in sorted(row.metrics.items()))
        value = f"{metrics}; n={row.sample_size}; {row.date}"
    return clean(value) + (" (fixture)" if row.source == "fixture" else "")


def render(rows: list[ScoreRow]) -> str:
    groups = defaultdict(dict)
    baseline = defaultdict(list)
    for row in rows:
        group = groups[
            row.feature,
            row.route,
            row.model_version,
            row.device,
            row.corpus,
            row.source,
        ]
        if row.locale in group:
            raise ValueError("duplicate score cell")
        group[row.locale] = row
        if row.route == "tier0":
            baseline[row.cohort].append(row)

    lines = [
        "# Provider scorecard",
        "",
        "ADR 0008 checks only. Fixtures are synthetic, not release evidence. — means no row supplied.",
    ]
    failures = []
    notes = []
    for feature in sorted({r.feature for r in rows}):
        gated = feature in ("understanding", "extraction")
        headers = ["Route", "Model version", "Device", "Corpus", *LOCALES]
        if gated:
            headers.append("Gate")
        lines.extend(
            [
                "",
                f"## {feature}",
                "",
                "| " + " | ".join(headers) + " |",
                "|" + " --- |" * len(headers),
            ]
        )
        for key, group in sorted(groups.items()):
            capability, route, version, device, corpus, source = key
            if capability != feature:
                continue
            values = [clean(v) for v in (route, version, device, corpus)]
            label = " / ".join([feature, *values, source])
            values.extend(cell(group.get(locale)) for locale in LOCALES)
            ordered = [group[locale] for locale in LOCALES if locale in group]
            if gated:
                if route == "tier0":
                    gate = "baseline"
                else:
                    passed, reasons = adr0008_gate(ordered, baseline[ordered[0].cohort])
                    gate = "pass" if passed else "fail: " + clean("; ".join(reasons))
                values.append(gate + (" (fixture)" if source == "fixture" else ""))
            lines.append("| " + " | ".join(values) + " |")
            for row in ordered:
                prefix = f"- {label} / {row.locale}: "
                failures.extend(prefix + clean(error) for error in row.hard_failures)
                if row.notes:
                    notes.append(prefix + clean(row.notes))
    lines.extend(["", "## Hard failures", "", *(failures or ["None reported."])])
    if notes:
        lines.extend(["", "## Notes", "", *notes])
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rows", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        report = render(load_rows(args.rows))
    except ValueError as error:
        parser.error(str(error))
    args.out.write_text(report, encoding="utf-8")
