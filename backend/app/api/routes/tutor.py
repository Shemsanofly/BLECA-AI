import asyncio

from fastapi import APIRouter, Depends, Query, Response

from app.core.security import CurrentUser, require_roles
from app.schemas.agents import (TutorConversationDetail, TutorConversationSummary, TutorFeedbackIn,
                                TutorFeedbackOut, TutorReview)
from app.services import tutor_review, tutor_service

router = APIRouter(prefix="/tutor", tags=["tutor"])
learner = Depends(require_roles("learner"))


@router.get("/conversations", response_model=list[TutorConversationSummary])
async def list_conversations(user: CurrentUser = learner):
    return await asyncio.to_thread(tutor_service.list_conversations, user.id)


@router.get("/conversations/{conversation_id}", response_model=TutorConversationDetail)
async def get_conversation(conversation_id: str, user: CurrentUser = learner):
    return await asyncio.to_thread(tutor_service.get_conversation, user.id, conversation_id)


@router.delete("/conversations/{conversation_id}", status_code=204)
async def delete_conversation(conversation_id: str, user: CurrentUser = learner):
    await asyncio.to_thread(tutor_service.delete_conversation, user.id, conversation_id)
    return Response(status_code=204)


@router.put("/messages/{message_id}/feedback", response_model=TutorFeedbackOut)
async def rate_answer(message_id: str, body: TutorFeedbackIn, user: CurrentUser = learner):
    return await asyncio.to_thread(tutor_service.set_feedback, user.id, message_id, body.helpful, body.comment)


@router.get("/review", response_model=TutorReview)
async def review_answers(which: tutor_review.Filter = Query("unhelpful", alias="filter"),
                         days: int = Query(30, ge=1, le=365),
                         user: CurrentUser = Depends(require_roles("admin", "instructor"))):
    """Answers for staff to check: rated unhelpful, given without course sources, or rated helpful."""
    return await asyncio.to_thread(tutor_review.review, user.id, user.roles, which, days)
