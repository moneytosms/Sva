import asyncio
import json
import logging

import httpx
import pytest

from app import config
from app.routed.catalogue import CatalogueClient
from app.routed.types import RoutedFailure, RouteSecret

ROUTE = "11111111-1111-4111-8111-111111111111"
OTHER = "22222222-2222-4222-8222-222222222222"
ORIGIN = "http://server:3000"
TOKEN = "synthetic-internal-token"
KEY = "synthetic-route-key"


def body(version: int = 1, availability: str = "available") -> dict[str, object]:
    return {
        "catalogue": {
            "schemaVersion": "1.0",
            "catalogueVersion": 1,
            "routes": [{
                "routeId": ROUTE, "version": version, "capability": "intent", "label": "Test route",
                "processors": [{"name": "Test", "role": "model_provider", "region": None}],
                "locales": ["en-IN"], "maxPayloadBytes": 1000, "timeoutMs": 5000,
                "retention": "none", "training": "no", "availability": availability,
            }],
        },
        "secrets": [{
            "routeId": ROUTE, "version": version, "kind": "groq", "baseUrl": "https://provider.test/v1",
            "model": "test-model", "upstream": None, "key": KEY,
        }],
    }


class Server:
    def __init__(self, response: httpx.Response | None = None, **kwargs: object):
        self.requests: list[httpx.Request] = []
        self.response = response
        self.payload = body(**kwargs)  # type: ignore[arg-type]
        self.now = 0.0

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.response or httpx.Response(200, json=self.payload)

    def client(self, origin: str = ORIGIN, token: str = TOKEN) -> CatalogueClient:
        return CatalogueClient(origin, token, httpx.MockTransport(self.handle), lambda: self.now)


def code(client: CatalogueClient, route_id: str = ROUTE, version: int = 1) -> str:
    with pytest.raises(RoutedFailure) as failure:
        asyncio.run(client.route(route_id, version))
    return failure.value.code


def test_fetch_sends_bearer_token_and_returns_route_and_secret():
    server = Server()
    route, secret = asyncio.run(server.client().route(ROUTE, 1))
    assert (route.routeId, secret.key) == (ROUTE, KEY)
    assert str(server.requests[0].url) == f"{ORIGIN}/internal/v1/provider-catalogue"
    assert server.requests[0].headers["authorization"] == f"Bearer {TOKEN}"


def test_version_mismatch_is_stale():
    assert code(Server(version=2).client()) == "STALE_ROUTE"


@pytest.mark.parametrize("availability", ["disabled", "budget_exhausted", "policy_blocked"])
def test_unavailable_route(availability: str):
    assert code(Server(availability=availability).client()) == "ROUTE_UNAVAILABLE"


def test_unknown_route_or_missing_secret_is_unavailable():
    assert code(Server().client(), OTHER) == "ROUTE_UNAVAILABLE"
    server = Server()
    server.payload["secrets"] = []
    assert code(server.client()) == "ROUTE_UNAVAILABLE"


def test_cache_refreshes_after_30_seconds():
    server = Server()
    client = server.client()
    asyncio.run(client.route(ROUTE, 1))
    server.payload, server.now = body(version=2), 29.9
    asyncio.run(client.route(ROUTE, 1))
    assert len(server.requests) == 1
    server.now = 30.0
    assert code(client) == "STALE_ROUTE"
    assert len(server.requests) == 2


def test_failed_refresh_never_serves_the_expired_catalogue():
    server = Server()
    client = server.client()
    asyncio.run(client.route(ROUTE, 1))
    server.response, server.now = httpx.Response(503), 30.0
    assert code(client) == "ROUTE_UNAVAILABLE"
    server.response, server.now = None, 59.0
    assert code(client) == "ROUTE_UNAVAILABLE"
    assert len(server.requests) == 2
    server.now = 60.0
    asyncio.run(client.route(ROUTE, 1))


def test_cancelled_fetch_does_not_block_the_next_call():
    server = Server()
    hang = True

    async def handle(request: httpx.Request) -> httpx.Response:
        if hang:
            await asyncio.Event().wait()
        return server.handle(request)

    client = CatalogueClient(ORIGIN, TOKEN, httpx.MockTransport(handle), lambda: server.now)

    async def run() -> None:
        nonlocal hang
        with pytest.raises(TimeoutError):
            async with asyncio.timeout(0.01):
                await client.route(ROUTE, 1)
        hang = False
        await client.route(ROUTE, 1)

    asyncio.run(run())


@pytest.mark.parametrize("response", [
    httpx.Response(404),
    httpx.Response(307, headers={"location": "https://elsewhere.test/"}),
    httpx.Response(200, content=b"not json"),
    httpx.Response(200, content=json.dumps({"secrets": [{"key": KEY}]}).encode()),
])
def test_bad_responses_are_unavailable_and_leak_nothing(response: httpx.Response):
    server = Server(response)
    with pytest.raises(RoutedFailure) as failure:
        asyncio.run(server.client().route(ROUTE, 1))
    assert failure.value.code == "ROUTE_UNAVAILABLE"
    assert KEY not in str(failure.value) and failure.value.__cause__ is None
    assert len(server.requests) == 1


@pytest.mark.parametrize(("origin", "token"), [("", TOKEN), (ORIGIN, "")])
def test_unconfigured_client_sends_nothing(origin: str, token: str):
    server = Server()
    assert code(server.client(origin, token)) == "ROUTE_UNAVAILABLE"
    assert server.requests == []


def test_report_usage_posts_and_tolerates_failure(caplog: pytest.LogCaptureFixture):
    server = Server(httpx.Response(204))
    client = server.client()
    asyncio.run(client.report_usage(ROUTE, 1, 12))
    request = server.requests[0]
    assert (request.method, request.url.path) == ("POST", "/internal/v1/provider-usage")
    assert request.headers["authorization"] == f"Bearer {TOKEN}"
    assert json.loads(request.content) == {"routeId": ROUTE, "version": 1, "paise": 12}

    server.response = httpx.Response(500)
    with caplog.at_level(logging.DEBUG):
        asyncio.run(client.report_usage(ROUTE, 1, 12))
    assert "usage report failed" in caplog.text
    assert TOKEN not in caplog.text and ORIGIN not in caplog.text


def test_keys_never_appear_in_repr_or_validation_errors():
    secret = RouteSecret.model_validate(body()["secrets"][0])  # type: ignore[index]
    assert KEY not in repr(secret) and KEY not in str(secret)
    with pytest.raises(ValueError) as failure:
        RouteSecret.model_validate({"key": KEY})
    assert KEY not in str(failure.value)


def test_settings_read_origin_and_hide_token(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("ACCOUNT_ORIGIN", ORIGIN)
    monkeypatch.setenv("SVA_INTERNAL_TOKEN", TOKEN)
    settings = config.load()
    assert (settings.account_origin, settings.internal_token) == (ORIGIN, TOKEN)
    assert TOKEN not in repr(settings)
