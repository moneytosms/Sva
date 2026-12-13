"""OpenAI-compatible chat completions with a JSON schema reply. Never sends tools; never logs or echoes content."""

from __future__ import annotations

import asyncio
import json
import re
from urllib.parse import urlsplit

import httpx

from ..types import FailureCode, RoutedFailure, RouteSecret


class ProbeFailure(RoutedFailure):
    """Adds the finer reason the route probe reports to the admin."""

    def __init__(self, code: FailureCode, probe_code: str):
        super().__init__(code)
        self.probe_code = probe_code


def _safe_destination(base_url: str) -> bool:
    """Repeats the account server's check: https to a named host, no userinfo, port, query or IP literal."""
    try:
        url = urlsplit(base_url)
    except ValueError:
        return False
    host = url.netloc.lower()
    if url.scheme != "https" or not re.fullmatch(r"[a-z0-9.-]+", host) or url.query or url.fragment:
        return False
    # A numeric last label is how every IPv4 spelling ends (127.1, 2130706433, 0x7f.1).
    return not re.fullmatch(r"\d+|0x[0-9a-f]*", host.rstrip(".").rsplit(".", 1)[-1])


def _parse(response: httpx.Response) -> dict[str, object]:
    try:
        message = response.json()["choices"][0]["message"]
        if message.get("tool_calls") or message.get("function_call"):
            raise RoutedFailure("SCHEMA_INVALID")
        result = json.loads(message["content"])
    except (ValueError, LookupError, TypeError, AttributeError, RecursionError):
        raise RoutedFailure("SCHEMA_INVALID") from None
    if not isinstance(result, dict):
        raise RoutedFailure("SCHEMA_INVALID")
    return result


class CompatibleChat:
    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def complete_json(
        self, route: RouteSecret, system: str, user: str, schema: dict[str, object], timeout_s: float
    ) -> dict[str, object]:
        if not _safe_destination(route.baseUrl):
            raise ProbeFailure("PROVIDER_UNAVAILABLE", "destination_rejected")
        body = {
            "model": route.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {"type": "json_schema", "json_schema": {"name": "sva", "strict": True, "schema": schema}},
            "temperature": 0,
            "stream": False,
        }
        try:
            # httpx timeouts are per read or write; asyncio bounds the whole call.
            async with asyncio.timeout(timeout_s), httpx.AsyncClient(
                transport=self._transport, timeout=timeout_s, follow_redirects=False
            ) as client:
                response = await client.post(
                    route.baseUrl.rstrip("/") + "/chat/completions",
                    json=body,
                    headers={"Authorization": f"Bearer {route.key}"},
                )
        except (TimeoutError, httpx.TimeoutException):
            raise RoutedFailure("PROVIDER_TIMEOUT") from None
        # ValueError covers a key that cannot be encoded as a header; its text would contain the key.
        except (httpx.HTTPError, httpx.InvalidURL, ValueError):
            raise RoutedFailure("PROVIDER_UNAVAILABLE") from None
        if response.status_code in (401, 403):
            raise ProbeFailure("PROVIDER_UNAVAILABLE", "auth_failed")
        if response.status_code != 200:
            raise RoutedFailure("PROVIDER_UNAVAILABLE")
        return _parse(response)
