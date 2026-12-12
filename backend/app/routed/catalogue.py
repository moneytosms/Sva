"""Client for the account server's internal provider catalogue. Never log its responses: they carry keys."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Callable
from time import monotonic

import httpx
from pydantic import BaseModel, ConfigDict, ValidationError

from sva_contracts import CatalogueRoute, ProviderCatalogue

from .types import RoutedFailure, RouteSecret

REFRESH_SECONDS = 30.0
CALL_TIMEOUT_SECONDS = 5.0

log = logging.getLogger(__name__)


class _Payload(BaseModel):
    model_config = ConfigDict(hide_input_in_errors=True)

    catalogue: ProviderCatalogue
    secrets: list[RouteSecret]


class CatalogueClient:
    def __init__(
        self,
        origin: str,
        token: str,
        transport: httpx.AsyncBaseTransport | None = None,
        clock: Callable[[], float] = monotonic,
    ):
        self._origin, self._token = origin.rstrip("/"), token
        self._transport, self._clock = transport, clock
        self._lock = asyncio.Lock()
        self._payload: _Payload | None = None
        self._tried_at: float | None = None

    async def route(self, route_id: str, version: int, probe: bool = False) -> tuple[CatalogueRoute, RouteSecret]:
        """`probe` is for the admin route probe only: it runs before a route is enabled."""
        payload = await self._current()
        route = next((r for r in payload.catalogue.routes if r.routeId == route_id), None)
        if route is None:
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        if route.version != version:
            raise RoutedFailure("STALE_ROUTE")
        secret = next((s for s in payload.secrets if s.routeId == route_id and s.version == version), None)
        if secret is None or (route.availability != "available" and not probe):
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        return route, secret

    async def report_usage(self, route_id: str, version: int, paise: int) -> None:
        """Best effort: the provider call has already happened, so a failure here must not discard its result."""
        try:
            await self._call("POST", "/internal/v1/provider-usage", {"routeId": route_id, "version": version, "paise": paise})
        except RoutedFailure:
            log.warning("Provider usage report failed.")

    async def _current(self) -> _Payload:
        async with self._lock:
            now = self._clock()
            if self._tried_at is None or now - self._tried_at >= REFRESH_SECONDS:
                self._tried_at = now
                # Dropped before the fetch so an expired catalogue is never served after a failed refresh.
                self._payload = None
                try:
                    response = await self._call("GET", "/internal/v1/provider-catalogue")
                except asyncio.CancelledError:
                    # The caller gave up, which says nothing about the account server: the next call fetches again.
                    self._tried_at = None
                    raise
                try:
                    self._payload = _Payload.model_validate_json(response.content)
                except ValidationError:
                    raise RoutedFailure("ROUTE_UNAVAILABLE") from None
            if self._payload is None:
                raise RoutedFailure("ROUTE_UNAVAILABLE")
            return self._payload

    async def _call(self, method: str, path: str, body: dict[str, str | int] | None = None) -> httpx.Response:
        if not self._origin or not self._token:
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        try:
            async with httpx.AsyncClient(
                transport=self._transport, timeout=CALL_TIMEOUT_SECONDS, follow_redirects=False
            ) as client:
                response = await client.request(
                    method, self._origin + path, json=body, headers={"Authorization": f"Bearer {self._token}"}
                )
        except (httpx.HTTPError, httpx.InvalidURL):
            raise RoutedFailure("ROUTE_UNAVAILABLE") from None
        if not response.is_success:
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        return response
