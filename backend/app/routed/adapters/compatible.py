"""Stub until the adapter is implemented."""

from __future__ import annotations

import httpx

from ..types import RoutedFailure, RouteSecret


class CompatibleChat:
    stub = True

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]:
        raise RoutedFailure("ROUTE_UNAVAILABLE")
