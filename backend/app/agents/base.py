"""Base class: every agent gets role checks, validation, rate limiting,
timeouts, error handling and activity logging for free."""
import asyncio
import time
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Generic, TypeVar

from fastapi import HTTPException
from pydantic import BaseModel, ValidationError

from app.agents.llm import Usage
from app.core.config import get_settings
from app.core.db import get_db
from app.core.security import CurrentUser

I = TypeVar("I", bound=BaseModel)
O = TypeVar("O", bound=BaseModel)
_s = get_settings()


@dataclass
class AgentResult(Generic[O]):
    output: O
    run_id: str


class BaseAgent(ABC, Generic[I, O]):
    name: str
    allowed_roles: frozenset[str]
    input_model: type[I]
    output_model: type[O]

    @abstractmethod
    async def run(self, user: CurrentUser, inp: I, usage: Usage) -> O:
        """Agents PROPOSE. They never write sensitive records."""

    # ---- infrastructure ----
    def _rate_limit(self, user_id: str) -> None:
        since = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        n = (get_db().table("ai_agent_runs").select("id", count="exact")
             .eq("user_id", user_id).gte("created_at", since).execute().count or 0)
        if n >= _s.ai_rate_limit_per_hour:
            raise HTTPException(429, "AI usage limit reached. Please try again later.")

    def _log(self, run_id, user_id, inp, out, status, error, usage: Usage, t0) -> None:
        get_db().table("ai_agent_runs").insert({
            "id": run_id, "agent": self.name, "user_id": user_id,
            "input": inp, "output": out, "status": status, "error": error,
            "model": usage.model, "tokens_in": usage.tokens_in,
            "tokens_out": usage.tokens_out,
            "latency_ms": int((time.perf_counter() - t0) * 1000),
        }).execute()

    async def execute(self, user: CurrentUser, raw: dict) -> AgentResult[O]:
        if not user.roles & self.allowed_roles:
            raise HTTPException(403, "Insufficient permissions")
        try:
            inp = self.input_model.model_validate(raw)
        except ValidationError as e:
            raise HTTPException(422, e.errors(include_url=False))
        await asyncio.to_thread(self._rate_limit, user.id)

        run_id, usage, t0 = str(uuid.uuid4()), Usage(), time.perf_counter()
        try:
            out = await asyncio.wait_for(self.run(user, inp, usage), _s.ai_timeout_seconds)
            await asyncio.to_thread(self._log, run_id, user.id, inp.model_dump(mode="json"),
                                    out.model_dump(mode="json"), "success", None, usage, t0)
            return AgentResult(out, run_id)
        except HTTPException as e:  # permission / business-rule block
            await asyncio.to_thread(self._log, run_id, user.id, inp.model_dump(mode="json"),
                                    None, "blocked", str(e.detail), usage, t0)
            raise
        except Exception as e:  # model error, timeout, bad JSON...
            await asyncio.to_thread(self._log, run_id, user.id, inp.model_dump(mode="json"),
                                    None, "error", repr(e)[:500], usage, t0)
            raise HTTPException(502, "The AI service had a problem. Please try again.")
