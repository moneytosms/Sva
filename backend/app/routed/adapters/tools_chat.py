"""OpenAI-style chat completions with tools, for the Ayu agent. Never logs or echoes content.

Sarvam (https://docs.sarvam.ai/api/token-factory/chat-completions) and Smallest Electron
(https://docs.smallest.ai/waves/documentation/llm-electron/tool-function-calling) both take
`tools` + `tool_choice: "auto"` and answer with `finish_reason: "tool_calls"`.
"""

from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass, field

import httpx

from ..types import RoutedFailure


@dataclass(frozen=True)
class ToolRoute:
    base_url: str
    model: str
    key: str = field(repr=False)


@dataclass(frozen=True)
class ToolCall:
    id: str
    name: str
    args: dict[str, object]


@dataclass(frozen=True)
class ToolsResult:
    text: str | None
    call: ToolCall | None


def _parse(response: httpx.Response) -> ToolsResult:
    try:
        message = response.json()["choices"][0]["message"]
        calls = message.get("tool_calls") or []
        if calls:
            # parallel_tool_calls is a hint some providers ignore: act on the first call only.
            first = calls[0]
            raw = first["function"].get("arguments") or "{}"
            args = json.loads(raw) if isinstance(raw, str) else raw
            if not isinstance(args, dict):
                raise RoutedFailure("SCHEMA_INVALID")
            return ToolsResult(None, ToolCall(str(first.get("id") or "call_0"), str(first["function"]["name"]), args))
        content = message.get("content")
        if not isinstance(content, str) or not content.strip():
            raise RoutedFailure("SCHEMA_INVALID")
        return ToolsResult(content.strip(), None)
    except (ValueError, LookupError, TypeError, AttributeError, RecursionError):
        raise RoutedFailure("SCHEMA_INVALID") from None


async def complete_tools(
    route: ToolRoute, system: str, messages: list[dict[str, object]], tools: list[dict[str, object]],
    timeout_s: float, transport: httpx.AsyncBaseTransport | None = None,
) -> ToolsResult:
    body: dict[str, object] = {
        "model": route.model,
        "messages": [{"role": "system", "content": system}, *messages],
        "temperature": 0,
        "stream": False,
    }
    if tools:
        body |= {"tools": tools, "tool_choice": "auto", "parallel_tool_calls": False}
    headers = {"Authorization": f"Bearer {route.key}"} if route.key else {}
    try:
        # httpx timeouts are per read or write; asyncio bounds the whole call.
        async with asyncio.timeout(timeout_s), httpx.AsyncClient(
            transport=transport, timeout=timeout_s, follow_redirects=False
        ) as client:
            response = await client.post(route.base_url.rstrip("/") + "/chat/completions", json=body, headers=headers)
    except (TimeoutError, httpx.TimeoutException):
        raise RoutedFailure("PROVIDER_TIMEOUT") from None
    # ValueError covers a key that cannot be encoded as a header; its text would contain the key.
    except (httpx.HTTPError, httpx.InvalidURL, ValueError):
        raise RoutedFailure("PROVIDER_UNAVAILABLE") from None
    # Sarvam answers 402 insufficient_quota_error when the credit balance is empty.
    if response.status_code == 402:
        raise RoutedFailure("PROVIDER_CREDITS")
    if response.status_code != 200:
        raise RoutedFailure("PROVIDER_UNAVAILABLE")
    return _parse(response)
