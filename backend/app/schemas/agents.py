from pydantic import BaseModel, Field


# ---- Profiling ----
class ProfilingInput(BaseModel):
    interests: list[str] = Field(min_length=1, max_length=10)
    goals: str = Field(min_length=3, max_length=1000)
    education_level: str = Field(default="", max_length=100)
    self_reported_level: str = Field(default="beginner", max_length=30)


class ProfileAnalysis(BaseModel):
    summary: str
    suggested_level: str          # beginner | intermediate | advanced
    recommended_track: str
    focus_skills: list[str]       # validated against skills table
    assessment_focus_skills: list[str]


# ---- Roadmap ----
class RoadmapInput(BaseModel):
    hours_per_week: int = Field(default=5, ge=1, le=60)
    notes: str = Field(default="", max_length=500)


class RoadmapItemDraft(BaseModel):
    course_id: str
    skill_name: str
    reason: str


class RoadmapDraft(BaseModel):
    rationale: str
    items: list[RoadmapItemDraft]


# ---- Tutor ----
class TutorInput(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    course_id: str | None = None
    conversation_id: str | None = None


class TutorLLMOut(BaseModel):
    answer: str
    grounded: bool                # True only if answer is supported by materials
    cited_numbers: list[int]      # which numbered excerpts were used
    practice_exercise: str        # empty string if none


class TutorOutput(BaseModel):
    answer: str
    grounded: bool
    source_chunk_ids: list[str]
    practice_exercise: str | None = None
    conversation_id: str | None = None


# ---- Assessment ----
class AssessmentInput(BaseModel):
    attempt_id: str


class ShortGrade(BaseModel):
    question_id: str
    points_awarded: float
    comment: str


class AssessmentReview(BaseModel):
    short_answer_grades: list[ShortGrade]   # clamped by backend
    feedback: str
    strengths: list[str]
    gaps: list[str]
