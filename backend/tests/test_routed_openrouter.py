import asyncio
import json

import httpx
import pytest

from app.routed.adapters.openrouter import OpenRouterChat
from app.routed.types import RoutedFailure, RouteSecret


def call(requests, pin="sample", **reported):
    def handle(request):
        requests.append(request)
        return httpx.Response(200, json={**reported, "choices": [{"message": {"content": '{"a":1}'}}]})

    route = RouteSecret(routeId="test", version=1, kind="openrouter", baseUrl="https://provider.test/v1",
                        model="example/model", upstream=pin, key="synthetic")
    adapter = OpenRouterChat(httpx.MockTransport(handle))
    return asyncio.run(adapter.complete_json(route, "system", "user", {"type": "object"}, 3))


def test_pin():
    requests = []
    assert call(requests, provider="sample") == {"a": 1}
    body = json.loads(requests[0].content)
    assert body["provider"] == {"order": ["sample"], "allow_fallbacks": False,
                                "data_collection": "deny", "require_parameters": True}
    assert body["model"] == "example/model"
    assert not {"tools", "functions", "tool_choice"} & body.keys()
    assert int(requests[0].headers["Content-Length"]) == len(requests[0].content)


@pytest.mark.parametrize("upstream", [None, "", " "])
def test_no_pin(upstream):
    requests = []
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        call(requests, upstream)
    assert not requests


@pytest.mark.parametrize("reported", [{}, {"provider": "other"}, {"provider": "sample", "upstream": "other"}])
def test_unverified(reported):
    requests = []
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        call(requests, **reported)
    assert len(requests) == 1
