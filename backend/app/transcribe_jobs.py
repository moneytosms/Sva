"""Stateless consultation transcription jobs.

The catalogue path needs a resolver that authenticates a session, checks its
grant/notice and retains ownership on revoke; none exists yet. Without one, and
only when the operator allows external providers and set SARVAM_API_KEY, jobs go
straight to Sarvam for the one fixed route below. Consent is then the request's
own attestation (as for /v1/agent/turn), creations are capped per caller and the
signed job handle is the only way to read a result. The #380 client must discard
revoked results, and cannot assume remote deletion is supported.
"""

from __future__ import annotations

import asyncio
import base64
import hmac
import json
import time
from collections.abc import AsyncGenerator, Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import Field
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException, MultiPartParser
from starlette.requests import ClientDisconnect

from sva_contracts import (
    ConsentBinding,
    RoutedResultMeta,
    RouteProcessor,
    TranscribeJobCreated,
    TranscribeMetadata,
)
from sva_contracts.models import PosInt, RouteId, Strict

from .config import Settings
from .providers.sarvam import MODEL
from .providers.whisper import SpeechFailure
from .ratelimit import Limiter, client_id
from .routed.adapters.sarvam_batch import JOB_ID, Guard, SarvamBatch
from .routed.catalogue import CatalogueClient
from .routed.registry import BATCH
from .routed.types import RoutedFailure, RouteSecret

_PATH = "/v1/transcribe/jobs"
_NO_STORE = {"Cache-Control": "no-store"}
# Sarvam batch takes up to 2 hours per file; the byte cap is what one upload holds in memory.
# 64 MiB is over an hour of browser Opus and about 45 minutes of 192 kbps audio.
MAX_JOB_BYTES = 64 * 1024 * 1024
# The web client uses this route when the catalogue offers none.
DIRECT_ROUTE_ID = "5a7a0000-0000-4000-8000-000000000001"
DIRECT_SCOPE = "direct"
DIRECT_TIMEOUT_S = 120
CREATE_LIMIT, CREATE_WINDOW_S = 10, 600.0


@dataclass(frozen=True)
class Grant:
    profile: str
    session: str
    binding: ConsentBinding
    active: bool


Resolver = Callable[[Request, ConsentBinding | None], Awaitable[Grant | None]]
Error = Callable[[str, str, int], JSONResponse]


async def _bounded_body(request: Request) -> AsyncGenerator[bytes, None]:
    received = 0
    async for chunk in request.stream():
        received += len(chunk)
        if received > MAX_JOB_BYTES + 64 * 1024:
            raise RoutedFailure("PAYLOAD_TOO_LARGE")
        yield chunk


class _Metadata(TranscribeMetadata):
    binding: ConsentBinding


class _Handle(Strict):
    providerJobId: str = Field(pattern="^" + JOB_ID + "$")
    routeId: RouteId
    version: PosInt
    exp: PosInt
    scope: str


def _encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def _sign(handle: _Handle, key: bytes) -> str:
    payload = _encode(handle.model_dump_json().encode())
    return payload + "." + _encode(hmac.digest(key, payload.encode(), "sha256"))


def _verify(token: str, key: bytes, now: float) -> _Handle | None:
    if not token.isascii() or len(token) > 512:
        return None
    payload, _, signature = token.partition(".")
    if not hmac.compare_digest(_encode(hmac.digest(key, payload.encode(), "sha256")), signature):
        return None
    try:
        handle = _Handle.model_validate_json(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    except ValueError:
        return None
    return handle if handle.exp > now else None


def _scope(grant: Grant, key: bytes) -> str:
    identity = json.dumps([grant.profile, grant.session, grant.binding.model_dump()], sort_keys=True)
    return _encode(hmac.digest(key, b"scope:" + identity.encode(), "sha256"))


async def _read(request: Request) -> tuple[_Metadata, str, bytes]:
    if request.headers.get("content-type", "").split(";")[0].lower() != "multipart/form-data":
        raise RoutedFailure("CONSENT_REQUIRED")
    parser = MultiPartParser(request.headers, _bounded_body(request), max_files=1, max_fields=1, max_part_size=4096)
    form = await parser.parse()
    try:
        raw, clip = form.get("metadata"), form.get("audio")
        if not isinstance(raw, str) or not isinstance(clip, UploadFile):
            raise RoutedFailure("CONSENT_REQUIRED")
        try:
            meta = _Metadata.model_validate_json(raw)
        except ValueError:
            raise RoutedFailure("CONSENT_REQUIRED") from None
        if meta.purpose != "consultation" or meta.processing != "cloud" or meta.binding.feature != "consultation_stt":
            raise RoutedFailure("CONSENT_REQUIRED")
        audio = await clip.read(MAX_JOB_BYTES + 1)
        if not audio or len(audio) > MAX_JOB_BYTES:
            raise RoutedFailure("PAYLOAD_TOO_LARGE")
        return meta, (clip.content_type or "").partition(";")[0].lower().strip(), audio
    finally:
        await form.close()


async def _existing(adapter: SarvamBatch, handle: _Handle, deleting: bool, guard: Guard) -> JSONResponse:
    if deleting:
        await guard()
        cancelled = await adapter.cancel(handle.providerJobId)
        await guard()
        requested = await adapter.delete(handle.providerJobId)
        # No invented 'cancelled' state if the provider cannot cancel.
        if not cancelled:
            return JSONResponse({"deletion": "requested" if requested else "not_supported"},
                                status_code=202 if requested else 501, headers=_NO_STORE)
        return JSONResponse({"schemaVersion": "1.0", "state": "cancelled", "transcript": None,
                             "turns": [], "deletion": "requested" if requested else "not_supported"},
                            headers=_NO_STORE)
    status = await adapter.status(handle.providerJobId)
    await guard()
    return JSONResponse(status.model_dump(), headers=_NO_STORE)


async def _submit(adapter: SarvamBatch, meta: _Metadata, mime: str, audio: bytes) -> str:
    filename = adapter.filename(mime)
    job = await adapter.create_job(meta.localeHint)
    await adapter.upload(job, filename, audio)
    await adapter.start(job)
    return job


def _created(job: str, route_id: str, version: int, scope: str, processors: list[RouteProcessor],
             key: bytes, now: float) -> JSONResponse:
    exp = int(now) + 86400
    signed = _sign(_Handle(providerJobId=job, routeId=route_id, version=version, exp=exp, scope=scope), key)
    created = TranscribeJobCreated(
        schemaVersion="1.0", jobHandle=signed,
        expiresAt=datetime.fromtimestamp(exp, UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        meta=RoutedResultMeta(routeId=route_id, routeVersion=version,
                              processingPlace="external", processors=processors),
    )
    return JSONResponse(created.model_dump(), status_code=202, headers=_NO_STORE)


def add_transcribe_jobs(
    app: FastAPI, settings: Settings, error: Error, *, transport: httpx.AsyncBaseTransport | None = None,
    resolve: Resolver | None = None, clock: Callable[[], float] = time.time,
) -> None:
    # The production api container has no internal token, so the provider key can seed the handle key.
    secret_seed = settings.internal_token or settings.sarvam_api_key
    key = hmac.digest(secret_seed.encode(), b"sva:transcribe:jobs:v1", "sha256")
    creations = Limiter(lambda: CREATE_LIMIT, CREATE_WINDOW_S)

    async def run(request: Request, token: str | None) -> JSONResponse:
        deleting = request.method == "DELETE"
        handle = _verify(token, key, clock()) if token and secret_seed else None
        if token is not None and handle is None:
            return error("INVALID_INPUT", "Job not found.", 404)
        if resolve is None:
            return await direct(request, handle)
        if not settings.allow_external or not settings.internal_token:
            raise RoutedFailure("CONSENT_REQUIRED")
        verify_grant: Resolver = resolve
        meta, mime, audio = await _read(request) if handle is None else (None, "", b"")
        binding = meta.binding if meta else None
        grant = await verify_grant(request, binding)
        if (grant is None or not grant.profile or not grant.session or grant.binding.feature != "consultation_stt"
                or (not deleting and not grant.active)
                or (meta and (meta.sessionId != grant.session or grant.binding != binding))):
            raise RoutedFailure("CONSENT_REQUIRED")
        scope = _scope(grant, key)
        if handle and not hmac.compare_digest(scope, handle.scope):
            raise RoutedFailure("CONSENT_REQUIRED")

        async def guard() -> None:
            if await request.is_disconnected() or (handle and handle.exp <= clock()):
                raise RoutedFailure("CONSENT_REQUIRED")
            current = await verify_grant(request, grant.binding)
            if current is None or (not deleting and not current.active) or _scope(current, key) != scope:
                raise RoutedFailure("CONSENT_REQUIRED")

        catalogue = CatalogueClient(settings.account_origin, settings.internal_token, transport)
        route, secret = await catalogue.route(grant.binding.routeId, grant.binding.routeVersion)
        if route.capability != "stt_long" or secret.kind != "sarvam":
            raise RoutedFailure("ROUTE_UNAVAILABLE")
        if len(audio) > route.maxPayloadBytes:
            raise RoutedFailure("PAYLOAD_TOO_LARGE")
        if meta and meta.localeHint and meta.localeHint not in route.locales:
            return error("UNSUPPORTED_LOCALE", "Choose a supported language.", 422)
        timeout = route.timeoutMs / 1000
        async with asyncio.timeout(timeout), httpx.AsyncClient(
            transport=transport, timeout=timeout, follow_redirects=False, trust_env=False,
        ) as client:
            adapter = BATCH["sarvam_batch"](secret, client, guard)
            if handle:
                return await _existing(adapter, handle, deleting, guard)
            if meta is None:
                raise RoutedFailure("CONSENT_REQUIRED")
            job = await _submit(adapter, meta, mime, audio)
            await guard()
            return _created(job, route.routeId, route.version, scope, route.processors, key, clock())

    async def direct(request: Request, handle: _Handle | None) -> JSONResponse:
        if not settings.allow_external or not settings.sarvam_api_key:
            raise RoutedFailure("CONSENT_REQUIRED")
        meta, mime, audio = None, "", b""
        if handle is None:
            if creations.limited(client_id(request)):
                return error("BUSY", "Too many recordings. Try again in a few minutes.", 429)
            meta, mime, audio = await _read(request)
            if (meta.binding.routeId, meta.binding.routeVersion) != (DIRECT_ROUTE_ID, 1):
                raise RoutedFailure("CONSENT_REQUIRED")
        elif handle.scope != DIRECT_SCOPE:
            raise RoutedFailure("CONSENT_REQUIRED")

        async def guard() -> None:
            if await request.is_disconnected():
                raise RoutedFailure("CONSENT_REQUIRED")

        secret = RouteSecret(routeId=DIRECT_ROUTE_ID, version=1, kind="sarvam", baseUrl="https://api.sarvam.ai",
                             model=MODEL, upstream=None, key=settings.sarvam_api_key)
        async with asyncio.timeout(DIRECT_TIMEOUT_S), httpx.AsyncClient(
            transport=transport, timeout=DIRECT_TIMEOUT_S, follow_redirects=False, trust_env=False,
        ) as client:
            adapter = BATCH["sarvam_batch"](secret, client, guard)
            if handle:
                return await _existing(adapter, handle, request.method == "DELETE", guard)
            if meta is None:
                raise RoutedFailure("CONSENT_REQUIRED")
            job = await _submit(adapter, meta, mime, audio)
            processors = [RouteProcessor(name="Sarvam", role="model_provider", region=None)]
            return _created(job, DIRECT_ROUTE_ID, 1, DIRECT_SCOPE, processors, key, clock())

    async def dispatch(request: Request, token: str | None) -> JSONResponse:
        try:
            return await run(request, token)
        except RoutedFailure as failure:
            if failure.code == "CONSENT_REQUIRED":
                return error("CONSENT_REQUIRED", "Active consultation consent is required.", 403)
            if failure.code == "PAYLOAD_TOO_LARGE":
                return error("AUDIO_TOO_LONG", "Check the clip size.", 413)
        except (TimeoutError, httpx.TimeoutException):
            return error("PROVIDER_TIMEOUT", "The provider timed out.", 504)
        except SpeechFailure:
            return error("AUDIO_TOO_LONG", "Check the clip size.", 413)
        except (MultiPartException, ClientDisconnect):
            return error("INVALID_INPUT", "The upload was not accepted.", 400)
        except (ValueError, TypeError, LookupError, RecursionError, httpx.HTTPError, httpx.InvalidURL):
            pass
        return error("PROVIDER_UNAVAILABLE", "Transcription is unavailable.", 503)

    @app.post(_PATH)
    async def create(request: Request) -> JSONResponse:
        return await dispatch(request, None)

    @app.get(_PATH + "/{handle}")
    @app.delete(_PATH + "/{handle}")
    async def check(request: Request, handle: str) -> JSONResponse:
        return await dispatch(request, handle)
