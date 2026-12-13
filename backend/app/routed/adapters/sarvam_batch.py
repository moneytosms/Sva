"""One file per Sarvam job. API reviewed 2026-12-13:
https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/batch-api
https://docs.sarvam.ai/api-reference/speech-to-text/stt/job/download
No documented cancellation or deletion operation. Do not fabricate one.
"""

from __future__ import annotations

import json
import re
from collections.abc import Awaitable, Callable
from typing import Any
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from pydantic import BaseModel, ConfigDict, Field

from sva_contracts import (
    Locale,
    TranscribeJobStatus,
    TranscribeResponse,
    TranscribeTurn,
    TranscriptSegment,
)

from ..types import RoutedFailure, RouteSecret
from .compatible import _safe_destination

Guard = Callable[[], Awaitable[None]]
JOB_ID = r"[a-zA-Z0-9_-]{1,120}"
_EXTENSIONS = {"audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/webm": "webm",
               "audio/mp4": "mp4", "audio/m4a": "m4a", "audio/x-m4a": "m4a", "audio/mpeg": "mp3", "audio/flac": "flac"}


class _Entry(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, hide_input_in_errors=True)
    transcript: str = Field(min_length=1, max_length=5000)
    start_time_seconds: float = Field(ge=0, le=7200)
    end_time_seconds: float = Field(ge=0, le=7200)
    speaker_id: str = Field(min_length=1, max_length=100)


def _result(data: dict[str, Any]) -> TranscribeJobStatus:
    labels: dict[str, int] = {}
    turns: list[TranscribeTurn] = []
    segments: list[TranscriptSegment] = []
    entries = data["diarized_transcript"]["entries"]
    if not isinstance(entries, list) or not entries or len(entries) > 20000:
        raise RoutedFailure("SCHEMA_INVALID")
    for row in entries:
        entry = _Entry.model_validate(row)
        segment = TranscriptSegment(
            id=str(uuid4()), speaker="unknown", attributionSource="none", text=entry.transcript.strip(),
            startMs=round(entry.start_time_seconds * 1000), endMs=round(entry.end_time_seconds * 1000),
        )
        segments.append(segment)
        turns.append(TranscribeTurn(segmentId=segment.id, turn=labels.setdefault(entry.speaker_id, len(labels))))
    language = data.get("language_code")
    transcript = TranscribeResponse(
        schemaVersion="1.0", requestId=str(uuid4()), source="cloud", durationMs=None, segments=segments, warnings=[],
        localeDetected=language if language in ("en-IN", "ml-IN", "hi-IN") else None,
    )
    return TranscribeJobStatus(schemaVersion="1.0", state="done", transcript=transcript, turns=turns, deletion="unknown")


class SarvamBatch:
    def __init__(self, route: RouteSecret, client: httpx.AsyncClient, guard: Guard):
        if route.kind != "sarvam" or not _safe_destination(route.baseUrl):
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        self.route, self.client, self.guard = route, client, guard
        self.base = route.baseUrl.rstrip("/") + "/speech-to-text/job/v1"

    async def _api(self, path: str, body: dict[str, object] | None = None) -> dict[str, Any]:
        await self.guard()
        response = await self.client.request(
            "GET" if body is None else "POST", self.base + path, json=body,
            headers={"api-subscription-key": self.route.key},
        )
        response.raise_for_status()
        data = response.json()
        if not isinstance(data, dict):
            raise RoutedFailure("SCHEMA_INVALID")
        return data

    async def create_job(self, locale: Locale | None) -> str:
        data = await self._api("", {"job_parameters": {
            "model": self.route.model, "mode": "transcribe", "with_diarization": True,
            "language_code": locale or "unknown", "timestamp_granularity": "segment",
        }})
        job = data["job_id"]
        if not isinstance(job, str) or not re.fullmatch(JOB_ID, job):
            raise RoutedFailure("SCHEMA_INVALID")
        return job

    async def _url(self, job: str, name: str, operation: str) -> str:
        data = await self._api(f"/{operation}-files", {"job_id": job, "files": [name]})
        url = data[f"{operation}_urls"][name]["file_url"]
        parsed = urlsplit(url)
        if (parsed.scheme != "https" or not re.fullmatch(r"[a-z0-9]{3,24}\.blob\.core\.windows\.net", parsed.netloc)
                or not parsed.query or parsed.fragment):
            raise RoutedFailure("PROVIDER_UNAVAILABLE")
        return url

    @staticmethod
    def filename(mime: str) -> str:
        if mime not in _EXTENSIONS:
            raise RoutedFailure("SCHEMA_INVALID")
        return "audio." + _EXTENSIONS[mime]

    async def upload(self, job: str, name: str, audio: bytes) -> None:
        url = await self._url(job, name, "upload")
        await self.guard()
        # Storage receives no provider API key, session headers or user filenames.
        response = await self.client.put(url, content=audio, headers={"x-ms-blob-type": "BlockBlob"})
        response.raise_for_status()

    async def start(self, job: str) -> None:
        await self._api(f"/{job}/start", {})

    async def status(self, job: str) -> TranscribeJobStatus:
        data = await self._api(f"/{job}/status")
        state = data["job_state"]
        if state == "Completed":
            detail, = data["job_details"]
            output, = detail["outputs"]
            return await self.fetch_result(job, output["file_name"])
        states = {"Accepted": "queued", "Pending": "queued", "Running": "running",
                  "Failed": "failed", "PartiallyCompleted": "failed", "Cancelled": "cancelled"}
        return TranscribeJobStatus.model_validate({
            "schemaVersion": "1.0", "state": states[state], "transcript": None, "turns": [], "deletion": "unknown",
        })

    async def fetch_result(self, job: str, name: str) -> TranscribeJobStatus:
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,120}\.json", name):
            raise RoutedFailure("SCHEMA_INVALID")
        url = await self._url(job, name, "download")
        await self.guard()
        async with self.client.stream("GET", url) as response:
            response.raise_for_status()
            payload = bytearray()
            async for chunk in response.aiter_bytes():
                if len(payload) + len(chunk) > 8 * 1024 * 1024:
                    raise RoutedFailure("SCHEMA_INVALID")
                payload.extend(chunk)
        await self.guard()
        return _result(json.loads(payload))

    async def cancel(self, job: str) -> bool:
        return False

    async def delete(self, job: str) -> bool:
        return False
