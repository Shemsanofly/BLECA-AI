"""A person's own data: export it, or delete the account.

Deletion removes everything about the person. Records they acted on for others (courses
they wrote, answers they reviewed, the audit trail) are kept but no longer point to them.
"""
import logging
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import text

from app.core.db import get_db

_log = logging.getLogger(__name__)

# Rows that are the person's own data and have no ON DELETE CASCADE: removed first.
DELETE_ROWS = [
    ("ai_agent_runs", "user_id"),            # their AI requests and the model's replies
    ("certificates", "learner_id"),
    ("mentor_assignments", "mentor_id"),     # mentorships they gave (sessions cascade)
]
# Places the person appears as the one who did something. The record stays; the link goes.
CLEAR_COLUMNS = [
    ("approval_settings", "updated_by"),
    ("assessment_attempts", "reviewed_by"),
    ("assessments", "created_by"),
    ("audit_log", "actor_id"),
    ("certificates", "approved_by"),
    ("courses", "created_by"),
    ("learning_materials", "approved_by"),
    ("learning_materials", "uploaded_by"),
    ("mentor_assignments", "approved_by"),
    ("mentor_sessions", "created_by"),
    ("opportunities", "verified_by"),
    ("projects", "reviewed_by"),
]
# Everything else referencing profiles uses ON DELETE CASCADE and goes with the profile row.


def _uuid(value: str) -> str:
    try:
        return str(UUID(str(value)))
    except ValueError:
        raise HTTPException(404, "Account not found.")


def _rows(db, table: str, column: str, value, select: str = "*") -> list[dict]:
    return db.table(table).select(select).eq(column, value).execute().data


def export(user_id: str) -> dict:
    """Everything the platform holds about this person, as one JSON document.

    Other people appear only by name (a mentor, a course), and correct answers to
    assessment questions are left out.
    """
    db = get_db()
    profile = _rows(db, "profiles", "id", user_id)
    if not profile:
        raise HTTPException(404, "Account not found.")
    attempts = _rows(db, "assessment_attempts", "learner_id", user_id,
                     "id,assessment_id,answers,score,grades,started_at,submitted_at,needs_review,reviewed_at")
    titles = {}
    if attempts:
        titles = {a["id"]: a["title"] for a in db.table("assessments").select("id,title")
                  .in_("id", list({a["assessment_id"] for a in attempts})).execute().data}
    for a in attempts:
        a["assessment_title"] = titles.get(a["assessment_id"], "")
    conversations = _rows(db, "tutor_conversations", "learner_id", user_id)
    conv_ids = [c["id"] for c in conversations]
    messages = (db.table("tutor_messages").select("conversation_id,role,content,practice_exercise,follow_ups,"
                        "feedback_helpful,feedback_comment,created_at")
                .in_("conversation_id", conv_ids).order("created_at").execute().data) if conv_ids else []
    for c in conversations:
        c["messages"] = [m for m in messages if m["conversation_id"] == c["id"]]
    roadmaps = _rows(db, "roadmaps", "learner_id", user_id)
    for r in roadmaps:
        r["items"] = _rows(db, "roadmap_items", "roadmap_id", r["id"])
    as_learner = _rows(db, "mentor_assignments", "learner_id", user_id)
    as_mentor = _rows(db, "mentor_assignments", "mentor_id", user_id)
    assignments = as_learner + as_mentor
    names = {}
    other_ids = list({a["mentor_id"] for a in as_learner} | {a["learner_id"] for a in as_mentor})
    if other_ids:
        names = {p["id"]: p["full_name"] for p in db.table("profiles").select("id,full_name").in_("id", other_ids).execute().data}
    sessions = (db.table("mentor_sessions").select("assignment_id,scheduled_at,notes,created_at")
                .in_("assignment_id", [a["id"] for a in assignments]).execute().data) if assignments else []
    mentoring = [{
        "role": "learner" if a["learner_id"] == user_id else "mentor",
        "with": names.get(a["mentor_id"] if a["learner_id"] == user_id else a["learner_id"], ""),
        "status": a["status"], "started_at": a.get("started_at"), "ended_at": a.get("ended_at"),
        "sessions": [s for s in sessions if s["assignment_id"] == a["id"]],
    } for a in assignments]
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": profile[0],
        "roles": [r["role"] for r in _rows(db, "user_roles", "user_id", user_id, "role")],
        "learner_profile": (_rows(db, "learner_profiles", "user_id", user_id) or [None])[0],
        "mentor_profile": (_rows(db, "mentor_profiles", "user_id", user_id) or [None])[0],
        "enrollments": _rows(db, "enrollments", "learner_id", user_id),
        "lesson_progress": _rows(db, "lesson_progress", "learner_id", user_id),
        "assessment_attempts": attempts,
        "skills": _rows(db, "learner_skills", "learner_id", user_id),
        "roadmaps": roadmaps,
        "tutor_conversations": conversations,
        "mentoring": mentoring,
        "certificates": _rows(db, "certificates", "learner_id", user_id, "code,course_id,status,issued_at"),
        "notifications": _rows(db, "notifications", "user_id", user_id, "kind,params,link,read_at,created_at"),
        "projects": _rows(db, "projects", "learner_id", user_id),
        "ai_requests": _rows(db, "ai_agent_runs", "user_id", user_id, "agent,input,output,status,created_at"),
    }


def _delete_sign_in(user_id: str) -> None:
    """Remove the Supabase Auth user, so the person can no longer sign in."""
    from app.core.config import get_settings
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise HTTPException(503, "Account deletion is not available: Supabase admin access is not configured.")
    from supabase import create_client
    create_client(settings.supabase_url, settings.supabase_service_role_key).auth.admin.delete_user(user_id)


def delete_account(user_id: str, roles, delete_sign_in=_delete_sign_in) -> None:
    """Delete the account and personal data in one transaction.

    The Supabase sign-in is removed inside the transaction: if that fails, nothing is
    deleted and the person can try again.
    """
    user_id = _uuid(user_id)
    db = get_db()
    if "admin" in roles:
        admins = db.table("user_roles").select("user_id").eq("role", "admin").execute().data
        if not [a for a in admins if a["user_id"] != user_id]:
            raise HTTPException(409, "You are the only admin. Make someone else an admin before deleting your account.")
    with db.transaction() as conn:
        for table, column in DELETE_ROWS:
            conn.execute(text(f"delete from {table} where {column} = :id"), {"id": user_id})
        for table, column in CLEAR_COLUMNS:
            conn.execute(text(f"update {table} set {column} = null where {column} = :id"), {"id": user_id})
        conn.execute(text("delete from profiles where id = :id"), {"id": user_id})
        # Keep an anonymous record that an account was deleted (no name or email).
        conn.execute(text("insert into audit_log (actor_id, action, entity, entity_id, details) "
                          "values (null, 'delete_account', 'profiles', :id, cast('{}' as jsonb))"), {"id": user_id})
        delete_sign_in(user_id)
    _log.info("Deleted account %s", user_id)
