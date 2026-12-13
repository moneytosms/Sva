import asyncio
import base64
import inspect
import io
import json
import wave
from datetime import date

import httpx
import pytest

from app.routed.adapters import gemini_audio
from app.routed.adapters.gemini import RoutePolicy
from app.routed.adapters.gemini_audio import GeminiStt, GeminiTts
from app.routed.types import RoutedFailure, RouteSecret

ROUTE = RouteSecret(routeId="sample", version=1, kind="gemini", model="gemini-example",
                    baseUrl="https://provider.test/v1beta", key="synthetic", upstream=None)
GRANT = RoutePolicy("sample", 1, ROUTE.model, ROUTE.baseUrl, True, True, date(2026, 1, 1), True)


def transport(requests, part):
    def handle(request):
        requests.append(request)
        return httpx.Response(200, json={"candidates": [{"finishReason": "STOP", "content": {"parts": [part]}}]})
    return httpx.MockTransport(handle)


def test_blocked():
    requests = []
    mock = transport(requests, {})
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        asyncio.run(GeminiStt(mock).transcribe(ROUTE, b"sample", "audio/wav", None, 3))
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        asyncio.run(GeminiTts(mock).synthesize(ROUTE, "example", "en-IN", 3))
    assert not requests


def test_stt():
    requests = []
    adapter = GeminiStt(transport(requests, {"text": "example"}))
    result = asyncio.run(adapter.transcribe(ROUTE, b"sample", "audio/wav", "hi-IN", 3, route_policy=GRANT))
    segment, = result.segments
    assert (segment.text, segment.speaker, segment.attributionSource) == ("example", "unknown", "none")
    assert result.localeDetected is None
    prompt, audio = json.loads(requests[0].content)["contents"][0]["parts"]
    assert "transcribe" in prompt["text"].lower()
    assert base64.b64decode(audio["inlineData"]["data"]) == b"sample"


def test_tts():
    requests = []
    part = {"inlineData": {"mimeType": "audio/L16;codec=pcm;rate=24000", "data": "AQIDBA=="}}
    adapter = GeminiTts(transport(requests, part))
    text = "exact text.  "
    wav = asyncio.run(adapter.synthesize(ROUTE, text, "en-IN", 3, route_policy=GRANT))
    body = json.loads(requests[0].content)
    assert body["contents"][0]["parts"] == [{"text": text}]
    assert body["generationConfig"]["responseModalities"] == ["AUDIO"]
    assert not {"tools", "functions", "tool_choice"} & body.keys()
    with wave.open(io.BytesIO(wav)) as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (24000, 1, 2)
        assert f.readframes(2) == bytes([1, 2, 3, 4])


@pytest.mark.parametrize("part", [{"text": "example"}, {"inlineData": {"mimeType": "text/plain", "data": "AQI="}},
                                 {"inlineData": {"mimeType": "audio/L16;rate=24000", "data": "!"}}])
def test_reject_non_audio(part):
    adapter = GeminiTts(transport([], part))
    with pytest.raises(RoutedFailure, match="SCHEMA_INVALID"):
        asyncio.run(adapter.synthesize(ROUTE, "example", "en-IN", 3, route_policy=GRANT))


def test_no_stream_endpoint():
    source = inspect.getsource(gemini_audio).lower()
    assert "live" not in source and "bidi" not in source
