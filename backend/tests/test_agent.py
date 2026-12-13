import json
import logging

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.agent import add_agent
from app.config import Settings
from app.routed.adapters import tools_chat


@pytest.fixture
def harness(monkeypatch):
    app = FastAPI()
    settings = Settings("local", "local", "rules", True, "/models", sarvam_api_key="test-key")
    calls = []
    state = {"message": {"content": "Here are your medicines."}, "timeout": False}

    def upstream(request):
        calls.append(json.loads(request.content))
        if state["timeout"]:
            raise httpx.ReadTimeout("synthetic private text")
        return httpx.Response(200, json={"choices": [{"message": state["message"]}]})

    original = tools_chat.complete_tools

    async def complete(*args):
        return await original(*args, transport=httpx.MockTransport(upstream))

    monkeypatch.setattr("app.agent.complete_tools", complete)
    add_agent(app, settings)
    return TestClient(app), calls, state


def send(client, text="What medicines do I take?", consent=True, messages=None):
    return client.post("/v1/agent/turn", headers={"x-sva-external-consent": "true" if consent else "false"},
                       json={"locale": "en", "messages": messages or [{"role": "user", "content": text}],
                             "tools": ["read_medicines"]})


def call(name):
    return {"id": "call-1", "type": "function", "function": {"name": name, "arguments": "{}"}}


def test_reply_cache_and_consent(harness):
    client, calls, _ = harness
    assert send(client, consent=False).json() == {"kind": "unavailable", "reason": "consent"}
    assert send(client).json() == {"kind": "reply", "text": "Here are your medicines."}
    assert send(client).json() == {"kind": "reply", "text": "Here are your medicines."}
    assert len(calls) == 1
    assert calls[0]["tool_choice"] == "auto" and calls[0]["parallel_tool_calls"] is False
    assert send(client).headers["cache-control"] == "no-store"


def test_tool_calls_truncated_and_invalid_rejected(harness):
    client, calls, state = harness
    state["message"] = {"tool_calls": [call("read_medicines"), call("read_today")]}
    assert send(client).json() == {"kind": "tool_calls", "calls": [{"id": "call-1", "name": "read_medicines", "args": {}}]}
    state["message"] = {"tool_calls": [call("read_today")]}
    assert send(client, text="another question").json() == {"kind": "reply", "text": "I could not do that, please try again"}
    assert len(calls) == 2


def test_urgent_before_consent_and_timeout(harness):
    client, calls, state = harness
    assert send(client, text="I cannot breathe", consent=False).json() == {"kind": "urgent"}
    assert calls == []
    state["timeout"] = True
    assert send(client).json() == {"kind": "unavailable", "reason": "timeout"}


def test_no_private_content_in_logs(harness, caplog, capfd):
    client, _, state = harness
    caplog.set_level(logging.DEBUG)
    state["timeout"] = True
    assert send(client, text="synthetic private text").json()["reason"] == "timeout"
    out, err = capfd.readouterr()
    assert "synthetic private text" not in out + err + caplog.text


def test_compatible_rejects_remote():
    app = FastAPI()
    settings = Settings("local", "local", "rules", True, "/models", agent_provider="compatible", agent_base_url="https://example.com/v1")
    with pytest.raises(ValueError):
        add_agent(app, settings)


def test_rate_limit_per_client(harness, monkeypatch):
    client, calls, _ = harness
    monkeypatch.setattr("app.agent.RATE_LIMIT", 2)
    def ask(text, ip):
        return client.post("/v1/agent/turn", headers={"x-sva-external-consent": "true", "x-forwarded-for": ip},
                           json={"locale": "en", "messages": [{"role": "user", "content": text}], "tools": ["read_medicines"]})
    assert ask("one", "10.0.0.1").status_code == 200
    assert ask("two", "10.0.0.1").status_code == 200
    limited = ask("three", "10.0.0.1")
    assert limited.status_code == 429 and limited.json() == {"kind": "unavailable", "reason": "provider"}
    assert ask("one", "10.0.0.1").status_code == 200  # cached answers stay free
    assert ask("three", "10.0.0.2").status_code == 200
    assert len(calls) == 3


def test_out_of_credits(harness, monkeypatch):
    client, _, _ = harness
    original = tools_chat.complete_tools

    async def broke(*args):
        return await original(*args, transport=httpx.MockTransport(lambda r: httpx.Response(
            402, json={"error": {"code": "insufficient_quota_error", "message": "No credits available."}})))

    monkeypatch.setattr("app.agent.complete_tools", broke)
    assert send(client, "anything new").json() == {"kind": "unavailable", "reason": "credits"}
