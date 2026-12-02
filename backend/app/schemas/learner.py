from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


class LearnerProfileIn(BaseModel):
    interests: list[str] = Field(min_length=1, max_length=10)
    goals: str = Field(min_length=3, max_length=1000)
    education_level: str = Field(default="", max_length=100)
    current_level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    preferred_language: Literal["en", "sw"] = "en"
    consent: bool

    @field_validator("consent")
    @classmethod
    def must_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Consent to data processing is required")
        return v


class SubmitIn(BaseModel):
    answers: dict[str, Any]
