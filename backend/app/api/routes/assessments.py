import asyncio

from fastapi import APIRouter, Depends, HTTPException

from app.agents import orchestrator
from app.core.security import CurrentUser, require_roles
from app.schemas.learner import SubmitIn
from app.services import assessment_service as svc

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.post("/placement/start")
async def start(user: CurrentUser = Depends(require_roles("learner"))):
    return await asyncio.to_thread(svc.start_placement, user.id)


@router.post("/courses/{course_id}/start")
async def start_course_quiz(course_id: str, user: CurrentUser = Depends(require_roles("learner"))):
    return await asyncio.to_thread(svc.start_course_quiz, user.id, course_id)


@router.post("/attempts/{attempt_id}/submit")
async def submit(attempt_id: str, body: SubmitIn, user: CurrentUser = Depends(require_roles("learner"))):
    await asyncio.to_thread(svc.store_answers, user.id, attempt_id, body.answers)
    review = None
    attempt, _ = await asyncio.to_thread(svc.load_attempt, user.id, attempt_id)
    assessment = (await asyncio.to_thread(
        lambda: svc.get_assessment_type(attempt["assessment_id"])
    ))
    if assessment == "placement":
        try:  # AI feedback is best-effort; scoring never depends on it
            review = (await orchestrator.run("assessment", user, {"attempt_id": attempt_id})).output
        except HTTPException as e:
            if e.status_code in (403, 404):
                raise
    return await asyncio.to_thread(svc.finalize, user.id, attempt_id, review)
