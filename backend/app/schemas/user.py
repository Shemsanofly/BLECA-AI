from pydantic import BaseModel


class MeOut(BaseModel):
    id: str
    email: str | None
    roles: list[str]
    full_name: str | None = None
    preferred_language: str = "en"


class RoleAssign(BaseModel):
    user_id: str
    role: str
