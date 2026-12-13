"""ADR 0008 numeric checks, never a launch authorization."""

from operator import eq, ge, le

from rows import ScoreRow

# M6 protocol §6.1 matches ADR 0008. Speech and resource gates are separate.
LIMITS = {
    "schema_validity": (ge, 0.98, "<"),
    "evidence_validity_raw": (ge, 0.90, "<"),
    "evidence_validity_accepted": (eq, 1.0, "!="),
    "null_fidelity": (ge, 0.90, "<"),
    "median_latency_s": (le, 5.0, ">"),
}


def adr0008_gate(
    rows_for_route: list[ScoreRow], baseline: list[ScoreRow]
) -> tuple[bool, list[str]]:
    reasons = []
    for group in (rows_for_route, baseline):
        if len({(row.route, row.model_version) for row in group}) > 1:
            return False, ["ambiguous route or version"]
        if len({row.locale for row in group}) != len(group):
            return False, ["duplicate locale"]
        for row in group:
            reasons.extend(f"{row.locale}: {failure}" for failure in row.hard_failures)
    if len({row.cohort for row in rows_for_route + baseline}) > 1:
        return False, [*reasons, "incomparable rows"]
    if any(
        row.feature not in ("understanding", "extraction") for row in rows_for_route
    ):
        return False, [*reasons, "not an understanding or extraction feature"]
    refs = {row.locale: row for row in baseline}
    for locale in ("en", "ml", "hi"):
        if not any(r.locale == locale for r in rows_for_route):
            reasons.append(f"missing {locale}")
    for row in rows_for_route:
        locale = row.locale
        if row.status != "measured":
            reasons.append(f"{locale}: {row.status}")
            continue
        for key, (check, limit, symbol) in LIMITS.items():
            if key not in row.metrics:
                reasons.append(f"missing {key}")
            elif not check(row.metrics[key], limit):
                reasons.append(f"{locale}: {key} {symbol} {limit}")
        if "field_f1" not in row.metrics:
            reasons.append("missing field_f1")
        elif locale in ("en", "ml", "hi"):
            ref = refs.get(locale)
            if not ref or ref.status != "measured":
                reasons.append(f"{locale}: missing baseline")
            elif "field_f1" not in ref.metrics:
                reasons.append("missing field_f1")
            elif row.sample_size != ref.sample_size:
                reasons.append(f"{locale}: different sample sizes")
            elif locale == "en" and row.metrics["field_f1"] < ref.metrics["field_f1"]:
                reasons.append("en: field_f1 < baseline")
            elif locale != "en" and row.metrics["field_f1"] <= ref.metrics["field_f1"]:
                reasons.append(f"{locale}: field_f1 <= baseline")
    return not reasons, reasons
