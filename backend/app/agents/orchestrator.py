"""Central AI service: routes requests to specialised agents.
Add new agents (mentor_match, opportunity, assessment) by registering them here."""
from fastapi import HTTPException

from app.agents.assessment import AssessmentAgent
from app.agents.base import AgentResult, BaseAgent
from app.agents.profiling import ProfilingAgent
from app.agents.roadmap import RoadmapAgent
from app.agents.tutor import TutorAgent
from app.core.security import CurrentUser

_REGISTRY: dict[str, BaseAgent] = {a.name: a for a in (ProfilingAgent(), AssessmentAgent(), RoadmapAgent(), TutorAgent())}


async def run(agent_name: str, user: CurrentUser, payload: dict) -> AgentResult:
    agent = _REGISTRY.get(agent_name)
    if agent is None:
        raise HTTPException(404, f"Unknown agent '{agent_name}'")
    return await agent.execute(user, payload)


async def stream(agent_name: str, user: CurrentUser, payload: dict):
    """Streaming variant of run(); see BaseAgent.execute_stream."""
    agent = _REGISTRY.get(agent_name)
    if agent is None:
        raise HTTPException(404, f"Unknown agent '{agent_name}'")
    return await agent.execute_stream(user, payload)
