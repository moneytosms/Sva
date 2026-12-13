"""Synthetic Sarvam completions only. No speech or live provider calls."""

import asyncio
import json
from pathlib import Path

import httpx
import pytest

from app.routed.registry import CHAT
from app.routed.types import RoutedFailure, RouteSecret
from app.routed_intent import RESULT, SCHEMA, SYSTEM

CASES = json.loads((Path(__file__).parent / "fixtures/sarvam_chat/intent.json").read_text())
ROUTE = RouteSecret(
    routeId="test", version=1, kind="sarvam", baseUrl="https://api.sarvam.ai/v2",
    model="sarvam-105b", upstream=None, key="synthetic-chat-only",
)


def call(handle, user="synthetic", route=ROUTE):
    adapter = CHAT["sarvam"](httpx.MockTransport(handle))
    return asyncio.run(adapter.complete_json(route, SYSTEM, user, SCHEMA, 3))


@pytest.mark.parametrize("case", ["ml", "hi", "mixed"])
def test_intent_uses_only_route_key_and_schema(case, monkeypatch, caplog):
    monkeypatch.setenv("SARVAM_API_KEY", "synthetic-speech-only")
    fixture = CASES[case]
    requests = []

    def handle(request):
        requests.append(request)
        return httpx.Response(200, json=fixture["response"])

    raw = call(handle, fixture["utterance"])
    assert RESULT.validate_python(raw, strict=True).intent == "QUERY_TODAY"
    [request] = requests
    assert request.method == "POST"
    assert request.url == "https://api.sarvam.ai/v2/chat/completions"
    assert request.headers["authorization"] == f"Bearer {ROUTE.key}"
    assert "synthetic-speech-only" not in str(request.headers.raw)
    assert "synthetic-speech-only" not in request.content.decode()
    body = json.loads(request.content)
    assert body["model"] == ROUTE.model
    assert body["messages"] == [{"role": "system", "content": SYSTEM}, {"role": "user", "content": fixture["utterance"]}]
    assert body["response_format"] == {"type": "json_schema", "json_schema": {"name": "sva", "strict": True, "schema": SCHEMA}}
    assert not {"tools", "functions", "tool_choice"} & body.keys()
    assert fixture["utterance"] not in caplog.text
    assert ROUTE.key not in caplog.text


@pytest.mark.parametrize("message", [
    {"content": "not JSON"}, {"content": "[]"}, {"content": None},
    {"content": "{}", "tool_calls": [{"name": "synthetic"}]},
    {"content": "{}", "function_call": {"name": "synthetic"}},
])
def test_malformed_or_executable_reply_is_rejected(message):
    def handle(request):
        return httpx.Response(200, json={"choices": [{"message": message}]})

    with pytest.raises(RoutedFailure, match="^SCHEMA_INVALID$"):
        call(handle)


@pytest.mark.parametrize("change", [
    {"kind": "groq"}, {"model": "sarvam-m"}, {"model": "glm5.3"},
    {"baseUrl": "https://api.sarvam.ai.example.test/v2"}, {"baseUrl": "https://api.sarvam.ai/speech-to-text"},
    {"key": ""}, {"upstream": "other"},
])
def test_rejects_wrong_route_before_transfer(change):
    with pytest.raises(RoutedFailure, match="^POLICY_BLOCKED$"):
        call(lambda _: pytest.fail("unexpected transfer"), route=ROUTE.model_copy(update=change))


@pytest.mark.parametrize("status", [307, 403, 429, 503, None])
def test_no_redirect_retry_or_fallback(status):
    requests = []

    def handle(request):
        requests.append(request)
        if status is None:
            raise httpx.ReadTimeout("synthetic error")
        return httpx.Response(status, headers={"Location": "https://other.test"}, text="synthetic error")

    with pytest.raises(RoutedFailure) as failure:
        call(handle)
    assert failure.value.code == ("PROVIDER_TIMEOUT" if status is None else "PROVIDER_UNAVAILABLE")
    assert len(requests) == 1
