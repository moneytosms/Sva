"""Must keep passing as adapters are implemented: only classes still marked `stub` are expected to refuse."""

import asyncio
from collections.abc import Coroutine
from typing import get_args

import pytest

from app.routed.registry import CHAT, STT, TTS
from app.routed.types import (
    ChatAdapter,
    RoutedFailure,
    RouteKind,
    RouteSecret,
    SttAdapter,
    TtsAdapter,
)

ROUTE = RouteSecret(
    routeId="11111111-1111-4111-8111-111111111111", version=1, kind="groq",
    baseUrl="https://provider.test/v1", model="test-model", upstream=None, key="synthetic-route-key",
)


def test_every_kind_has_a_chat_adapter():
    assert set(CHAT) == set(get_args(RouteKind))
    assert {"groq", "gemini"} <= set(STT)
    assert "gemini" in TTS


def test_every_entry_implements_its_protocol():
    assert all(isinstance(make(None), ChatAdapter) for make in CHAT.values())
    assert all(isinstance(make(None), SttAdapter) for make in STT.values())
    assert all(isinstance(make(None), TtsAdapter) for make in TTS.values())


def test_stubs_refuse():
    calls: list[Coroutine[object, object, object]] = []
    for make_chat in CHAT.values():
        chat = make_chat(None)
        if getattr(chat, "stub", False):
            calls.append(chat.complete_json(ROUTE, "system", "user", {}, 1.0))
    for make_stt in STT.values():
        stt = make_stt(None)
        if getattr(stt, "stub", False):
            calls.append(stt.transcribe(ROUTE, b"", "audio/wav", None, 1.0))
    for make_tts in TTS.values():
        tts = make_tts(None)
        if getattr(tts, "stub", False):
            calls.append(tts.synthesize(ROUTE, "text", "en-IN", 1.0))
    for call in calls:
        with pytest.raises(RoutedFailure) as failure:
            asyncio.run(call)
        assert failure.value.code == "ROUTE_UNAVAILABLE"
