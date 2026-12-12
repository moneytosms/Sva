"""`POST /v1/routes/probe`: the account server asks for one fixed synthetic call before a route is enabled."""

from __future__ import annotations

import hmac
from collections.abc import Callable
from time import monotonic

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ValidationError

from sva_contracts import IntentResponse
from sva_contracts.models import PosInt, RouteId, Strict

from . import config
from .routed.adapters.compatible import ProbeFailure
from .routed.catalogue import CatalogueClient
from .routed.registry import CHAT
from .routed.types import RoutedFailure

UTTERANCE = "When is my next appointment?"
SYSTEM = (
    "Classify the user's words as one read-only intent and reply with JSON matching the schema. "
    "schemaVersion is \"1.0\" and requestId is a random version 4 UUID."
)
MAX_BODY_BYTES = 1024

Error = Callable[[str, str, int], JSONResponse]


class ProbeRequest(Strict):
    routeId: RouteId
    version: PosInt


class ProbeResult(BaseModel):
    ok: bool
    latencyMs: int
    code: str


def _strict_schema(node: object) -> object:
    """Strict structured output accepts anyOf but not the oneOf/discriminator Pydantic emits for tagged unions."""
    if isinstance(node, dict):
        return {("anyOf" if k == "oneOf" else k): _strict_schema(v) for k, v in node.items() if k != "discriminator"}
    if isinstance(node, list):
        return [_strict_schema(v) for v in node]
    return node


SCHEMA: dict[str, object] = {k: _strict_schema(v) for k, v in IntentResponse.model_json_schema().items()}


async def _probe(
    s: config.Settings, ask: ProbeRequest, transport: httpx.AsyncBaseTransport | None
) -> ProbeResult:
    if not s.allow_external:
        return ProbeResult(ok=False, latencyMs=0, code="external_disabled")
    started: float | None = None
    try:
        # A new client each time: the admin probes right after a change, so a cached catalogue would be stale.
        catalogue = CatalogueClient(s.account_origin, s.internal_token, transport)
        route, secret = await catalogue.route(ask.routeId, ask.version, probe=True)
        if route.capability not in ("intent", "extraction"):
            return ProbeResult(ok=False, latencyMs=0, code="unsupported_capability")
        started = monotonic()
        reply = await CHAT[secret.kind](transport).complete_json(secret, SYSTEM, UTTERANCE, SCHEMA, route.timeoutMs / 1000)
        IntentResponse.model_validate(reply)
        code = "ok"
    except ProbeFailure as failure:
        code = failure.probe_code
    except RoutedFailure as failure:
        code = failure.code.lower()
    except ValidationError:
        code = "schema_invalid"
    latency = 0 if started is None else int((monotonic() - started) * 1000)
    return ProbeResult(ok=code == "ok", latencyMs=latency, code=code)


def add_probe_route(
    app: FastAPI, s: config.Settings, error: Error, transport: httpx.AsyncBaseTransport | None = None
) -> None:
    @app.post("/v1/routes/probe")
    async def probe(request: Request) -> JSONResponse:
        given = request.headers.get("authorization", "").encode()
        if not s.internal_token or not hmac.compare_digest(given, f"Bearer {s.internal_token}".encode()):
            return error("INVALID_INPUT", "Request was not accepted.", 404)
        body = bytearray()
        async for chunk in request.stream():
            body += chunk
            if len(body) > MAX_BODY_BYTES:
                return error("INVALID_INPUT", "Request was not valid.", 422)
        try:
            ask = ProbeRequest.model_validate_json(bytes(body))
        except ValidationError:
            return error("INVALID_INPUT", "Request was not valid.", 422)
        result = await _probe(s, ask, transport)
        return JSONResponse(result.model_dump(), headers={"Cache-Control": "no-store"})
