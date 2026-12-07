from datetime import datetime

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
    follow_ups: list[str] = []    # up to three short questions the learner might ask next


class TutorSource(BaseModel):
    """An approved-material excerpt the tutor cited, shown to the learner."""
    chunk_id: str
    material_id: str
    material_title: str
    course_id: str | None = None
    course_title: str | None = None
    page_number: int | None = None
    excerpt: str


class EvidenceExcerpt(BaseModel):
    """One excerpt the tutor's search found, with how relevant it was to the question."""
    rank: int
    similarity: float              # cosine similarity, 2 decimals
    material_title: str
    page_number: int | None = None
    excerpt: str
    above_threshold: bool          # relevant enough to be given to the model
    cited: bool                    # the answer cites it


class TutorEvidence(BaseModel):
    """How an answer was checked against the learner's course materials.

    verdict: grounded | no_materials | below_threshold | not_supported
    (see app.services.pure.grounding_verdict)."""
    verdict: str
    threshold: float
    retrieved: list[EvidenceExcerpt] = []


class TutorOutput(BaseModel):
    answer: str
    grounded: bool
    source_chunk_ids: list[str]
    sources: list[TutorSource] = []
    practice_exercise: str | None = None
    follow_ups: list[str] = []
    evidence: TutorEvidence | None = None
    conversation_id: str | None = None
    message_id: str | None = None      # the saved answer, so the learner can rate it


class TutorConversationSummary(BaseModel):
    id: str
    course_id: str | None = None
    course_title: str | None = None
    title: str
    created_at: datetime
    last_message_at: datetime | None = None


class TutorMessageOut(BaseModel):
    id: str
    role: str
    content: str
    grounded: bool = False
    sources: list[TutorSource] = []
    practice_exercise: str | None = None
    follow_ups: list[str] = []
    helpful: bool | None = None
    feedback_comment: str | None = None
    evidence: TutorEvidence | None = None
    created_at: datetime


class TutorConversationDetail(BaseModel):
    id: str
    course_id: str | None = None
    course_title: str | None = None
    messages: list[TutorMessageOut]


class TutorFeedbackIn(BaseModel):
    """`helpful` null clears the rating."""
    helpful: bool | None
    comment: str | None = Field(default=None, max_length=1000)


class TutorFeedbackOut(BaseModel):
    helpful: bool | None
    comment: str | None = None


class TutorReviewItem(BaseModel):
    id: str
    question: str | None = None
    answer: str
    grounded: bool
    helpful: bool | None = None
    comment: str | None = None
    course_id: str | None = None
    course_title: str | None = None
    created_at: datetime


class TutorReviewSummary(BaseModel):
    days: int
    answers: int
    ungrounded: int
    rated: int
    helpful: int
    unhelpful: int


class TutorReview(BaseModel):
    summary: TutorReviewSummary
    items: list[TutorReviewItem]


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
