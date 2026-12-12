import asyncio
import json
import logging
import uuid

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import config
from app.main import create_app, error
from app.probe import UTTERANCE, add_probe_route
from app.routed.catalogue import CatalogueClient
from app.routed.types import RoutedFailure

ROUTE = "11111111-1111-4111-8111-111111111111"
TOKEN = "synthetic-internal-token"
KEY = "synthetic-route-key"
AUTH = {"Authorization": f"Bearer {TOKEN}"}
ASK = {"routeId": ROUTE, "version": 1}
VALID = {
    "schemaVersion": "1.0",
    "requestId": str(uuid.UUID(int=1, version=4)),
    "result": {"intent": "QUERY_NEXT_APPOINTMENT", "slots": {}, "clarification": None},
}


class World:
    """One transport for both the account server and the provider."""

    def __init__(self, content: object = VALID, capability: str = "intent", availability: str = "disabled",
                 provider: httpx.Response | None = None):
        self.sent: list[httpx.Request] = []
        self.provider = provider or httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(content)}}]})
        self.payload = {
            "catalogue": {"schemaVersion": "1.0", "catalogueVersion": 1, "routes": [{
                "routeId": ROUTE, "version": 1, "capability": capability, "label": "Test route",
                "processors": [{"name": "Test", "role": "model_provider", "region": None}],
                "locales": ["en-IN"], "maxPayloadBytes": 1000, "timeoutMs": 5000,
                "retention": "none", "training": "no", "availability": availability,
            }]},
            "secrets": [{"routeId": ROUTE, "version": 1, "kind": "openai_compatible",
                         "baseUrl": "https://provider.test/v1", "model": "test-model", "upstream": None, "key": KEY}],
        }

    def handle(self, request: httpx.Request) -> httpx.Response:
        if request.url.host == "server":
            return httpx.Response(200, json=self.payload)
        self.sent.append(request)
        return self.provider


def settings(**over: object) -> config.Settings:
    values: dict[str, object] = {
        "stt_provider": "local", "tts_provider": "local", "extraction_provider": "rules", "allow_external": True,
        "whisper_model_dir": "/nonexistent", "account_origin": "http://server:3000", "internal_token": TOKEN,
    }
    return config.Settings(**{**values, **over})  # type: ignore[arg-type]


def client(world: World, **over: object) -> TestClient:
    app = FastAPI()
    add_probe_route(app, settings(**over), error, httpx.MockTransport(world.handle))
    return TestClient(app)


def probe(world: World, body: object = ASK, **over: object) -> dict[str, object]:
    response = client(world, **over).post("/v1/routes/probe", json=body, headers=AUTH)
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    result = response.json()
    assert set(result) == {"ok", "latencyMs", "code"} and result["latencyMs"] >= 0
    return result


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": TOKEN}])
def test_probe_without_the_token_is_404(headers: dict[str, str]):
    world = World()
    response = client(world).post("/v1/routes/probe", json=ASK, headers=headers)
    assert response.status_code == 404 and world.sent == []


def test_unset_token_is_404():
    response = client(World(), internal_token="").post("/v1/routes/probe", json=ASK, headers={"Authorization": "Bearer "})
    assert response.status_code == 404


def test_app_mounts_the_probe():
    api = TestClient(create_app(settings()))
    assert api.post("/v1/routes/probe", json=ASK).status_code == 404
    assert api.post("/v1/routes/probe", content=b"{", headers=AUTH).status_code == 422


@pytest.mark.parametrize("body", [
    {**ASK, "text": "caller supplied"}, {"routeId": ROUTE}, {"routeId": "x", "version": 1},
    {"routeId": ROUTE, "version": "1"}, {"routeId": ROUTE, "version": 0}, [], {"routeId": "a" * 2000, "version": 1},
])
def test_only_route_and_version_are_accepted(body: object):
    world = World()
    response = client(world).post("/v1/routes/probe", json=body, headers=AUTH)
    assert response.status_code == 422 and world.sent == []


def test_disabled_route_with_a_valid_reply_is_ok(caplog: pytest.LogCaptureFixture):
    world = World()
    with caplog.at_level(logging.DEBUG):
        result = probe(world)
    assert (result["ok"], result["code"]) == (True, "ok")
    sent = json.loads(world.sent[0].content)
    assert sent["messages"][1] == {"role": "user", "content": UTTERANCE}
    assert UTTERANCE == "When is my next appointment?"
    assert not {"tools", "functions", "tool_choice"} & set(sent)
    schema = json.dumps(sent["response_format"]["json_schema"]["schema"])
    # Strict structured output accepts anyOf, not oneOf or discriminator.
    assert '"anyOf"' in schema and '"oneOf"' not in schema and '"discriminator"' not in schema
    assert KEY not in caplog.text and TOKEN not in caplog.text and UTTERANCE not in caplog.text


@pytest.mark.parametrize(("world", "code"), [
    (World(content={"schemaVersion": "1.0"}), "schema_invalid"),
    (World(content={**VALID, "extra": True}), "schema_invalid"),
    (World(provider=httpx.Response(401)), "auth_failed"),
    (World(provider=httpx.Response(503)), "provider_unavailable"),
    (World(capability="tts"), "unsupported_capability"),
])
def test_failures_report_a_code(world: World, code: str):
    result = probe(world)
    assert (result["ok"], result["code"]) == (False, code)


def test_stale_version_reports_a_code():
    assert probe(World(), {"routeId": ROUTE, "version": 2})["code"] == "stale_route"


def test_operator_switch_blocks_the_call():
    world = World()
    assert probe(world, allow_external=False)["code"] == "external_disabled"
    assert world.sent == []


def test_normal_calls_still_reject_a_disabled_route():
    world = World()
    catalogue = CatalogueClient("http://server:3000", TOKEN, httpx.MockTransport(world.handle))
    with pytest.raises(RoutedFailure) as caught:
        asyncio.run(catalogue.route(ROUTE, 1))
    assert caught.value.code == "ROUTE_UNAVAILABLE"
    assert asyncio.run(catalogue.route(ROUTE, 1, probe=True))[1].key == KEY
