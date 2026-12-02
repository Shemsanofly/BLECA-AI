import asyncio

from fastapi import APIRouter, Depends, Response

from app.core.security import CurrentUser, require_roles
from app.schemas.agents import TutorConversationDetail, TutorConversationSummary
from app.services import tutor_service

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
