"""Wire format for one capability, device, language and corpus."""

import datetime
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, field_validator, model_validator


class ScoreRow(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)

    route: str
    model_version: str
    feature: Literal[
        "speech_in", "speech_out", "understanding", "extraction", "long_transcription"
    ]
    locale: Literal["en", "ml", "hi", "romanized", "mixed"]
    device: str
    status: Literal["measured", "unsupported", "prohibited", "untested", "failed"]
    source: Literal["live", "fixture"]
    corpus: str
    sample_size: int | None
    date: str
    metrics: dict[str, float]
    hard_failures: list[str]
    notes: str

    @field_validator("date")
    @classmethod
    def iso_date(cls, value: str) -> str:
        if datetime.date.fromisoformat(value).isoformat() != value:
            raise ValueError("expected YYYY-MM-DD")
        return value

    @model_validator(mode="after")
    def check_measurements(self) -> Self:
        if any(
            not key.strip()
            for key in (
                self.route,
                self.model_version,
                self.device,
                self.corpus,
                *self.metrics,
            )
        ):
            raise ValueError("empty identifier")
        if self.status == "measured":
            if not self.metrics or not self.sample_size or self.sample_size < 1:
                raise ValueError("measurements need metrics and a positive sample size")
        elif self.metrics:
            raise ValueError("unmeasured rows cannot contain metrics")
        if self.sample_size is not None and self.sample_size < 0:
            raise ValueError("negative sample size")
        for key in (
            "field_f1",
            "schema_validity",
            "evidence_validity_raw",
            "evidence_validity_accepted",
            "null_fidelity",
        ):
            if key in self.metrics and not 0 <= self.metrics[key] <= 1:
                raise ValueError("invalid ratio")
        if self.metrics.get("median_latency_s", 0) < 0:
            raise ValueError("negative latency")
        return self

    @property
    def cohort(self) -> tuple[str, ...]:
        return self.feature, self.device, self.corpus, self.source
