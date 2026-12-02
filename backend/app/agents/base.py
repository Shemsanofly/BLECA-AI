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
from sqlalchemy import text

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
    def _reserve(self, run_id: str, user_id: str, inp: dict) -> None:
        """Enforce the hourly limit and record this run as 'running', atomically.

        The count and the insert share one transaction holding a per-user lock,
        so concurrent requests cannot all pass the check before any is recorded.
        """
        db = get_db()
        since = datetime.now(timezone.utc) - timedelta(hours=1)
        with db.transaction() as conn:
            if conn.dialect.name == "postgresql":
                conn.execute(text("select pg_advisory_xact_lock(hashtext(:key))"),
                             {"key": f"ai_rate_limit:{user_id}"})
            n = (db.table("ai_agent_runs").select("id", count="exact")
                 .eq("user_id", user_id).gte("created_at", since).execute(conn).count or 0)
            if n >= _s.ai_rate_limit_per_hour:
                raise HTTPException(429, "AI usage limit reached. Please try again later.")
            db.table("ai_agent_runs").insert({
                "id": run_id, "agent": self.name, "user_id": user_id,
                "input": inp, "status": "running",
            }).execute(conn)

    def _finish(self, run_id, out, status, error, usage: Usage, t0) -> None:
        get_db().table("ai_agent_runs").update({
            "output": out, "status": status, "error": error,
            "model": usage.model, "tokens_in": usage.tokens_in,
            "tokens_out": usage.tokens_out,
            "latency_ms": int((time.perf_counter() - t0) * 1000),
        }).eq("id", run_id).execute()

    async def execute(self, user: CurrentUser, raw: dict) -> AgentResult[O]:
        if not user.roles & self.allowed_roles:
            raise HTTPException(403, "Insufficient permissions")
        try:
            inp = self.input_model.model_validate(raw)
        except ValidationError as e:
            raise HTTPException(422, e.errors(include_url=False))
        run_id, usage = str(uuid.uuid4()), Usage()
        inp_json = inp.model_dump(mode="json")
        await asyncio.to_thread(self._reserve, run_id, user.id, inp_json)

        t0 = time.perf_counter()
        try:
            out = await asyncio.wait_for(self.run(user, inp, usage), _s.ai_timeout_seconds)
        except HTTPException as e:  # permission / business-rule block
            await asyncio.to_thread(self._finish, run_id, None, "blocked", str(e.detail), usage, t0)
            raise
        except Exception as e:  # model error, timeout, bad JSON...
            await asyncio.to_thread(self._finish, run_id, None, "error", repr(e)[:500], usage, t0)
            raise HTTPException(502, "The AI service had a problem. Please try again.")
        await asyncio.to_thread(self._finish, run_id, out.model_dump(mode="json"),
                                "success", None, usage, t0)
        return AgentResult(out, run_id)
