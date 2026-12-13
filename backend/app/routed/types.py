"""Shared types for routed providers. Failures carry a code only, never provider or user content."""

from __future__ import annotations

from typing import Literal, Protocol, runtime_checkable

from pydantic import BaseModel, ConfigDict, Field

from sva_contracts import Locale, TranscribeResponse

RouteKind = Literal["openai_compatible", "openrouter", "groq", "gemini", "sarvam"]
FailureCode = Literal[
    "STALE_ROUTE", "ROUTE_UNAVAILABLE", "CONSENT_REQUIRED", "PROVIDER_TIMEOUT",
    "PROVIDER_UNAVAILABLE", "PROVIDER_CREDITS", "SCHEMA_INVALID", "POLICY_BLOCKED", "PAYLOAD_TOO_LARGE",
]


class RouteSecret(BaseModel):
    # A validation error must not echo the key.
    model_config = ConfigDict(hide_input_in_errors=True)

    routeId: str
    version: int
    kind: RouteKind
    baseUrl: str
    model: str
    upstream: str | None
    key: str = Field(repr=False)


class RoutedFailure(Exception):
    def __init__(self, code: FailureCode):
        super().__init__(code)
        self.code: FailureCode = code


@runtime_checkable
class ChatAdapter(Protocol):
    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]: ...


@runtime_checkable
class SttAdapter(Protocol):
    async def transcribe(
        self, route: RouteSecret, audio: bytes, media_type: str, locale: Locale | None, timeout_s: float
    ) -> TranscribeResponse: ...


@runtime_checkable
class TtsAdapter(Protocol):
    async def synthesize(self, route: RouteSecret, text: str, locale: Locale, timeout_s: float) -> bytes: ...
