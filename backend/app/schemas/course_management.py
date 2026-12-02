from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class CourseCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=4000)
    level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    language: Literal["en", "sw"] = "en"


class CourseUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    level: Literal["beginner", "intermediate", "advanced"] | None = None
    language: Literal["en", "sw"] | None = None


class ModuleCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)


class ModuleUpdateIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)


class LessonCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(default="", max_length=30000)


class LessonUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, max_length=30000)


class ReorderIn(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=500)


class QuizOptionIn(BaseModel):
    id: str = Field(min_length=1, max_length=80)
    text: str = Field(min_length=1, max_length=500)

    @field_validator("id", "text")
    @classmethod
    def strip_nonempty(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty.")
        return value


class QuizQuestionIn(BaseModel):
    type: Literal["mcq", "multi"]
    prompt: str = Field(min_length=1, max_length=2000)
    options: list[QuizOptionIn] = Field(min_length=2, max_length=12)
    correct_answer: str | list[str]
    points: float = Field(default=1, gt=0, le=100)

    @field_validator("prompt")
    @classmethod
    def strip_prompt(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question text cannot be empty.")
        return value

    @model_validator(mode="after")
    def validate_answer(self):
        option_ids = [option.id for option in self.options]
        if len(option_ids) != len(set(option_ids)):
            raise ValueError("Option IDs must be unique.")
        if self.type == "mcq":
            if not isinstance(self.correct_answer, str) or self.correct_answer not in option_ids:
                raise ValueError("A multiple-choice question needs one valid correct option.")
        elif (not isinstance(self.correct_answer, list) or not self.correct_answer
              or len(self.correct_answer) != len(set(self.correct_answer))
              or not set(self.correct_answer).issubset(option_ids)):
            raise ValueError("A multi-select question needs valid correct option IDs.")
        return self


class CourseQuizIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    pass_mark: float = Field(default=70, ge=0, le=100)
    questions: list[QuizQuestionIn] = Field(min_length=1, max_length=100)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Assessment title cannot be empty.")
        return value
