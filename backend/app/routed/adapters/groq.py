"""Groq strict JSON schema (not best effort). Checked 2026-12-13:
https://console.groq.com/docs/openai
https://console.groq.com/docs/structured-outputs
"""

from __future__ import annotations

from ..types import RoutedFailure, RouteSecret
from .compatible import CompatibleChat

_STRICT_MODELS = frozenset({"openai/gpt-oss-20b", "openai/gpt-oss-120b"})


class GroqChat(CompatibleChat):
    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]:
        if route.kind != "groq":
            raise RoutedFailure("POLICY_BLOCKED")
        if route.model not in _STRICT_MODELS:
            raise RoutedFailure("SCHEMA_INVALID")
        return await super().complete_json(route, system, user, schema, timeout_s)
