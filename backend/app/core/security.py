"""Supabase JWT verification + role-based access control."""
from dataclasses import dataclass
import jwt
from jwt import PyJWKClient
from cachetools import TTLCache
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.core.db import get_db

bearer = HTTPBearer(auto_error=False)
_settings = get_settings()
_jwks = (PyJWKClient(f"{_settings.supabase_url}/auth/v1/.well-known/jwks.json")
         if _settings.supabase_url else None)
_roles_cache: TTLCache = TTLCache(maxsize=2048, ttl=60)  # roles re-read every 60s

ROLES = {"admin", "learner", "mentor", "instructor"}


@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str | None
    roles: frozenset[str]


def _unauthorized(detail: str = "Invalid or expired token") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail,
                         headers={"WWW-Authenticate": "Bearer"})


def decode_token(token: str) -> dict:
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":  # legacy projects
            if not _settings.supabase_jwt_secret:
                raise _unauthorized()
            return jwt.decode(token, _settings.supabase_jwt_secret,
                              algorithms=["HS256"], audience="authenticated")
        if _jwks is None:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                                "SUPABASE_URL is required to verify access tokens")
        key = _jwks.get_signing_key_from_jwt(token).key  # ES256 / RS256
        return jwt.decode(token, key, algorithms=["ES256", "RS256"],
                          audience="authenticated")
    except jwt.PyJWTError:
        raise _unauthorized()


def _load_roles(user_id: str, claims: dict | None = None) -> frozenset[str]:
    if user_id in _roles_cache:
        return _roles_cache[user_id]
    db = get_db()
    if claims is not None:
        # An access token stays valid for up to an hour after its account is deleted. Without
        # this check, the next request would quietly re-create the profile and learner role.
        deleted = (db.table("audit_log").select("id").eq("action", "delete_account")
                   .eq("entity_id", user_id).limit(1).execute().data)
        if deleted:
            raise _unauthorized("This account has been deleted.")
        metadata = claims.get("user_metadata") or {}
        email = claims.get("email")
        full_name = metadata.get("full_name") or (email.split("@", 1)[0] if email else None) or "Learner"
        db.table("profiles").upsert({"id": user_id, "full_name": full_name, "email": email},
                                     on_conflict="id").execute()
        db.table("user_roles").upsert({"user_id": user_id, "role": "learner"},
                                       on_conflict="user_id,role").execute()
    rows = db.table("user_roles").select("role").eq("user_id", user_id).execute().data
    roles = frozenset(r["role"] for r in rows)
    _roles_cache[user_id] = roles
    return roles


def forget_roles(user_id: str) -> None:
    """Drop cached roles so a role change applies on the user's next request (this process)."""
    _roles_cache.pop(user_id, None)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> CurrentUser:
    if creds is None:
        raise _unauthorized("Missing bearer token")
    claims = decode_token(creds.credentials)
    uid = claims.get("sub")
    if not uid:
        raise _unauthorized()
    return CurrentUser(id=uid, email=claims.get("email"), roles=_load_roles(uid, claims))


def require_roles(*allowed: str):
    """Dependency factory: dependencies=[Depends(require_roles('admin'))]"""
    assert set(allowed) <= ROLES, f"Unknown role in {allowed}"

    def checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.roles & set(allowed):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions")
        return user

    return checker
