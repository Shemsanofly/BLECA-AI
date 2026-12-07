"""Refuse request bodies above a size limit before they are read into memory or spooled to disk.

FastAPI reads a whole JSON or multipart body before a route runs, so a route-level size check
comes too late to protect the server. This ASGI middleware checks Content-Length up front and
also counts the bytes of bodies sent without one (chunked), answering 413 once the limit is passed.
"""
import re

from fastapi import HTTPException
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.services.course_management_rules import MAX_PDF_BYTES

DEFAULT_LIMIT = 2 * 1024 * 1024
# The material upload carries a PDF plus a small multipart envelope.
UPLOAD_LIMIT = MAX_PDF_BYTES + 256 * 1024
_UPLOAD_PATH = re.compile(r"^/api/v1/admin/courses/[^/]+/materials/?$")
_TOO_LARGE = "This request is too large."


def limit_for(path: str) -> int:
    return UPLOAD_LIMIT if _UPLOAD_PATH.match(path) else DEFAULT_LIMIT


class BodySizeLimitMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = limit_for(scope.get("path", ""))
        declared = dict(scope.get("headers") or []).get(b"content-length")
        if declared is not None:
            try:
                too_big = int(declared) > limit
            except ValueError:
                too_big = False
            if too_big:
                return await JSONResponse({"detail": _TOO_LARGE}, status_code=413)(scope, receive, send)

        seen, exceeded, replaced = 0, False, False

        async def counted() -> dict:
            nonlocal seen, exceeded
            message = await receive()
            if message["type"] == "http.request":
                seen += len(message.get("body", b""))
                if seen > limit:
                    exceeded = True
                    raise HTTPException(413, _TOO_LARGE)
            return message

        async def guarded_send(message: dict) -> None:
            # The body parser may turn the error above into its own 400; answer 413 instead.
            nonlocal replaced
            if exceeded and message["type"] == "http.response.start" and not replaced:
                replaced = True
                return await JSONResponse({"detail": _TOO_LARGE}, status_code=413)(scope, receive, send)
            if not replaced:
                await send(message)

        await self.app(scope, counted, guarded_send)
