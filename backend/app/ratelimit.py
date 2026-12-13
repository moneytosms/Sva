"""In-memory caps on paid provider calls, per caller. One process, so no shared store."""

from __future__ import annotations

import time
from collections import deque
from collections.abc import Callable

from fastapi import Request


def client_id(request: Request) -> str:
    # Caddy is the only ingress and sets X-Forwarded-For to the caller; the rightmost entry is the one it added.
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


class Limiter:
    def __init__(self, limit: Callable[[], int], window_s: float):
        self.limit, self.window = limit, window_s
        self._recent: dict[str, deque[float]] = {}

    def limited(self, client: str) -> bool:
        now = time.monotonic()
        for k in [k for k, q in self._recent.items() if not q or now - q[-1] > self.window]:
            del self._recent[k]
        q = self._recent.setdefault(client, deque())
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit():
            return True
        q.append(now)
        return False
