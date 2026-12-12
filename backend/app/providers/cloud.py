"""The one active opt-in cloud speech provider. Never a silent fallback and never built without the server flag."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Protocol

import httpx

from sva_contracts import Locale, TranscribeResponse

from ..config import Settings
from .azure_speech import AzureSTT, AzureTTS, valid_region
from .sarvam import SarvamSTT, SarvamTTS

CloudName = Literal["sarvam", "azure"]


class CloudSpeech(Protocol):
    @property
    def name(self) -> CloudName: ...

    async def transcribe(
        self, audio: bytes, media_type: str, max_seconds: int, locale_hint: Locale | None, deadline: float
    ) -> TranscribeResponse: ...

    async def synthesize(self, text: str, locale: Locale) -> bytes: ...


@dataclass(frozen=True)
class _Cloud:
    name: CloudName
    stt: SarvamSTT | AzureSTT
    tts: SarvamTTS | AzureTTS

    async def transcribe(
        self, audio: bytes, media_type: str, max_seconds: int, locale_hint: Locale | None, deadline: float
    ) -> TranscribeResponse:
        return await self.stt.transcribe(audio, media_type, max_seconds, locale_hint, deadline)

    async def synthesize(self, text: str, locale: Locale) -> bytes:
        return await self.tts.synthesize(text, locale)


def _azure_ready(s: Settings) -> bool:
    return bool(s.azure_speech_key) and valid_region(s.azure_speech_region)


def active_provider(s: Settings) -> CloudName | None:
    """The provider the UI may name: configured and enabled. Users never bring their own key."""
    if not s.allow_external:
        return None
    if s.cloud_speech_provider == "azure":
        return "azure" if _azure_ready(s) else None
    if s.cloud_speech_provider == "sarvam" and s.sarvam_api_key:
        return "sarvam"
    return None


def build_cloud(s: Settings, transport: httpx.AsyncBaseTransport | None = None) -> CloudSpeech | None:
    if not s.allow_external:
        return None
    if s.cloud_speech_provider == "azure":
        if not _azure_ready(s):
            return None
        return _Cloud("azure", AzureSTT(s.azure_speech_key, s.azure_speech_region, transport),
                      AzureTTS(s.azure_speech_key, s.azure_speech_region, transport))
    if s.cloud_speech_provider == "sarvam":
        if not s.sarvam_api_key:
            return None
        return _Cloud("sarvam", SarvamSTT(s.sarvam_api_key, transport), SarvamTTS(s.sarvam_api_key, transport))
    return None
