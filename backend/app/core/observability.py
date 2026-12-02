"""Error reporting (any Sentry-compatible service) and request logging.

Set SENTRY_DSN to turn on error reporting; without it nothing is sent anywhere.
Personal data is not sent: no request bodies, cookies, auth headers or IP addresses.
"""
import logging
import os
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware

_log = logging.getLogger("bleca.request")

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
}


def init_error_reporting(dsn: str | None, environment: str, sample_rate: float) -> bool:
    if not dsn:
        return False
    import sentry_sdk
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        release=os.environ.get("RENDER_GIT_COMMIT") or os.environ.get("GIT_COMMIT"),
        send_default_pii=False,
        traces_sample_rate=sample_rate,
    )
    return True


def report(message: str, context: dict) -> None:
    """Send a message to error reporting if it is configured; always log it."""
    _log.error("%s %s", message, context)
    try:
        import sentry_sdk
        if sentry_sdk.get_client().is_active():
            with sentry_sdk.new_scope() as scope:
                scope.set_context("client", context)
                scope.set_tag("source", "frontend")
                sentry_sdk.capture_message(message, level="error")
    except Exception:  # error reporting must never cause an error
        pass


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Adds a request ID and security headers, and logs one line per request (no personal data)."""

    async def dispatch(self, request, call_next):
        request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:16]
        start = time.perf_counter()
        response = await call_next(request)
        ms = int((time.perf_counter() - start) * 1000)
        response.headers["X-Request-ID"] = request_id
        for name, value in SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        if request.url.path not in ("/health", "/health/ready"):
            _log.info("%s %s %s %dms id=%s", request.method, request.url.path, response.status_code, ms, request_id)
        return response
