"""Small in-process rate limiter.

The API runs as a single Uvicorn worker on Render, so an in-memory sliding
window is enough to stop a signed-in client from hammering the expensive
analysis route. Keys are per authenticated token (or per IP when anonymous).
"""

from __future__ import annotations

import hashlib
import math
import time
from collections import deque

from fastapi import Request

from ..config import settings
from ..errors import RateLimitError


class SlidingWindowLimiter:
    def __init__(self, limit: int, window_seconds: int, max_keys: int = 10_000) -> None:
        self.limit = max(1, int(limit))
        self.window = max(1.0, float(window_seconds))
        self.max_keys = max(100, int(max_keys))
        self._hits: dict[str, deque[float]] = {}

    def _prune(self, key: str, now: float) -> deque[float]:
        bucket = self._hits.get(key)
        if bucket is None:
            bucket = deque()
            self._hits[key] = bucket
        cutoff = now - self.window
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        return bucket

    def hit(self, key: str) -> tuple[bool, int]:
        """Record one hit. Returns (allowed, retry_after_seconds)."""
        now = time.monotonic()
        bucket = self._prune(key, now)
        if len(bucket) >= self.limit:
            retry_after = math.ceil(self.window - (now - bucket[0]))
            return False, max(1, retry_after)
        bucket.append(now)
        if len(self._hits) > self.max_keys:
            self._drop_stale(now)
        return True, 0

    def _drop_stale(self, now: float) -> None:
        cutoff = now - self.window
        for key in list(self._hits):
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                self._hits.pop(key, None)

    def reset(self) -> None:
        self._hits.clear()


analysis_limiter = SlidingWindowLimiter(
    settings.rate_limit_analyses, settings.rate_limit_window_seconds
)
auth_limiter = SlidingWindowLimiter(
    settings.rate_limit_auth, settings.rate_limit_window_seconds
)


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",", 1)[0].strip() or "unknown"
    return request.client.host if request.client else "unknown"


def client_key(request: Request, scope: str) -> str:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() == "bearer" and token.strip():
        digest = hashlib.sha256(token.strip().encode("utf-8")).hexdigest()[:24]
        return f"{scope}:token:{digest}"
    return f"{scope}:ip:{_client_ip(request)}"


async def enforce_analysis_limit(request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    allowed, retry_after = analysis_limiter.hit(client_key(request, "analyze"))
    if not allowed:
        raise RateLimitError(
            "Too many checks in a short time. Please wait a moment and try again.",
            retry_after,
        )


async def enforce_auth_limit(request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    allowed, retry_after = auth_limiter.hit(client_key(request, "auth"))
    if not allowed:
        raise RateLimitError(
            "Too many sign-in attempts. Please wait a moment and try again.",
            retry_after,
        )
