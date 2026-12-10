"""Opt-in Azure Document Intelligence `prebuilt-read`. Only reached after the request's external-processing consent.

Plain REST (no SDK): POST the bytes, follow `Operation-Location` on the same origin only, poll until done.
Nothing here logs, stores or echoes document bytes, text, the endpoint or the key.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from time import monotonic
from typing import Any
from urllib.parse import urlsplit

import httpx
from pydantic import ValidationError

from sva_contracts import OcrBox, OcrExtractResponse, OcrLineOut

API_VERSION = "2024-11-30"
MEDIA_TYPES = ("image/jpeg", "image/png", "application/pdf")
MAX_LINES = 500
MAX_LINE_CHARS = 1000
POLL_SECONDS = 1.0
CALL_TIMEOUT_SECONDS = 15.0


class _Silent(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        return False


# httpx and httpcore log request URLs (the endpoint and operation ids) at INFO and DEBUG; drop them whatever the level.
for _name in ("httpx", "httpcore", "httpcore.connection", "httpcore.http11", "httpcore.http2", "httpcore.proxy"):
    logging.getLogger(_name).addFilter(_Silent())


class OcrFailure(Exception):
    def __init__(self, code: str, message: str, status: int, retryable: bool):
        super().__init__(message)
        self.code, self.status, self.retryable = code, status, retryable


def unavailable(retryable: bool = True) -> OcrFailure:
    return OcrFailure("PROVIDER_UNAVAILABLE", "External reading is unavailable. Try again later or read the document on this device.", 503, retryable)


def timed_out() -> OcrFailure:
    return OcrFailure("PROVIDER_TIMEOUT", "External reading took too long. Try again or read the document on this device.", 504, True)


def quota() -> OcrFailure:
    return OcrFailure("PROVIDER_UNAVAILABLE", "The free monthly reading limit may be used up.", 503, False)


def unreadable() -> OcrFailure:
    return OcrFailure("INVALID_INPUT", "This file could not be read. Try a clearer photo or a smaller file.", 422, False)


def origin_of(url: str) -> tuple[str, str] | None:
    """(scheme, host[:port]) of an https URL without credentials, else None."""
    try:
        p = urlsplit(url)
        host = p.hostname
        p.port  # noqa: B018  # raises ValueError on a bad port
    except ValueError:
        return None
    if p.scheme != "https" or not host or p.username is not None or p.password is not None:
        return None
    return p.scheme, p.netloc.lower()


def _num(v: Any) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float("inf") else None


def _clamp(v: float) -> float:
    return min(1.0, max(0.0, v))


def to_box(polygon: Any, width: float, height: float) -> OcrBox | None:
    if not isinstance(polygon, list) or len(polygon) < 2 or len(polygon) % 2:
        return None
    nums = [_num(v) for v in polygon]
    if any(v is None for v in nums):
        return None
    xs = [v / width for v in nums[0::2] if v is not None]
    ys = [v / height for v in nums[1::2] if v is not None]
    x0, x1, y0, y1 = _clamp(min(xs)), _clamp(max(xs)), _clamp(min(ys)), _clamp(max(ys))
    return OcrBox(x=x0, y=y0, w=x1 - x0, h=y1 - y0)


def convert(result: Any) -> OcrExtractResponse:
    """Map an `analyzeResult` body to the contract. Boxes are fractions of the first page; text is kept as returned."""
    pages = result.get("pages") if isinstance(result, dict) else None
    if not isinstance(pages, list) or not pages or not isinstance(pages[0], dict):
        raise unavailable()
    page = pages[0]
    width, height = _num(page.get("width")), _num(page.get("height"))
    raw = page.get("lines")
    if width is None or height is None or width <= 0 or height <= 0 or not isinstance(raw, list):
        raise unavailable()
    lines: list[OcrLineOut] = []
    over = False
    for item in raw:
        text = item.get("content") if isinstance(item, dict) else None
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_LINE_CHARS:
            continue
        try:
            text.encode("utf-8")
        except UnicodeEncodeError:
            continue
        box = to_box(item.get("polygon"), width, height)
        if box is None:
            raise unavailable()
        if len(lines) == MAX_LINES:
            over = True
            break
        lines.append(OcrLineOut(text=text, box=box))
    warnings = (["PAGES_TRUNCATED"] if len(pages) > 1 else []) + (["LINES_TRUNCATED"] if over else [])
    try:
        return OcrExtractResponse.model_validate({
            "schemaVersion": "1.0", "requestId": str(uuid.uuid4()), "engine": "azure-document-intelligence",
            "processingPlace": "external", "pageCount": len(pages), "pagesRead": 1,
            "lines": [ln.model_dump() for ln in lines], "warnings": warnings,
        })
    except ValidationError as exc:
        raise unavailable() from exc


class AzureDocIntel:
    name = "azure-document-intelligence"
    mode = "cloud"

    def __init__(self, endpoint: str, key: str, transport: httpx.AsyncBaseTransport | None = None, poll_seconds: float = POLL_SECONDS):
        self._endpoint = endpoint.rstrip("/")
        self._key = key
        self._transport = transport  # test seam (httpx.MockTransport)
        self._poll = poll_seconds

    def _same_origin(self, url: str) -> bool:
        return origin_of(url) is not None and origin_of(url) == origin_of(self._endpoint)

    @staticmethod
    def _fail_for(status: int) -> OcrFailure:
        if status in (401, 403):
            return unavailable(False)
        if status == 429:
            return quota()
        if status in (400, 413, 415):
            return unreadable()
        return unavailable()

    async def read(self, data: bytes, media_type: str, deadline: float) -> OcrExtractResponse:
        if origin_of(self._endpoint) is None:
            raise unavailable(False)
        headers = {"Ocp-Apim-Subscription-Key": self._key}
        url = f"{self._endpoint}/documentintelligence/documentModels/prebuilt-read:analyze?api-version={API_VERSION}"
        try:
            async with httpx.AsyncClient(transport=self._transport, follow_redirects=False) as client:
                sent = await client.post(url, content=data, headers={**headers, "Content-Type": media_type}, timeout=self._timeout(deadline))
                if sent.status_code != 202:
                    raise self._fail_for(sent.status_code)
                op = sent.headers.get("operation-location", "")
                if not self._same_origin(op):
                    raise unavailable()
                while True:
                    done = await client.get(op, headers=headers, timeout=self._timeout(deadline))
                    if done.status_code != 200:
                        raise self._fail_for(done.status_code)
                    body = done.json()
                    state = body.get("status") if isinstance(body, dict) else None
                    if state == "succeeded":
                        return convert(body.get("analyzeResult"))
                    if state not in ("notStarted", "running"):
                        raise unavailable()
                    if monotonic() + self._poll >= deadline:
                        raise timed_out()
                    await asyncio.sleep(self._poll)
        except httpx.TimeoutException as exc:
            raise timed_out() from exc
        except (httpx.HTTPError, ValueError) as exc:
            # Exception text can carry the URL or response details; never forward it.
            raise unavailable() from exc

    @staticmethod
    def _timeout(deadline: float) -> float:
        left = deadline - monotonic()
        if left <= 0:
            raise timed_out()
        return min(CALL_TIMEOUT_SECONDS, left)
