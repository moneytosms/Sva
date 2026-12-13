"""The only place a routed adapter is registered. Each factory takes an optional httpx transport for tests."""

from __future__ import annotations

from collections.abc import Callable

import httpx

from .adapters.compatible import CompatibleChat
from .adapters.gemini import GeminiChat
from .adapters.gemini_audio import GeminiStt, GeminiTts
from .adapters.groq import GroqChat
from .adapters.groq_stt import GroqStt
from .adapters.openrouter import OpenRouterChat
from .adapters.sarvam_batch import SarvamBatch
from .adapters.sarvam_chat import SarvamChat
from .types import ChatAdapter, RouteKind, SttAdapter, TtsAdapter

Transport = httpx.AsyncBaseTransport | None

CHAT: dict[RouteKind, Callable[[Transport], ChatAdapter]] = {
    "openai_compatible": CompatibleChat,
    "openrouter": OpenRouterChat,
    "groq": GroqChat,
    "gemini": GeminiChat,
    "sarvam": SarvamChat,
}
STT: dict[RouteKind, Callable[[Transport], SttAdapter]] = {
    "groq": GroqStt,
    "gemini": GeminiStt,
}
TTS: dict[RouteKind, Callable[[Transport], TtsAdapter]] = {
    "gemini": GeminiTts,
}

BATCH = {"sarvam_batch": SarvamBatch}
