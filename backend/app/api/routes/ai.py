import asyncio
import json
import logging

from fastapi import APIRouter, BackgroundTasks, Depends
from fastapi.responses import StreamingResponse

from app.agents import orchestrator
from app.agents.base import AgentResult, AgentStreamError
from app.core.security import CurrentUser, require_roles
from app.schemas.agents import (ProfileAnalysis, ProfilingInput, RoadmapInput,
                                TutorInput, TutorOutput)
from app.services import course_management, ingestion, roadmap_service, tutor_service

router = APIRouter(prefix="/ai", tags=["ai"])
_log = logging.getLogger(__name__)


@router.post("/profile-analysis", response_model=ProfileAnalysis)
async def profile_analysis(body: ProfilingInput, user: CurrentUser = Depends(require_roles("learner"))):
    res = await orchestrator.run("profiling", user, body.model_dump())
    return res.output


@router.post("/roadmap")
async def generate_roadmap(body: RoadmapInput, user: CurrentUser = Depends(require_roles("learner"))):
    res = await orchestrator.run("roadmap", user, body.model_dump())
    roadmap_id = await asyncio.to_thread(roadmap_service.save_roadmap, user.id, res.output, res.run_id)
    return {"roadmap_id": roadmap_id, "rationale": res.output.rationale}


@router.post("/tutor", response_model=TutorOutput)
async def ask_tutor(body: TutorInput, user: CurrentUser = Depends(require_roles("learner"))):
    res = await orchestrator.run("tutor", user, body.model_dump())
    conv_id = await asyncio.to_thread(tutor_service.save_turn, user.id, body.conversation_id,
                                      body.course_id, body.question, res.output)
    res.output.conversation_id = conv_id
    return res.output


def _sse(event: str, data: dict) -> str:
    """One server-sent event. json.dumps never emits raw newlines, so data stays on one line."""
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/tutor/stream")
async def ask_tutor_stream(body: TutorInput, user: CurrentUser = Depends(require_roles("learner"))):
    """Like POST /ai/tutor, but the answer arrives as server-sent events while it is written:
    `delta` events carry text pieces ({"text": ...}); a final `done` event carries the saved
    reply (same shape as POST /ai/tutor); `error` ({"detail": ...}) replaces `done` on failure.
    Access, validation and usage-limit errors are ordinary HTTP errors sent before streaming."""
    pieces = await orchestrator.stream("tutor", user, body.model_dump())

    async def events():
        try:
            async for item in pieces:
                if isinstance(item, AgentResult):
                    out = item.output
                    out.conversation_id = await asyncio.to_thread(
                        tutor_service.save_turn, user.id, body.conversation_id, body.course_id, body.question, out)
                    yield _sse("done", out.model_dump(mode="json"))
                else:
                    yield _sse("delta", {"text": item})
        except AgentStreamError as e:
            yield _sse("error", {"detail": str(e)})
        except Exception:
            _log.exception("Tutor stream failed after the answer was generated")
            yield _sse("error", {"detail": "Could not save this conversation. Please try again."})

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"})


@router.post("/materials/{material_id}/approve-and-ingest", status_code=202)
async def approve_material(material_id: str, background: BackgroundTasks,
                           user: CurrentUser = Depends(require_roles("admin", "instructor"))):
    """Start indexing in the background; poll the course to see ingest_status."""
    await asyncio.to_thread(course_management.ensure_material_access, user.id, user.roles, material_id)
    await asyncio.to_thread(ingestion.start_ingest, material_id)
    background.add_task(ingestion.run_ingest, material_id, user.id)
    return {"material_id": material_id, "ingest_status": "processing"}
