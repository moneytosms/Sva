import asyncio
import json

import httpx
import pytest

from app.routed.adapters.groq import GroqChat
from app.routed.types import RoutedFailure, RouteSecret


def call(requests, model="openai/gpt-oss-20b", status=200, content='{"a":1}'):
    def handle(request):
        requests.append(request)
        return httpx.Response(status, json={"choices": [{"message": {"content": content}}]})

    route = RouteSecret(routeId="test", version=1, kind="groq", baseUrl="https://provider.test/v1",
                        model=model, upstream=None, key="synthetic")
    adapter = GroqChat(httpx.MockTransport(handle))
    return asyncio.run(adapter.complete_json(route, "system", "user", {"type": "object"}, 3))


@pytest.mark.parametrize("model", ["openai/gpt-oss-20b", "openai/gpt-oss-120b"])
def test_strict(model):
    requests = []
    assert call(requests, model) == {"a": 1}
    body = json.loads(requests[0].content)
    assert body["model"] == model
    assert body["response_format"] == {"type": "json_schema",
                                      "json_schema": {"name": "sva", "strict": True, "schema": {"type": "object"}}}
    assert not {"tools", "functions", "tool_choice"} & body.keys()


def test_unsupported():
    requests = []
    with pytest.raises(RoutedFailure, match="SCHEMA_INVALID"):
        call(requests, "unknown")
    assert not requests


@pytest.mark.parametrize(("status", "code"), [(429, "PROVIDER_UNAVAILABLE"), (200, "SCHEMA_INVALID")])
def test_no_retry(status, code):
    requests = []
    with pytest.raises(RoutedFailure, match=code):
        call(requests, status=status, content='{"a":')
    assert len(requests) == 1
