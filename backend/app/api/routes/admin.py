import asyncio

from fastapi import APIRouter, Depends, Query

from app.core.security import CurrentUser, forget_roles, require_roles
from app.schemas.user import Role, RoleAssign, UserSummary
from app.services import user_admin

router = APIRouter(prefix="/admin", tags=["admin"])
admin_only = Depends(require_roles("admin"))


@router.get("/users", response_model=list[UserSummary])
async def search_users(q: str = Query(min_length=2, max_length=200), admin: CurrentUser = admin_only):
    return await asyncio.to_thread(user_admin.search_users, q)


@router.post("/roles", status_code=201, response_model=UserSummary)
async def assign_role(body: RoleAssign, admin: CurrentUser = admin_only):
    user = await asyncio.to_thread(user_admin.assign_role, admin.id, body.user_id, body.role)
    forget_roles(user["id"])
    return user


@router.delete("/users/{user_id}/roles/{role}", response_model=UserSummary)
async def remove_role(user_id: str, role: Role, admin: CurrentUser = admin_only):
    user = await asyncio.to_thread(user_admin.remove_role, admin.id, user_id, role)
    forget_roles(user["id"])
    return user
