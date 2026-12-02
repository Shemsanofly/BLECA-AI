"""Request bodies for reviews, mentoring and certificates."""
from datetime import datetime

from pydantic import BaseModel, Field


class WrittenGradeIn(BaseModel):
    points: float = Field(ge=0, le=100)
    comment: str | None = Field(default=None, max_length=2000)


class ReviewIn(BaseModel):
    grades: dict[str, WrittenGradeIn] = Field(min_length=1, max_length=200)


class MentorProfileIn(BaseModel):
    bio: str = Field(default="", max_length=2000)
    expertise: list[str] = Field(default_factory=list, max_length=20)
    capacity: int = Field(default=5, ge=0, le=50)
    is_active: bool = True


class AssignMentorIn(BaseModel):
    learner_id: str = Field(min_length=1, max_length=64)
    mentor_id: str = Field(min_length=1, max_length=64)


class SessionIn(BaseModel):
    scheduled_at: datetime
    notes: str = Field(default="", max_length=4000)


class MarkReadIn(BaseModel):
    ids: list[str] | None = Field(default=None, max_length=200)  # None marks everything read


class EmailPreferenceIn(BaseModel):
    email_notifications: bool
