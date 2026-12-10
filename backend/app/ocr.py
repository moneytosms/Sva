"""POST /v1/ocr/extract and GET /v1/ocr/status: consented, stateless external OCR. Nothing is stored or logged."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncGenerator, Callable
from time import monotonic

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser
from starlette.requests import ClientDisconnect

from sva_contracts import OcrExternalStatus, OcrMetadata, OcrStatus

from .config import Settings
from .providers.azure_docintel import (
    MEDIA_TYPES,
    AzureDocIntel,
    OcrFailure,
    origin_of,
    timed_out,
)

# Azure F0 rejects files over 4 MB (Microsoft service limits, from docs, not observed); F0 also reads only the first pages.
MAX_IMAGE_BYTES = 4 * 1024 * 1024
MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 64 * 1024
MAX_PAGES = 1
REQUEST_TIMEOUT_SECONDS = 60
NO_STORE = {"Cache-Control": "no-store"}


def configured(s: Settings) -> bool:
    return s.allow_external and bool(s.azure_docintel_key) and origin_of(s.azure_docintel_endpoint) is not None


async def _bounded_body(request: Request) -> AsyncGenerator[bytes, None]:
    received = 0
    async for chunk in request.stream():
        received += len(chunk)
        if received > MAX_MULTIPART_BYTES:
            raise too_large()
        yield chunk


def too_large() -> OcrFailure:
    return OcrFailure("INVALID_INPUT", "The file is too large to read externally. Use a smaller photo.", 413, False)


async def read_request(request: Request, s: Settings) -> tuple[str, bytes]:
    """Checks in order: multipart, size, consent, provider enabled, media type."""
    content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    if content_type != "multipart/form-data":
        raise OcrFailure("UNSUPPORTED_MEDIA", "Send a multipart image with consent metadata.", 415, False)
    declared = request.headers.get("content-length", "")
    if declared.isdecimal() and len(declared) < 20 and int(declared) > MAX_MULTIPART_BYTES:
        raise too_large()
    parser = MultiPartParser(request.headers, _bounded_body(request), max_files=1, max_fields=1, max_part_size=4096)
    try:
        form = await parser.parse()
    except MultiPartException as exc:
        raise OcrFailure("INVALID_INPUT", "The upload was not valid.", 400, False) from exc
    try:
        raw = form.get("metadata")
        image = form.get("image")
        if not isinstance(raw, str) or not isinstance(image, UploadFile):
            raise OcrFailure("INVALID_INPUT", "Provide an image and its metadata.", 400, False)
        try:
            data = json.loads(raw)
        except (ValueError, RecursionError) as exc:
            raise OcrFailure("INVALID_INPUT", "The metadata is invalid.", 400, False) from exc
        if not isinstance(data, dict) or data.get("externalProcessingConsent") is not True:
            raise OcrFailure("CONSENT_REQUIRED", "Reading with an external provider needs your separate consent.", 403, False)
        try:
            OcrMetadata.model_validate(data)
        except ValidationError as exc:
            raise OcrFailure("INVALID_INPUT", "The metadata is invalid.", 400, False) from exc
        if not configured(s):
            raise OcrFailure("PROVIDER_UNAVAILABLE", "External reading is not turned on. Read the document on this device.", 503, False)
        media_type = (image.content_type or "").split(";", 1)[0].strip().lower()
        if media_type not in MEDIA_TYPES:
            raise OcrFailure("UNSUPPORTED_MEDIA", "Use a JPEG or PNG photo, or a PDF.", 415, False)
        if image.size is not None and image.size > MAX_IMAGE_BYTES:
            raise too_large()
        body = await image.read(MAX_IMAGE_BYTES + 1)
        if len(body) > MAX_IMAGE_BYTES:
            raise too_large()
        if not body:
            raise OcrFailure("INVALID_INPUT", "The file is empty.", 400, False)
        return media_type, body
    finally:
        await form.close()


def add_ocr_route(app: FastAPI, settings: Settings, error: Callable[..., JSONResponse]) -> None:
    slot = asyncio.Lock()

    @app.get("/v1/ocr/status")
    def ocr_status() -> JSONResponse:
        on = configured(settings)
        ext = OcrExternalStatus(provider="azure-document-intelligence" if on else "none", state="ready" if on else "disabled")
        body = OcrStatus(schemaVersion="1.0", external=ext, maxBytes=MAX_IMAGE_BYTES, maxPages=MAX_PAGES)
        return JSONResponse(body.model_dump(), headers=NO_STORE)

    @app.post("/v1/ocr/extract")
    async def ocr_extract(request: Request) -> JSONResponse:
        deadline = monotonic() + REQUEST_TIMEOUT_SECONDS
        try:
            media_type, body = await read_request(request, settings)
            if slot.locked():
                raise OcrFailure("BUSY", "Another document is being read. Try again in a moment.", 429, True)
            async with slot, asyncio.timeout(REQUEST_TIMEOUT_SECONDS):
                provider = AzureDocIntel(settings.azure_docintel_endpoint, settings.azure_docintel_key)
                result = await provider.read(body, media_type, deadline)
        except TimeoutError:
            f = timed_out()
            return error(f.code, str(f), f.status, f.retryable)
        except ClientDisconnect:
            return error("INVALID_INPUT", "The upload was interrupted.", 400)
        except OcrFailure as f:
            return error(f.code, str(f), f.status, f.retryable)
        return JSONResponse(result.model_dump(), headers=NO_STORE)
