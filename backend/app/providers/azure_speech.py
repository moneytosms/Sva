"""Opt-in Azure Speech (REST, no SDK). Only reached after the request's external-processing consent."""

from __future__ import annotations

import re
import uuid
from time import monotonic
from typing import Literal
from xml.sax.saxutils import escape

import httpx
import numpy as np
from numpy.typing import NDArray

from sva_contracts import SCHEMA_VERSION, Locale, TranscribeResponse, TranscriptSegment

from .espeak import clean_text
from .sarvam import MAX_TTS_WAV_BYTES, TTS_TIMEOUT_SECONDS, _unavailable, _wav16
from .whisper import SAMPLE_RATE, SpeechFailure, decode_audio, timed_out

# Verified 2026-12-10 against learn.microsoft.com "Speech to text REST API for short audio",
# "Text to speech REST API" and "Language and voice support". Re-check when Microsoft renames a voice.
STT_HOST = "{region}.stt.speech.microsoft.com"
STT_PATH = "/speech/recognition/conversation/cognitiveservices/v1"
TTS_HOST = "{region}.tts.speech.microsoft.com"
TTS_PATH = "/cognitiveservices/v1"
STT_CONTENT_TYPE = "audio/wav; codecs=audio/pcm; samplerate=16000"
TTS_OUTPUT_FORMAT = "riff-24khz-16bit-mono-pcm"
USER_AGENT = "sva"
# Short-audio REST accepts at most 60 s; 55 s leaves headroom.
CHUNK_SAMPLES = 55 * SAMPLE_RATE
VOICES: dict[str, str] = {"en-IN": "en-IN-NeerjaNeural", "ml-IN": "ml-IN-SobhanaNeural", "hi-IN": "hi-IN-SwaraNeural"}
_REGION = re.compile(r"[a-z0-9]{2,40}")
_EMPTY_STATUSES = {"NoMatch", "InitialSilenceTimeout", "BabbleTimeout"}
_QUOTES = {'"': "&quot;", "'": "&apos;"}


def valid_region(region: str) -> bool:
    return _REGION.fullmatch(region) is not None


def _region(region: str) -> str:
    # The region becomes part of a host name, so anything but a plain label is refused.
    if not valid_region(region):
        raise ValueError("invalid region")
    return region


def _status_failure(status: int) -> SpeechFailure:
    # F0 stops serving (403 or 429) after its free quota; treat it as an outage so local speech answers.
    return _unavailable(status == 429 or status >= 500)


class AzureSTT:
    name: Literal["azure"] = "azure"
    mode: Literal["cloud"] = "cloud"

    def __init__(self, api_key: str, region: str, transport: httpx.AsyncBaseTransport | None = None):
        self._api_key = api_key
        self._url = f"https://{STT_HOST.format(region=_region(region))}{STT_PATH}"
        self._transport = transport  # test seam (httpx.MockTransport)

    def __repr__(self) -> str:
        return "AzureSTT()"

    async def transcribe(
        self, audio: bytes, media_type: str, max_seconds: int, locale_hint: Locale | None, deadline: float
    ) -> TranscribeResponse:
        if locale_hint is None:
            # Short-audio REST has no language detection; local speech detects, so let it answer.
            raise _unavailable(False)
        samples = decode_audio(audio, media_type, max_seconds, deadline)
        segments: list[TranscriptSegment] = []
        async with httpx.AsyncClient(transport=self._transport) as client:
            for offset in range(0, len(samples), CHUNK_SAMPLES):
                chunk = samples[offset:offset + CHUNK_SAMPLES]
                text = await self._post(client, chunk, locale_hint, deadline)
                if text.strip():
                    segments.append(TranscriptSegment(
                        id=str(uuid.uuid4()), text=text, startMs=round(offset * 1000 / SAMPLE_RATE),
                        endMs=round((offset + len(chunk)) * 1000 / SAMPLE_RATE), speaker="unknown", attributionSource="none",
                    ))
        if not segments:
            raise SpeechFailure("NO_SPEECH", "No clear speech was found. Try recording again or enter the transcript.", 422)
        return TranscribeResponse(
            schemaVersion=SCHEMA_VERSION, requestId=str(uuid.uuid4()), source="cloud", localeDetected=None,
            durationMs=round(len(samples) * 1000 / SAMPLE_RATE), segments=segments, warnings=[],
        )

    async def _post(self, client: httpx.AsyncClient, chunk: NDArray[np.float32], locale: Locale, deadline: float) -> str:
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise timed_out()
        headers = {"Ocp-Apim-Subscription-Key": self._api_key, "Content-Type": STT_CONTENT_TYPE, "Accept": "application/json"}
        try:
            response = await client.post(self._url, params={"language": locale, "format": "simple"}, headers=headers,
                                         content=_wav16(chunk), timeout=remaining)
        except httpx.TimeoutException as exc:
            raise timed_out() from exc
        except httpx.HTTPError as exc:
            raise _unavailable(True) from exc
        if response.status_code != 200:
            raise _status_failure(response.status_code)
        try:
            body = response.json()
            status = body["RecognitionStatus"]
        except (ValueError, KeyError, TypeError) as exc:
            raise _unavailable(True) from exc
        if status in _EMPTY_STATUSES:
            return ""
        text = body.get("DisplayText")
        if status != "Success" or not isinstance(text, str):
            raise _unavailable(True)
        return text


class AzureTTS:
    """Opt-in Azure neural voice. Callers must check the per-request consent header before using it."""

    def __init__(self, api_key: str, region: str, transport: httpx.AsyncBaseTransport | None = None):
        self._api_key = api_key
        self._url = f"https://{TTS_HOST.format(region=_region(region))}{TTS_PATH}"
        self._transport = transport  # test seam (httpx.MockTransport)

    def __repr__(self) -> str:
        return "AzureTTS()"

    async def synthesize(self, text: str, locale: Locale) -> bytes:
        voice = VOICES.get(locale)
        spoken = clean_text(text)
        if voice is None:
            raise SpeechFailure("UNSUPPORTED_LOCALE", "This language is not supported for speech.", 422)
        if not spoken:
            raise SpeechFailure("INVALID_INPUT", "There is no text to speak.", 422)
        # Fixed template: only the escaped text and the locale-selected voice vary.
        ssml = f"<speak version='1.0' xml:lang='{locale}'><voice xml:lang='{locale}' name='{voice}'>{escape(spoken, _QUOTES)}</voice></speak>"
        headers = {
            "Ocp-Apim-Subscription-Key": self._api_key, "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": TTS_OUTPUT_FORMAT, "User-Agent": USER_AGENT,
        }
        try:
            async with httpx.AsyncClient(transport=self._transport, timeout=TTS_TIMEOUT_SECONDS) as client:
                response = await client.post(self._url, headers=headers, content=ssml.encode("utf-8"))
        except httpx.HTTPError as exc:
            raise _unavailable(True) from exc
        if response.status_code != 200:
            raise _status_failure(response.status_code)
        audio = response.content
        if len(audio) > MAX_TTS_WAV_BYTES or audio[:4] != b"RIFF" or audio[8:12] != b"WAVE":
            raise _unavailable(True)
        return audio
