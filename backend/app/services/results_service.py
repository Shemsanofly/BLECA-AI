"""A learner's own assessment results, including reviewers' feedback on written answers."""
from app.core.db import get_db

WRITTEN = ("short", "code")


def my_results(learner_id: str, limit: int = 50) -> list[dict]:
    db = get_db()
    attempts = (db.table("assessment_attempts").select("*").eq("learner_id", learner_id)
                .not_.is_("submitted_at", "null").order("submitted_at", desc=True).limit(limit).execute().data)
    if not attempts:
        return []
    assessments = {a["id"]: a for a in db.table("assessments").select("id,title,type,course_id,pass_mark")
                   .in_("id", list({a["assessment_id"] for a in attempts})).execute().data}
    course_ids = list({a["course_id"] for a in assessments.values() if a.get("course_id")})
    courses = {c["id"]: c["title"] for c in db.table("courses").select("id,title").in_("id", course_ids).execute().data}
    questions = {q["id"]: q for q in db.table("assessment_questions").select("id,assessment_id,type,prompt,points,position")
                 .in_("assessment_id", list(assessments)).execute().data}
    out = []
    for att in attempts:
        a = assessments.get(att["assessment_id"], {})
        grades, answers = att.get("grades") or {}, att.get("answers") or {}
        written = sorted((q for q in questions.values() if q["assessment_id"] == att["assessment_id"] and q["type"] in WRITTEN),
                         key=lambda q: q["position"])
        score = float(att["score"]) if att.get("score") is not None else None
        pass_mark = float(a["pass_mark"]) if a.get("type") == "quiz" and a.get("pass_mark") is not None else None
        out.append({
            "id": att["id"], "assessment_title": a.get("title", ""), "assessment_type": a.get("type"),
            "course_id": a.get("course_id"), "course_title": courses.get(a.get("course_id")),
            "score": score, "pass_mark": pass_mark,
            "passed": (score >= pass_mark) if score is not None and pass_mark is not None else None,
            "submitted_at": att["submitted_at"], "needs_review": bool(att.get("needs_review")),
            "reviewed_at": att.get("reviewed_at"),
            # Only written answers and their feedback: correct answers are never shown.
            "written": [{
                "prompt": q["prompt"], "answer": answers.get(q["id"]), "max": float(q["points"]),
                "points": (grades.get(q["id"]) or {}).get("points") if (grades.get(q["id"]) or {}).get("source") != "pending" else None,
                "source": (grades.get(q["id"]) or {}).get("source"),
                "comment": (grades.get(q["id"]) or {}).get("comment"),
            } for q in written],
        })
    return out
