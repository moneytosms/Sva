"""Multipart transcription. https://console.groq.com/docs/speech-to-text (checked 2026-12-13).
Direct file uploads are capped at 25 MB; never substitute a hosted URL.
"""

from __future__ import annotations

import asyncio
from uuid import uuid4

import httpx
from pydantic import BaseModel, ConfigDict, Field

from sva_contracts import Locale, SpeechWarning, TranscribeResponse, TranscriptSegment

from ..types import RoutedFailure, RouteSecret
from .compatible import ProbeFailure, _safe_destination

_MAX_BYTES = 25_000_000
_FORMATS = {
    "audio/wav": "wav", "audio/x-wav": "wav", "audio/mpeg": "mp3", "audio/mp3": "mp3",
    "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/ogg": "ogg", "audio/webm": "webm", "audio/flac": "flac",
}
_LOCALES: dict[str, Locale] = {
    "english": "en-IN", "en": "en-IN", "hindi": "hi-IN", "hi": "hi-IN", "malayalam": "ml-IN", "ml": "ml-IN",
}


class _Segment(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, hide_input_in_errors=True)
    text: str
    start: float = Field(ge=0)
    end: float = Field(ge=0)


class _Transcript(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, hide_input_in_errors=True)
    language: str | None = None
    duration: float | None = Field(default=None, ge=0)
    text: str
    segments: list[_Segment] = Field(default_factory=list)


def _parse(response: httpx.Response) -> TranscribeResponse:
    try:
        data = _Transcript.model_validate_json(response.content)
        segments = [
            TranscriptSegment(
                id=str(uuid4()), text=s.text.strip(), startMs=round(s.start * 1000), endMs=round(s.end * 1000),
                speaker="unknown", attributionSource="none",
            )
            for s in data.segments if s.text.strip()
        ]
        if not segments and data.text.strip():
            segments.append(TranscriptSegment(
                id=str(uuid4()), text=data.text.strip(), startMs=None, endMs=None, speaker="unknown", attributionSource="none",
            ))
        return TranscribeResponse(
            schemaVersion="1.0", requestId=str(uuid4()), source="cloud",
            localeDetected=_LOCALES.get((data.language or "").lower()),
            durationMs=round(data.duration * 1000) if data.duration is not None else None,
            segments=segments, warnings=[] if segments else [SpeechWarning(code="POSSIBLE_SILENCE", segmentId=None)],
        )
    except (ValueError, OverflowError):
        raise RoutedFailure("SCHEMA_INVALID") from None


class GroqStt:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def transcribe(
        self, route: RouteSecret, audio: bytes, media_type: str, locale: Locale | None, timeout_s: float
    ) -> TranscribeResponse:
        if len(audio) > _MAX_BYTES:
            raise RoutedFailure("PAYLOAD_TOO_LARGE")
        if route.kind != "groq" or not route.model.strip():
            raise RoutedFailure("POLICY_BLOCKED")
        if not _safe_destination(route.baseUrl):
            raise ProbeFailure("PROVIDER_UNAVAILABLE", "destination_rejected")
        mime = media_type.partition(";")[0].strip().lower()
        if mime not in _FORMATS:
            raise RoutedFailure("SCHEMA_INVALID")
        fields = {"model": route.model, "response_format": "verbose_json"}
        if locale:
            fields["language"] = locale.split("-")[0]
        try:
            async with asyncio.timeout(timeout_s), httpx.AsyncClient(
                transport=self._transport, timeout=timeout_s, follow_redirects=False, trust_env=False
            ) as client:
                response = await client.post(
                    route.baseUrl.rstrip("/") + "/audio/transcriptions",
                    headers={"Authorization": f"Bearer {route.key}"}, data=fields,
                    files={"file": (f"audio.{_FORMATS[mime]}", audio, mime)},
                )
        except (TimeoutError, httpx.TimeoutException):
            raise RoutedFailure("PROVIDER_TIMEOUT") from None
        except (httpx.HTTPError, httpx.InvalidURL, ValueError):
            raise RoutedFailure("PROVIDER_UNAVAILABLE") from None
        if response.status_code in (401, 403):
            raise ProbeFailure("PROVIDER_UNAVAILABLE", "auth_failed")
        if response.status_code == 413:
            raise RoutedFailure("PAYLOAD_TOO_LARGE")
        if response.status_code != 200:
            raise RoutedFailure("PROVIDER_UNAVAILABLE")
        return _parse(response)
