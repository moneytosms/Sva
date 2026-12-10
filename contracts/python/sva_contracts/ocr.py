"""External OCR wire contracts (POST /v1/ocr/extract, GET /v1/ocr/status). Mirrors ts/src/ocr.ts."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints, model_validator

from .models import Strict, Uuid

Fraction = Annotated[float, Field(ge=0, le=1)]


def _well_formed(v: str) -> str:
    v.encode("utf-8")
    return v


LineText = Annotated[str, StringConstraints(min_length=1, max_length=1000), AfterValidator(_well_formed)]
OcrWarning = Literal["PAGES_TRUNCATED", "LINES_TRUNCATED"]


class OcrMetadata(Strict):
    """JSON `metadata` part of the multipart POST /v1/ocr/extract request."""

    sessionId: Uuid
    externalProcessingConsent: bool

    @model_validator(mode="after")
    def _consent(self) -> OcrMetadata:
        if not self.externalProcessingConsent:
            raise ValueError("external reading requires separate external consent")
        return self


class OcrBox(Strict):
    x: Fraction
    y: Fraction
    w: Fraction
    h: Fraction


class OcrLineOut(Strict):
    text: LineText
    box: OcrBox


class OcrExtractResponse(Strict):
    schemaVersion: Literal["1.0"]
    requestId: Uuid
    engine: Literal["azure-document-intelligence"]
    processingPlace: Literal["external"]
    pageCount: Annotated[int, Field(ge=1, le=2**53 - 1)]
    pagesRead: Annotated[int, Field(ge=1, le=2**53 - 1)]
    lines: Annotated[list[OcrLineOut], Field(max_length=500)]
    warnings: list[OcrWarning]

    @model_validator(mode="after")
    def _pages(self) -> OcrExtractResponse:
        if self.pagesRead > self.pageCount:
            raise ValueError("pagesRead cannot exceed pageCount")
        return self


class OcrExternalStatus(Strict):
    provider: Literal["azure-document-intelligence", "none"]
    state: Literal["ready", "disabled"]


class OcrStatus(Strict):
    schemaVersion: Literal["1.0"]
    external: OcrExternalStatus
    maxBytes: Annotated[int, Field(ge=1, le=2**53 - 1)]
    maxPages: Annotated[int, Field(ge=1, le=2**53 - 1)]


OCR_SCHEMAS = (OcrMetadata, OcrExtractResponse, OcrStatus)
