from fastapi import APIRouter, Depends, HTTPException
from app.core.db import get_db
from app.core.security import CurrentUser, ROLES, require_roles
from app.schemas.user import RoleAssign

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/roles", status_code=201)
def assign_role(body: RoleAssign, admin: CurrentUser = Depends(require_roles("admin"))):
    if body.role not in ROLES:
        raise HTTPException(422, f"role must be one of {sorted(ROLES)}")
    db = get_db()
    db.table("user_roles").upsert({"user_id": body.user_id, "role": body.role}).execute()
    db.table("audit_log").insert({
        "actor_id": admin.id, "action": "assign_role", "entity": "user_roles",
        "entity_id": body.user_id, "details": {"role": body.role},
    }).execute()
    return {"ok": True}
