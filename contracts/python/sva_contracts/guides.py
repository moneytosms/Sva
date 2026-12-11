"""Cited guide answer wire contracts."""

from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints, model_validator

from .models import LocalDate, Locale, ShortText, Strict, Uuid, _valid_date


def _well_formed(value: str) -> str:
    value.encode("utf-8")
    return value


GuideShortText = Annotated[ShortText, AfterValidator(_well_formed)]
GuideDate = Annotated[LocalDate, AfterValidator(_valid_date)]
CitationUrl = Annotated[
    str, StringConstraints(max_length=500, pattern=r"^https://[A-Za-z0-9.-]+(?:[/?#][^\s]*)?$"),
    AfterValidator(_well_formed),
]


class GuideAnswerRequest(Strict):
    sessionId: Uuid
    question: Annotated[str, StringConstraints(min_length=1, max_length=240), AfterValidator(_well_formed)]
    locale: Locale


class GuideCitation(Strict):
    title: GuideShortText
    publisher: GuideShortText
    url: CitationUrl
    accessed: GuideDate
    kind: Literal["primary", "secondary"]


class GuideAnswerMatch(Strict):
    guideId: GuideShortText
    guideTitle: GuideShortText
    sectionHeading: GuideShortText
    blockId: GuideShortText
    text: Annotated[str, StringConstraints(min_length=1, max_length=600), AfterValidator(_well_formed)]
    caveat: Annotated[str, StringConstraints(min_length=1, max_length=300), AfterValidator(_well_formed)] | None
    lastVerified: GuideDate
    sources: Annotated[list[GuideCitation], Field(min_length=1)]


class GuideAnswerResponse(Strict):
    schemaVersion: Literal["1.0"]
    requestId: Uuid
    status: Literal["answered", "out_of_corpus"]
    answer: GuideAnswerMatch | None
    processingPlace: Literal["sva_server"]

    @model_validator(mode="after")
    def _consistent_status(self) -> "GuideAnswerResponse":
        if (self.status == "answered") != (self.answer is not None):
            raise ValueError("Only an answered response has a match")
        return self


GUIDE_SCHEMAS = (GuideAnswerRequest, GuideCitation, GuideAnswerMatch, GuideAnswerResponse)
