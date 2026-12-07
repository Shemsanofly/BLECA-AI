"""Staff review of written (short / code) assessment answers."""
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from app.core.db import get_db
from app.services.assessment_service import _Q_FULL, save_skill_levels, sync_course_completion
from app.services import notification_service
from app.services.pure import score_attempt, skill_levels

WRITTEN = ("short", "code")


def _attempt(db, attempt_id: str) -> dict:
    try:
        UUID(str(attempt_id))
    except ValueError:
        raise HTTPException(404, "Attempt not found.")
    rows = (db.table("assessment_attempts").select("*").eq("id", attempt_id)
            .not_.is_("submitted_at", "null").limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Attempt not found.")
    return rows[0]


def _summaries(db, attempts: list[dict]) -> list[dict]:
    assessments = {a["id"]: a for a in db.table("assessments").select("id,title,type")
                   .in_("id", list({a["assessment_id"] for a in attempts})).execute().data}
    names = {p["id"]: p["full_name"] for p in db.table("profiles").select("id,full_name")
             .in_("id", list({a["learner_id"] for a in attempts})).execute().data}
    return [{"id": a["id"], "learner_name": names.get(a["learner_id"], ""),
             "assessment_title": assessments.get(a["assessment_id"], {}).get("title", ""),
             "assessment_type": assessments.get(a["assessment_id"], {}).get("type"),
             "score": float(a["score"]) if a.get("score") is not None else None,
             "submitted_at": a["submitted_at"], "reviewed_at": a.get("reviewed_at"),
             "needs_review": bool(a.get("needs_review"))} for a in attempts]


def reviewable_assessment_ids(user_id: str, roles) -> list[str] | None:
    """Assessments whose attempts this person may review: None means all (admins).

    Instructors review quizzes of courses they created or teach. Placement assessments
    belong to no course, so only admins review them.
    """
    if "admin" in roles:
        return None
    db = get_db()
    owned = {r["id"] for r in db.table("courses").select("id").eq("created_by", user_id).execute().data}
    taught = {r["course_id"] for r in db.table("course_instructors").select("course_id")
              .eq("instructor_id", user_id).execute().data}
    courses = sorted(owned | taught)
    if not courses:
        return []
    return [r["id"] for r in db.table("assessments").select("id").in_("course_id", courses).execute().data]


def ensure_can_review(user_id: str, roles, attempt_id: str) -> None:
    """404 unless this person may review the attempt (others' attempts look missing)."""
    allowed = reviewable_assessment_ids(user_id, roles)
    if allowed is None:
        return
    if _attempt(get_db(), attempt_id)["assessment_id"] not in set(allowed):
        raise HTTPException(404, "Attempt not found.")


def list_attempts(status: str = "pending", limit: int = 50, assessment_ids: list[str] | None = None) -> list[dict]:
    """Submitted attempts to review. assessment_ids limits them (see reviewable_assessment_ids)."""
    if assessment_ids is not None and not assessment_ids:
        return []
    db = get_db()
    query = db.table("assessment_attempts").select("*").not_.is_("submitted_at", "null")
    if assessment_ids is not None:
        query = query.in_("assessment_id", assessment_ids)
    if status == "pending":
        rows = query.eq("needs_review", True).order("submitted_at").limit(limit).execute().data
    else:
        rows = query.not_.is_("reviewed_at", "null").order("reviewed_at", desc=True).limit(limit).execute().data
    return _summaries(db, rows) if rows else []


def get_attempt(attempt_id: str) -> dict:
    db = get_db()
    att = _attempt(db, attempt_id)
    questions = (db.table("assessment_questions").select(_Q_FULL)
                 .eq("assessment_id", att["assessment_id"]).order("position").execute().data)
    answers, grades = att.get("answers") or {}, att.get("grades") or {}
    summary = _summaries(db, [att])[0]
    summary["questions"] = [{
        "id": q["id"], "type": q["type"], "prompt": q["prompt"], "points": float(q["points"]),
        "skill": (q.get("skills") or {}).get("name"),
        "answer": answers.get(q["id"]),
        # Reviewers see the reference answer for written questions only; objective
        # questions are auto-graded and show just the result.
        "reference_answer": q.get("correct_answer") if q["type"] in WRITTEN else None,
        "grade": grades.get(q["id"]),
    } for q in questions]
    return summary


def submit_review(reviewer_id: str, attempt_id: str, written: dict[str, dict]) -> dict:
    db = get_db()
    att = _attempt(db, attempt_id)
    questions = (db.table("assessment_questions").select(_Q_FULL)
                 .eq("assessment_id", att["assessment_id"]).order("position").execute().data)
    by_id = {q["id"]: q for q in questions}
    for qid, grade in written.items():
        q = by_id.get(qid)
        if not q or q["type"] not in WRITTEN:
            raise HTTPException(422, "Grades can only be given for written questions in this attempt.")
        if not 0 <= grade["points"] <= float(q["points"]):
            raise HTTPException(422, f"Points must be between 0 and {float(q['points']):g}.")
    # Keep earlier AI or staff grades for written questions the reviewer didn't change.
    stored = att.get("grades") or {}
    merged = {qid: g for qid, g in stored.items() if g.get("source") in ("ai", "staff")
              and qid in by_id and by_id[qid]["type"] in WRITTEN}
    merged.update({qid: {"points": g["points"], "source": "staff", "comment": g.get("comment")}
                   for qid, g in written.items()})
    result = score_attempt(questions, att.get("answers") or {}, merged)
    now = datetime.now(timezone.utc).isoformat()
    db.table("assessment_attempts").update({
        "score": result["percent"], "grades": result["grades"], "needs_review": result["needs_review"],
        "reviewed_by": reviewer_id, "reviewed_at": now,
    }).eq("id", attempt_id).execute()
    save_skill_levels(db, att["learner_id"], skill_levels(result["skills"]), now)
    db.table("audit_log").insert({
        "actor_id": reviewer_id, "action": "review_attempt", "entity": "assessment_attempts",
        "entity_id": attempt_id, "details": {"score": result["percent"], "questions": sorted(written)},
    }).execute()
    assessment = db.table("assessments").select("title,type,course_id").eq("id", att["assessment_id"]).limit(1).execute().data
    if assessment and assessment[0]["type"] == "quiz" and assessment[0]["course_id"]:
        sync_course_completion(att["learner_id"], assessment[0]["course_id"])
    if not result["needs_review"]:
        notification_service.notify(att["learner_id"], "review_completed", {
            "assessment_title": assessment[0]["title"] if assessment else "", "score": round(result["percent"]),
        }, "/results")
    return get_attempt(attempt_id)
