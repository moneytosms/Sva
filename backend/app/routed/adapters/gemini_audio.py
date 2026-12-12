"""Stub until the adapter is implemented."""

from __future__ import annotations

import httpx

from sva_contracts import Locale, TranscribeResponse

from ..types import RoutedFailure, RouteSecret


class GeminiStt:
    stub = True

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def transcribe(
        self, route: RouteSecret, audio: bytes, media_type: str, locale: Locale | None, timeout_s: float
    ) -> TranscribeResponse:
        raise RoutedFailure("ROUTE_UNAVAILABLE")


class GeminiTts:
    stub = True

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def synthesize(self, route: RouteSecret, text: str, locale: Locale, timeout_s: float) -> bytes:
        raise RoutedFailure("ROUTE_UNAVAILABLE")
