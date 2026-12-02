from datetime import datetime, timezone

from fastapi import HTTPException

from app.core.db import get_db
from app.schemas.agents import AssessmentReview
from app.services.pure import grade_objective, level_from_pct

_Q_PUBLIC = "id,type,prompt,options,points,position"
_Q_FULL = "id,skill_id,type,prompt,options,correct_answer,points,position,skills(name)"


def start_placement(user_id: str) -> dict:
    db = get_db()
    a = (db.table("assessments").select("id,title").eq("type", "placement")
         .order("created_at").limit(1).execute().data)
    if not a:
        raise HTTPException(404, "No placement assessment is configured yet.")
    a = a[0]
    att = (db.table("assessment_attempts").select("id").eq("assessment_id", a["id"])
           .eq("learner_id", user_id).is_("submitted_at", "null").limit(1).execute().data)
    attempt_id = att[0]["id"] if att else db.table("assessment_attempts").insert(
        {"assessment_id": a["id"], "learner_id": user_id}).execute().data[0]["id"]
    qs = db.table("assessment_questions").select(_Q_PUBLIC).eq("assessment_id", a["id"]).order("position").execute().data
    return {"attempt_id": attempt_id, "title": a["title"], "questions": qs}  # no correct answers


def start_course_quiz(user_id: str, course_id: str) -> dict:
    db = get_db()
    course = (db.table("courses").select("id,title").eq("id", course_id)
              .eq("status", "published").limit(1).execute().data)
    if not course:
        raise HTTPException(404, "Course not found.")
    enrollment = (db.table("enrollments").select("id").eq("learner_id", user_id)
                  .eq("course_id", course_id).in_("status", ["active", "completed"])
                  .limit(1).execute().data)
    if not enrollment:
        raise HTTPException(403, "You must be enrolled in this course.")
    quizzes = (db.table("assessments").select("id,title,pass_mark")
               .eq("course_id", course_id).eq("type", "quiz").limit(1).execute().data)
    if not quizzes:
        raise HTTPException(404, "This course does not have an assessment yet.")
    quiz = quizzes[0]
    attempt = (db.table("assessment_attempts").select("id").eq("assessment_id", quiz["id"])
               .eq("learner_id", user_id).is_("submitted_at", "null").limit(1).execute().data)
    attempt_id = attempt[0]["id"] if attempt else db.table("assessment_attempts").insert(
        {"assessment_id": quiz["id"], "learner_id": user_id}).execute().data[0]["id"]
    questions = (db.table("assessment_questions").select(_Q_PUBLIC)
                 .eq("assessment_id", quiz["id"]).order("position").execute().data)
    if not questions:
        raise HTTPException(409, "This course assessment has no questions yet.")
    return {
        "attempt_id": attempt_id, "title": quiz["title"], "course_id": course_id,
        "course_title": course[0]["title"], "pass_mark": float(quiz["pass_mark"] or 0),
        "questions": questions,
    }


def load_attempt(user_id: str, attempt_id: str) -> tuple[dict, list[dict]]:
    db = get_db()
    rows = (db.table("assessment_attempts").select("*").eq("id", attempt_id)
            .eq("learner_id", user_id).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Attempt not found.")
    att = rows[0]
    qs = (db.table("assessment_questions").select(_Q_FULL)
          .eq("assessment_id", att["assessment_id"]).order("position").execute().data)
    return att, qs


def get_assessment_type(assessment_id: str) -> str | None:
    rows = get_db().table("assessments").select("type").eq("id", assessment_id).limit(1).execute().data
    return rows[0]["type"] if rows else None


def store_answers(user_id: str, attempt_id: str, answers: dict) -> None:
    att, qs = load_attempt(user_id, attempt_id)
    if att["submitted_at"]:
        raise HTTPException(409, "This attempt was already submitted.")
    valid = {q["id"] for q in qs}
    clean = {k: v for k, v in answers.items() if k in valid}
    get_db().table("assessment_attempts").update({"answers": clean}).eq("id", attempt_id).execute()


def finalize(user_id: str, attempt_id: str, review: AssessmentReview | None) -> dict:
    """Backend computes scores and competencies. AI only supplied short-answer
    suggestions (clamped) and feedback text."""
    db = get_db()
    att, qs = load_attempt(user_id, attempt_id)
    answers = att.get("answers") or {}
    grades = {g.question_id: g for g in review.short_answer_grades} if review else {}

    total = got = 0.0
    sk: dict[str, dict] = {}
    pending_review = False
    for q in qs:
        pts = float(q["points"])
        if q["type"] in ("mcq", "multi"):
            e = grade_objective(q, answers.get(q["id"]))
        else:
            g = grades.get(q["id"])
            e = min(max(g.points_awarded, 0.0), pts) if g else 0.0
            pending_review = pending_review or g is None
        total += pts
        got += e
        if q["skill_id"]:
            s = sk.setdefault(q["skill_id"], {"skill": (q.get("skills") or {}).get("name", ""), "tot": 0.0, "got": 0.0})
            s["tot"] += pts
            s["got"] += e

    pct = round(100 * got / total, 2) if total else 0.0
    now = datetime.now(timezone.utc).isoformat()
    db.table("assessment_attempts").update({"score": pct, "submitted_at": now}).eq("id", attempt_id).execute()

    skill_results, rows = [], []
    for sid, s in sk.items():
        p = round(100 * s["got"] / s["tot"], 1) if s["tot"] else 0.0
        lvl = level_from_pct(p)
        skill_results.append({"skill": s["skill"], "percent": p, "level": lvl})
        rows.append({"learner_id": user_id, "skill_id": sid, "level": lvl,
                     "source": "assessment", "updated_at": now})
    if rows:
        db.table("learner_skills").upsert(rows).execute()
    assessment = (db.table("assessments").select("course_id,type,pass_mark")
                  .eq("id", att["assessment_id"]).limit(1).execute().data)
    course_id = None
    passed = None
    course_completed = None
    if assessment and assessment[0]["type"] == "quiz" and assessment[0]["course_id"]:
        course_id = assessment[0]["course_id"]
        passed = pct >= float(assessment[0]["pass_mark"] or 0)
        course_completed = sync_course_completion(user_id, course_id)

    return {
        "score": pct,
        "passed": passed,
        "course_completed": course_completed,
        "pass_mark": float(assessment[0]["pass_mark"] or 0) if course_id else None,
        "skills": sorted(skill_results, key=lambda r: r["percent"]),
        "feedback": review.feedback if review else (
            "Your course assessment was scored." if course_id
            else "Your answers were scored. Detailed AI feedback is unavailable right now."
        ),
        "strengths": review.strengths if review else [],
        "gaps": review.gaps if review else [],
        "short_answers_pending": pending_review,
    }


def sync_course_completion(user_id: str, course_id: str) -> bool:
    """Complete an enrollment only after every lesson and the course quiz pass."""
    db = get_db()
    quiz = (db.table("assessments").select("id,pass_mark").eq("course_id", course_id)
            .eq("type", "quiz").limit(1).execute().data)
    if not quiz:
        return False
    modules = db.table("modules").select("id").eq("course_id", course_id).execute().data
    module_ids = [row["id"] for row in modules]
    lessons = (db.table("lessons").select("id").in_("module_id", module_ids).execute().data
               if module_ids else [])
    lesson_ids = {row["id"] for row in lessons}
    completed_rows = (db.table("lesson_progress").select("lesson_id").eq("learner_id", user_id)
                      .in_("lesson_id", list(lesson_ids)).execute().data if lesson_ids else [])
    completed_ids = {row["lesson_id"] for row in completed_rows}
    if not lesson_ids or completed_ids != lesson_ids:
        return False

    scores = (db.table("assessment_attempts").select("score")
              .eq("assessment_id", quiz[0]["id"]).eq("learner_id", user_id)
              .not_.is_("submitted_at", "null").execute().data)
    best_score = max((float(row["score"] or 0) for row in scores), default=-1)
    if best_score < float(quiz[0]["pass_mark"] or 0):
        return False
    db.table("enrollments").update({
        "status": "completed", "completed_at": datetime.now(timezone.utc).isoformat(),
    }).eq("learner_id", user_id).eq("course_id", course_id).eq("status", "active").execute()
    return True
