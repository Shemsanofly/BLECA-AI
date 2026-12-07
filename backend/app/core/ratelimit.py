"""Small in-memory rate limiter (per server instance), for public and expensive endpoints.

Not a defence against a determined distributed attacker, but it stops casual abuse such
as guessing certificate codes or flooding the error-report endpoint.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


class RateLimiter:
    def __init__(self, limit: int, window_seconds: float, clock=time.monotonic):
        self.limit, self.window, self.clock = limit, window_seconds, clock
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = self.clock()
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] <= now - self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                return False
            hits.append(now)
            if len(self._hits) > 10_000:  # keep memory bounded
                for k in [k for k, v in self._hits.items() if not v][:5_000]:
                    del self._hits[k]
            return True

    def check(self, key: str) -> None:
        if not self.allow(key):
            raise HTTPException(429, "Too many requests. Please wait a moment and try again.",
                                headers={"Retry-After": str(int(self.window))})


def client_ip(request: Request) -> str:
    """The caller's address, for rate limits.

    Each proxy appends the address it received the request from to X-Forwarded-For, so only
    the last TRUSTED_PROXY_HOPS entries were written by our own proxies; anything to their
    left came from the caller and can be made up. With one proxy in front (Render), the
    right-most entry is the real client. With 0, the header is ignored.
    """
    from app.core.config import get_settings
    hops = get_settings().trusted_proxy_hops
    direct = request.client.host if request.client else "unknown"
    if hops <= 0:
        return direct
    entries = [e.strip() for e in request.headers.get("x-forwarded-for", "").split(",") if e.strip()]
    if not entries:
        return direct
    return entries[-hops] if len(entries) >= hops else entries[0]


certificate_lookups = RateLimiter(limit=30, window_seconds=60)
client_error_reports = RateLimiter(limit=20, window_seconds=60)
data_exports = RateLimiter(limit=5, window_seconds=3600)
