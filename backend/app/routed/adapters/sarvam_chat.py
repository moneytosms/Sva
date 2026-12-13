"""Sarvam native chat, via the OpenAI-compatible V2 API. Checked 2026-12-13:
https://docs.sarvam.ai/api/token-factory/chat-completions
https://docs.sarvam.ai/api-reference/chat/chat-completions-v2
"""

from __future__ import annotations

from ..types import RoutedFailure, RouteSecret
from .compatible import CompatibleChat

_BASE_URL = "https://api.sarvam.ai/v2"
_NATIVE_MODELS = frozenset({"sarvam-105b", "sarvam-105b-conversations"})


class SarvamChat(CompatibleChat):
    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]:
        # V2 also serves third-party models. A Sarvam route is not consent to another upstream.
        if (
            route.kind != "sarvam"
            or route.baseUrl.rstrip("/") != _BASE_URL
            or route.model not in _NATIVE_MODELS
            or route.upstream is not None
            or not route.key.strip()
        ):
            raise RoutedFailure("POLICY_BLOCKED")
        # Chat accepts a bearer token. Never consult the speech provider or its environment key.
        return await super().complete_json(route, system, user, schema, timeout_s)
