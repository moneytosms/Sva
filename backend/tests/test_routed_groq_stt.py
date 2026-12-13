import asyncio

import httpx
import pytest

from app.routed.adapters.groq_stt import GroqStt
from app.routed.types import RoutedFailure, RouteSecret


def call(requests, response, status=200, audio=b"sample"):
    def handle(request):
        requests.append(request)
        return httpx.Response(status, json=response)

    route = RouteSecret(routeId="test", version=1, kind="groq", baseUrl="https://provider.test/v1",
                        model="whisper-large-v3", upstream=None, key="synthetic")
    adapter = GroqStt(httpx.MockTransport(handle))
    return asyncio.run(adapter.transcribe(route, audio, "audio/wav", "ml-IN", 3))


def test_transcribe():
    requests = []
    result = call(requests, {"language": "malayalam", "duration": 2.5, "text": "example",
                             "segments": [{"start": 0.25, "end": 2.1, "text": "example", "speaker": "patient"}]})
    request, = requests
    assert request.url == "https://provider.test/v1/audio/transcriptions"
    assert request.method == "POST"
    assert request.headers["content-type"].startswith("multipart/form-data")
    for name, value in [("model", "whisper-large-v3"), ("response_format", "verbose_json"), ("language", "ml")]:
        assert f'name="{name}"\r\n\r\n{value}\r\n'.encode() in request.content
    assert b'name="file"' in request.content and b"sample" in request.content
    assert result.durationMs == 2500 and result.localeDetected == "ml-IN"
    segment, = result.segments
    assert (segment.startMs, segment.endMs, segment.text) == (250, 2100, "example")
    assert (segment.speaker, segment.attributionSource) == ("unknown", "none")


def test_empty():
    result = call([], {"text": "", "segments": []})
    assert result.segments == [] and result.warnings[0].code == "POSSIBLE_SILENCE"


def test_size():
    requests = []
    with pytest.raises(RoutedFailure, match="PAYLOAD_TOO_LARGE"):
        call(requests, {}, audio=bytes(25_000_001))
    assert not requests


@pytest.mark.parametrize(("status", "code"), [(429, "PROVIDER_UNAVAILABLE"), (200, "SCHEMA_INVALID"),
                                               (307, "PROVIDER_UNAVAILABLE")])
def test_no_retry(status, code):
    requests = []
    with pytest.raises(RoutedFailure, match=code):
        call(requests, {"segments": [{"text": "example", "start": 2, "end": 1}]}, status)
    assert len(requests) == 1
