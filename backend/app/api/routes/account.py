"""A person's own account: download their data, delete the account, report client errors."""
import asyncio
import json
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field

from app.core.observability import report
from app.core.ratelimit import client_error_reports, client_ip, data_exports
from app.core.security import CurrentUser, forget_roles, get_current_user
from app.services import privacy_service

router = APIRouter(tags=["account"])
signed_in = Depends(get_current_user)


class DeleteAccountIn(BaseModel):
    confirm: str = Field(description='Must be the word "DELETE"')


@router.get("/me/export")
async def export_my_data(user: CurrentUser = signed_in):
    data_exports.check(f"export:{user.id}")
    data = await asyncio.to_thread(privacy_service.export, user.id)
    name = f"bleca-my-data-{datetime.now(timezone.utc):%Y-%m-%d}.json"
    return Response(json.dumps(data, default=str, indent=2, ensure_ascii=False), media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store"})


@router.delete("/me", status_code=204)
async def delete_my_account(body: DeleteAccountIn, user: CurrentUser = signed_in):
    if body.confirm != "DELETE":
        from fastapi import HTTPException
        raise HTTPException(422, 'Type DELETE to confirm.')
    await asyncio.to_thread(privacy_service.delete_account, user.id, user.roles)
    forget_roles(user.id)
    return Response(status_code=204)


class ClientErrorIn(BaseModel):
    message: str = Field(max_length=1000)
    stack: str | None = Field(default=None, max_length=8000)
    path: str | None = Field(default=None, max_length=500)
    kind: str = Field(default="error", max_length=40)


_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_TOKEN = re.compile(r"\b(?:eyJ[\w-]+\.[\w-]+\.[\w-]+|[A-Za-z0-9_-]{32,})\b")


def scrub(value: str | None) -> str | None:
    """Remove email addresses, tokens and query strings before an error report leaves the server."""
    if value is None:
        return None
    value = _EMAIL.sub("[email]", value)
    value = _TOKEN.sub("[token]", value)
    return re.sub(r"\?[^\s)]*", "", value)


@router.post("/client-errors", status_code=204)
async def client_error(body: ClientErrorIn, request: Request):
    """Public: the frontend reports its crashes here, so it needs no monitoring script of its own."""
    client_error_reports.check(f"client-errors:{client_ip(request)}")
    report(f"Frontend {body.kind}: {scrub(body.message)}", {
        "path": scrub(body.path), "stack": scrub(body.stack)[:4000] if body.stack else None,
        "user_agent": (request.headers.get("user-agent") or "")[:300],
    })
    return Response(status_code=204)
