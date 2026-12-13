"""Structured Gemini chat. Checked 2026-12-13:
https://ai.google.dev/gemini-api/docs/openai
https://ai.google.dev/gemini-api/terms

No catalogue clearance exists yet. Registry calls therefore deny user traffic.
Payment alone never clears audience, use, or a prohibited clinical application.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime

from ..types import RoutedFailure, RouteSecret
from .compatible import CompatibleChat


@dataclass(frozen=True)
class RoutePolicy:
    """Trusted coordinator review only. Never populate from a caller's request."""

    routeId: str
    version: int
    model: str
    baseUrl: str
    audienceCleared: bool
    useCleared: bool
    reviewedOn: date | None
    paid: bool


def eligible(route: RouteSecret, policy: RoutePolicy | None) -> bool:
    # Google tiers are project-dependent, not determined by the model name alone.
    return (
        policy is not None and route.kind == "gemini"
        and (policy.routeId, policy.version, policy.model, policy.baseUrl)
        == (route.routeId, route.version, route.model, route.baseUrl)
        and policy.audienceCleared is True and policy.useCleared is True and policy.paid is True
        and type(policy.reviewedOn) is date and policy.reviewedOn <= datetime.now(UTC).date()
        and bool(route.model.strip()) and "free" not in route.model.lower()
    )


class GeminiChat(CompatibleChat):
    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float,
        *, route_policy: RoutePolicy | None = None, probe: bool = False,
    ) -> dict[str, object]:
        if probe is True:
            # Lazy import: the synthetic probe itself depends on the registry.
            from ...probe import SCHEMA, SYSTEM, UTTERANCE

            if route.kind != "gemini" or (system, user, schema) != (SYSTEM, UTTERANCE, SCHEMA):
                raise RoutedFailure("POLICY_BLOCKED")
            return await super().complete_json(route, SYSTEM, UTTERANCE, SCHEMA, timeout_s)
        if not eligible(route, route_policy):
            raise RoutedFailure("POLICY_BLOCKED")
        return await super().complete_json(route, system, user, schema, timeout_s)
