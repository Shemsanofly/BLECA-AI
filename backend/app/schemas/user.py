from typing import Literal

from pydantic import BaseModel, Field


class MeOut(BaseModel):
    id: str
    email: str | None
    roles: list[str]
    full_name: str | None = None
    preferred_language: str = "en"


Role = Literal["admin", "learner", "mentor", "instructor"]


class RoleAssign(BaseModel):
    user_id: str = Field(min_length=1, max_length=64)
    role: Role


class UserSummary(BaseModel):
    id: str
    full_name: str | None = None
    email: str | None = None
    roles: list[str]
