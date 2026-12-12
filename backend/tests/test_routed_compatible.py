import asyncio
import json
import logging

import httpx
import pytest

from app.routed.adapters.compatible import CompatibleChat, ProbeFailure
from app.routed.types import RoutedFailure, RouteSecret

KEY = "synthetic-route-key"
SCHEMA: dict[str, object] = {"type": "object"}


def secret(base_url: str = "https://provider.test/v1", key: str = KEY) -> RouteSecret:
    return RouteSecret(
        routeId="11111111-1111-4111-8111-111111111111", version=1, kind="openai_compatible",
        baseUrl=base_url, model="test-model", upstream=None, key=key,
    )


def reply(content: str = '{"a": 1}', **message: object) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": content, **message}}]})


class Provider:
    def __init__(self, response: httpx.Response | Exception):
        self.requests: list[httpx.Request] = []
        self.response = response

    def handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if isinstance(self.response, Exception):
            raise self.response
        return self.response


def call(provider: Provider, route: RouteSecret | None = None, timeout_s: float = 5.0) -> dict[str, object]:
    adapter = CompatibleChat(httpx.MockTransport(provider.handle))
    return asyncio.run(adapter.complete_json(route or secret(), "system text", "user text", SCHEMA, timeout_s))


def failure(provider: Provider, route: RouteSecret | None = None, timeout_s: float = 5.0) -> RoutedFailure:
    with pytest.raises(RoutedFailure) as caught:
        call(provider, route, timeout_s)
    assert caught.value.__cause__ is None and KEY not in str(caught.value)
    return caught.value


def probe_code(caught: RoutedFailure) -> str | None:
    return caught.probe_code if isinstance(caught, ProbeFailure) else None


def test_request_shape_has_no_tool_fields():
    provider = Provider(reply())
    assert call(provider) == {"a": 1}
    request = provider.requests[0]
    assert (request.method, str(request.url)) == ("POST", "https://provider.test/v1/chat/completions")
    assert json.loads(request.content) == {
        "model": "test-model",
        "messages": [{"role": "system", "content": "system text"}, {"role": "user", "content": "user text"}],
        "response_format": {"type": "json_schema", "json_schema": {"name": "sva", "strict": True, "schema": SCHEMA}},
        "temperature": 0,
        "stream": False,
    }


def test_key_appears_only_in_the_authorization_header(caplog: pytest.LogCaptureFixture):
    provider = Provider(reply())
    with caplog.at_level(logging.DEBUG):
        call(provider)
    request = provider.requests[0]
    assert request.headers["authorization"] == f"Bearer {KEY}"
    assert [n for n, v in request.headers.items() if KEY in v] == ["authorization"]
    assert KEY not in str(request.url) and KEY.encode() not in request.content
    assert KEY not in caplog.text and "provider.test" not in caplog.text


def test_redirect_is_not_followed():
    provider = Provider(httpx.Response(307, headers={"location": "https://elsewhere.test/"}))
    assert failure(provider).code == "PROVIDER_UNAVAILABLE"
    assert len(provider.requests) == 1


@pytest.mark.parametrize("status", [401, 403])
def test_auth_failure_has_its_own_probe_code(status: int):
    caught = failure(Provider(httpx.Response(status)))
    assert (caught.code, probe_code(caught)) == ("PROVIDER_UNAVAILABLE", "auth_failed")


@pytest.mark.parametrize("response", [
    httpx.Response(429), httpx.Response(500), httpx.Response(204), httpx.ConnectError("synthetic"),
])
def test_other_provider_failures_are_unavailable(response: httpx.Response | Exception):
    assert failure(Provider(response)).code == "PROVIDER_UNAVAILABLE"


def test_a_key_that_cannot_be_a_header_is_not_echoed():
    provider = Provider(reply())
    assert failure(provider, secret(key=f"{KEY}é")).code == "PROVIDER_UNAVAILABLE"


def test_transport_timeout():
    assert failure(Provider(httpx.ReadTimeout("synthetic"))).code == "PROVIDER_TIMEOUT"


def test_total_deadline_is_enforced():
    async def hang(_: httpx.Request) -> httpx.Response:
        await asyncio.Event().wait()
        return reply()

    adapter = CompatibleChat(httpx.MockTransport(hang))
    with pytest.raises(RoutedFailure) as caught:
        asyncio.run(adapter.complete_json(secret(), "s", "u", SCHEMA, 0.01))
    assert caught.value.code == "PROVIDER_TIMEOUT"


@pytest.mark.parametrize("response", [
    reply(tool_calls=[{"id": "1", "type": "function", "function": {"name": "x", "arguments": "{}"}}]),
    reply(function_call={"name": "x", "arguments": "{}"}),
    reply(content="not json"),
    reply(content="[1]"),
    reply(content="[" * 100_000),
    httpx.Response(200, content=b"not json"),
    httpx.Response(200, json={"choices": []}),
    httpx.Response(200, json={"choices": [{"message": {"content": None}}]}),
    httpx.Response(200, json=[]),
])
def test_unusable_replies_are_schema_invalid(response: httpx.Response):
    assert failure(Provider(response)).code == "SCHEMA_INVALID"


def test_empty_tool_calls_is_not_a_call():
    assert call(Provider(reply(tool_calls=[]))) == {"a": 1}


@pytest.mark.parametrize("base_url", [
    "http://provider.test/v1",
    "https://user:pass@provider.test/v1",
    "https://provider.test:8443/v1",
    "https://provider.test:443/v1",
    "https://127.0.0.1/v1",
    "https://[::1]/v1",
    "https://2130706433/v1",
    "https://0x7f.1/v1",
    "https://127.0.0.1./v1",
    "https://provider.test/v1?x=1",
    "https://provider.test/v1#x",
    "https://[bad/v1",
    "https:///v1",
    "",
])
def test_unsafe_destinations_are_rejected_before_any_request(base_url: str):
    provider = Provider(reply())
    caught = failure(provider, secret(base_url))
    assert (caught.code, probe_code(caught)) == ("PROVIDER_UNAVAILABLE", "destination_rejected")
    assert provider.requests == []
