"""Pinned chat. Checked 2026-12-13:
https://openrouter.ai/docs/guides/routing/provider-selection
https://openrouter.ai/docs/api-reference/overview
"""

from __future__ import annotations

import json

import httpx

from ..types import RoutedFailure, RouteSecret
from .compatible import CompatibleChat


class _PinnedTransport(httpx.AsyncBaseTransport):
    """Wrap the compatible request without changing its parsing or timeout rules."""

    def __init__(self, upstream: str, transport: httpx.AsyncBaseTransport | None):
        self.upstream = upstream
        self.inner = transport or httpx.AsyncHTTPTransport()

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        body["provider"] = {
            "order": [self.upstream], "allow_fallbacks": False,
            "data_collection": "deny", "require_parameters": True,
        }
        headers = request.headers.copy()
        del headers["content-length"]
        pinned = httpx.Request(request.method, request.url, headers=headers, json=body, extensions=request.extensions)
        response = await self.inner.handle_async_request(pinned)
        if response.status_code == 200:
            try:
                await response.aread()
                data = response.json()
                reported = [data[k] for k in ("provider", "upstream") if k in data] if isinstance(data, dict) else []
                if not reported or any(value != self.upstream for value in reported):
                    raise RoutedFailure("POLICY_BLOCKED")
            except (ValueError, RecursionError):
                raise RoutedFailure("POLICY_BLOCKED") from None
            finally:
                await response.aclose()
        return response

    async def aclose(self) -> None:
        await self.inner.aclose()


class OpenRouterChat:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]:
        if route.kind != "openrouter" or not route.upstream or not route.upstream.strip():
            raise RoutedFailure("POLICY_BLOCKED")
        if not route.model.strip() or route.model == "openrouter/auto" or route.model == "openrouter/free":
            raise RoutedFailure("POLICY_BLOCKED")
        chat = CompatibleChat(_PinnedTransport(route.upstream, self._transport))
        return await chat.complete_json(route, system, user, schema, timeout_s)
