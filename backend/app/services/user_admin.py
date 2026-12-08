"""Admin user lookup and role management."""
from uuid import UUID

from fastapi import HTTPException

from app.core.db import get_db

_ROLE_ORDER = ["admin", "instructor", "mentor", "learner"]
SEARCH_LIMIT = 20


def _uuid_or_none(value: str) -> str | None:
    try:
        return str(UUID(value.strip()))
    except ValueError:
        return None


def _with_roles(db, profiles: list[dict]) -> list[dict]:
    ids = [p["id"] for p in profiles]
    roles: dict[str, set[str]] = {i: set() for i in ids}
    for row in db.table("user_roles").select("user_id,role").in_("user_id", ids).execute().data:
        roles.setdefault(row["user_id"], set()).add(row["role"])
    return [{"id": p["id"], "full_name": p.get("full_name"), "email": p.get("email"),
             "roles": [r for r in _ROLE_ORDER if r in roles.get(p["id"], set())]} for p in profiles]


def search_users(query: str) -> list[dict]:
    """Find users by email, name, or exact user ID (case-insensitive substring match)."""
    query = " ".join(query.split())
    if len(query) < 2:
        raise HTTPException(422, "Type at least 2 characters to search.")
    db = get_db()
    exact_id = _uuid_or_none(query)
    if exact_id:
        rows = db.table("profiles").select("id,full_name,email").eq("id", exact_id).limit(1).execute().data
        return _with_roles(db, rows)
    # Escape LIKE wildcards so a search for "a_b" or "100%" matches literally.
    pattern = "%" + query.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    rows = db.fetch_all("""
        select id, full_name, email from profiles
        where lower(coalesce(email, '')) like :p escape '\\' or lower(full_name) like :p escape '\\'
        order by (lower(coalesce(email, '')) = :exact) desc, full_name
        limit :limit""", {"p": pattern, "exact": query.lower(), "limit": SEARCH_LIMIT})
    return _with_roles(db, rows)


def _profile(db, user_id: str) -> dict:
    uid = _uuid_or_none(user_id)
    rows = db.table("profiles").select("id,full_name,email").eq("id", uid).limit(1).execute().data if uid else []
    if not rows:
        raise HTTPException(404, "User not found.")
    return rows[0]


def _audit(db, actor_id: str, action: str, user_id: str, role: str) -> None:
    db.table("audit_log").insert({"actor_id": actor_id, "action": action, "entity": "user_roles",
                                  "entity_id": user_id, "details": {"role": role}}).execute()


def assign_role(actor_id: str, user_id: str, role: str) -> dict:
    db = get_db()
    profile = _profile(db, user_id)
    db.table("user_roles").upsert({"user_id": profile["id"], "role": role},
                                  on_conflict="user_id,role").execute()
    if role == "mentor":
        # Give a new mentor a default profile so they show up in matching straight away.
        # Upserting only the key leaves a profile the mentor already saved untouched.
        db.table("mentor_profiles").upsert({"user_id": profile["id"]}, on_conflict="user_id").execute()
    _audit(db, actor_id, "assign_role", profile["id"], role)
    return _with_roles(db, [profile])[0]


def remove_role(actor_id: str, user_id: str, role: str) -> dict:
    db = get_db()
    profile = _profile(db, user_id)
    if profile["id"] == actor_id and role == "admin":
        raise HTTPException(409, "You cannot remove your own admin role.")
    db.table("user_roles").delete().eq("user_id", profile["id"]).eq("role", role).execute()
    _audit(db, actor_id, "remove_role", profile["id"], role)
    return _with_roles(db, [profile])[0]
