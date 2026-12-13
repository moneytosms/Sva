import asyncio
import json
from datetime import date

import httpx
import pytest

from app.probe import SCHEMA, SYSTEM, UTTERANCE
from app.routed.adapters.gemini import GeminiChat, RoutePolicy
from app.routed.types import RoutedFailure, RouteSecret

ROUTE = RouteSecret(routeId="sample", version=1, kind="gemini", model="gemini-example",
                    baseUrl="https://provider.test/v1beta/openai", key="synthetic", upstream=None)


def policy(**changes):
    fields = dict(routeId="sample", version=1, model=ROUTE.model, baseUrl=ROUTE.baseUrl, paid=True,
                  audienceCleared=True, useCleared=True, reviewedOn=date(2026, 1, 1))
    return RoutePolicy(**{**fields, **changes})


def call(requests, grant=None, probe=False, user="example", route=ROUTE):
    def handle(request):
        requests.append(request)
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"a":1}'}}]})

    chat = GeminiChat(httpx.MockTransport(handle))
    return asyncio.run(chat.complete_json(route, SYSTEM, user, SCHEMA, 3, route_policy=grant, probe=probe))


@pytest.mark.parametrize("changes", [None, {"audienceCleared": False}, {"useCleared": False}, {"paid": False},
                                     {"reviewedOn": None}, {"version": 2}, {"baseUrl": "https://other.test"}])
def test_policy(changes):
    requests = []
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        call(requests, policy(**changes) if changes else None)
    assert not requests


def test_free():
    requests = []
    model = "gemini-example:free"
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        call(requests, policy(model=model), route=ROUTE.model_copy(update={"model": model}))
    assert not requests


def test_probe_is_not_a_bypass():
    requests = []
    with pytest.raises(RoutedFailure, match="POLICY_BLOCKED"):
        call(requests, probe=True)
    assert not requests
    assert call(requests, probe=True, user=UTTERANCE) == {"a": 1}


def test_schema():
    requests = []
    assert call(requests, policy()) == {"a": 1}
    body = json.loads(requests[0].content)
    assert body["response_format"]["json_schema"]["schema"] == SCHEMA
    assert not {"tools", "functions", "tool_choice"} & body.keys()
