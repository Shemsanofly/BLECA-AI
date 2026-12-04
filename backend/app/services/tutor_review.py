"""Tutor answers for staff to review: those learners found unhelpful, and those given
without support from the course materials. Learners are never named."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal

from app.core.db import get_db

Filter = Literal["unhelpful", "ungrounded", "helpful"]
_FILTERS = {
    "unhelpful": "m.feedback_helpful = false",
    "ungrounded": "cardinality(m.source_chunk_ids) = 0",
    "helpful": "m.feedback_helpful = true",
}


def _scope(db, user_id: str, roles) -> tuple[str, dict]:
    """Admins see every answer. Instructors see answers in conversations about the courses
    they created or teach; chats across all of a learner's courses stay admin-only."""
    if "admin" in roles:
        return "true", {}
    owned = db.table("courses").select("id").eq("created_by", user_id).execute().data
    taught = db.table("course_instructors").select("course_id").eq("instructor_id", user_id).execute().data
    ids = sorted({str(r["id"]) for r in owned} | {str(r["course_id"]) for r in taught})
    if not ids:
        return "false", {}
    return "c.course_id = any(cast(:course_ids as uuid[]))", {"course_ids": ids}


def review(user_id: str, roles, which: Filter = "unhelpful", days: int = 30, limit: int = 100) -> dict:
    db = get_db()
    scope, params = _scope(db, user_id, roles)
    params |= {"since": datetime.now(timezone.utc) - timedelta(days=days), "limit": limit}
    where = f"m.role = 'assistant' and m.created_at >= :since and {scope}"
    summary = db.fetch_one(f"""
        select count(*) as answers,
               count(*) filter (where cardinality(m.source_chunk_ids) = 0) as ungrounded,
               count(*) filter (where m.feedback_helpful is not null) as rated,
               count(*) filter (where m.feedback_helpful) as helpful,
               count(*) filter (where m.feedback_helpful = false) as unhelpful
        from tutor_messages m join tutor_conversations c on c.id = m.conversation_id
        where {where}""", params) or {}
    # The question is the learner's message just before the answer (saved in the same turn).
    items = db.fetch_all(f"""
        select m.id, m.content as answer, m.created_at, m.feedback_helpful as helpful,
               m.feedback_comment as comment, cardinality(m.source_chunk_ids) > 0 as grounded,
               c.course_id, co.title as course_title,
               (select u.content from tutor_messages u
                 where u.conversation_id = m.conversation_id and u.role = 'user'
                   and u.created_at <= m.created_at
                 order by u.created_at desc limit 1) as question
        from tutor_messages m
        join tutor_conversations c on c.id = m.conversation_id
        left join courses co on co.id = c.course_id
        where {where} and {_FILTERS[which]}
        order by coalesce(m.feedback_at, m.created_at) desc
        limit :limit""", params)
    for row in items:
        row["id"], row["course_id"] = str(row["id"]), row["course_id"] and str(row["course_id"])
    return {"summary": {"days": days, **{k: int(summary.get(k) or 0) for k in
                                        ("answers", "ungrounded", "rated", "helpful", "unhelpful")}},
            "items": items}
