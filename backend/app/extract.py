"""POST /v1/extract: JSON ExtractRequest in, ExtractResponse (proposals only) out.

Rules run by default. With the caller's external-consent header, and only when the
operator allows external providers and set SARVAM_API_KEY, sarvam-105b reads the
segments instead (the client sends them already redacted). Any failure falls back
to the rules, and X-Sva-Extract-Fallback says why.
"""

from __future__ import annotations

import json
from collections.abc import Callable

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from sva_contracts import ExtractRequest

from .config import Settings
from .providers import sarvam_extract
from .providers.registry import Provider
from .providers.rules import RulesExtractor
from .ratelimit import Limiter, client_id
from .routed.types import RoutedFailure

MAX_BODY_BYTES = 256 * 1024
NO_STORE = {"Cache-Control": "no-store"}
CONSENT_HEADER = "x-sva-external-consent"
FALLBACK_HEADER = "X-Sva-Extract-Fallback"  # "credits", "timeout" or "provider"
MODEL_LIMIT, MODEL_WINDOW_S = 30, 600.0


class ExtractFailure(Exception):
    def __init__(self, code: str, message: str, status: int, retryable: bool):
        super().__init__(message)
        self.code, self.status, self.retryable = code, status, retryable


async def read_extract_request(request: Request) -> ExtractRequest:
    if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
        raise ExtractFailure("UNSUPPORTED_MEDIA", "Send JSON.", 415, False)
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_BODY_BYTES:
            raise ExtractFailure("INVALID_INPUT", "The transcript is too long to check at once.", 413, False)
    try:
        return ExtractRequest.model_validate(json.loads(body))
    except (ValueError, RecursionError, ValidationError) as e:
        raise ExtractFailure("INVALID_INPUT", "Request was not valid.", 422, False) from e


def add_extract_route(
    app: FastAPI, settings: Settings, extraction: Provider, error: Callable[..., JSONResponse],
    transport: httpx.AsyncBaseTransport | None = None,
) -> None:
    limiter = Limiter(lambda: MODEL_LIMIT, MODEL_WINDOW_S)

    @app.post("/v1/extract")
    async def extract(request: Request) -> JSONResponse:
        headers = dict(NO_STORE)
        try:
            req = await read_extract_request(request)
            consented = request.headers.get(CONSENT_HEADER) == "true"
            if consented and settings.allow_external and settings.sarvam_api_key:
                try:
                    if limiter.limited(client_id(request)):
                        raise RoutedFailure("PROVIDER_UNAVAILABLE")
                    raw = await sarvam_extract.complete(settings.sarvam_api_key, req, transport)
                    result = sarvam_extract.build(raw, req)
                    return JSONResponse(result.model_dump(mode="json"), headers=headers)
                except RoutedFailure as failure:
                    reason = {"PROVIDER_TIMEOUT": "timeout", "PROVIDER_CREDITS": "credits"}.get(failure.code, "provider")
                    headers[FALLBACK_HEADER] = reason
                except ValidationError:
                    headers[FALLBACK_HEADER] = "provider"
            if not isinstance(extraction, RulesExtractor) or extraction.state() != "ready":
                raise ExtractFailure("PROVIDER_UNAVAILABLE", "Suggestions from the transcript are unavailable.", 503, True)
            result = extraction.extract(req)
        except ExtractFailure as f:
            return error(f.code, str(f), f.status, f.retryable)
        return JSONResponse(result.model_dump(mode="json"), headers=headers)
