"""Course reads and learner progress writes, scoped to published enrollments."""

from fastapi import HTTPException

from app.services.pure import with_lesson_progress
from app.services.assessment_service import sync_course_completion


def _get_db():
    from app.core.db import get_db
    return get_db()


def _require_enrollment(db, learner_id: str, course_id: str) -> None:
    rows = (db.table("enrollments").select("id").eq("learner_id", learner_id)
            .eq("course_id", course_id).in_("status", ["active", "completed"])
            .limit(1).execute().data)
    if not rows:
        raise HTTPException(403, "You must be enrolled in this course.")


def get_course(learner_id: str, course_id: str) -> dict:
    db = _get_db()
    rows = (db.table("courses").select(
        "id,title,description,level,language,modules(id,title,position,lessons(id,title,content,position))"
    ).eq("id", course_id).eq("status", "published").limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Course not found.")
    _require_enrollment(db, learner_id, course_id)
    enrollment = (db.table("enrollments").select("status,completed_at")
                  .eq("learner_id", learner_id).eq("course_id", course_id)
                  .limit(1).execute().data[0])

    course = rows[0]
    lesson_ids = [lesson["id"] for module in (course.get("modules") or [])
                  for lesson in (module.get("lessons") or [])]
    progress = []
    if lesson_ids:
        progress = (db.table("lesson_progress").select("lesson_id,completed_at")
                    .eq("learner_id", learner_id).in_("lesson_id", lesson_ids).execute().data)
    completed = {row["lesson_id"]: row["completed_at"] for row in progress}
    course = with_lesson_progress(course, completed)
    quizzes = (db.table("assessments").select("id,title,pass_mark")
               .eq("course_id", course_id).eq("type", "quiz").limit(1).execute().data)
    assessment = None
    if quizzes:
        quiz = quizzes[0]
        attempts = (db.table("assessment_attempts").select("score")
                    .eq("assessment_id", quiz["id"]).eq("learner_id", learner_id)
                    .not_.is_("submitted_at", "null").execute().data)
        best_score = max((float(row["score"] or 0) for row in attempts), default=None)
        pass_mark = float(quiz["pass_mark"] or 0)
        assessment = {
            "title": quiz["title"], "pass_mark": pass_mark, "best_score": best_score,
            "passed": best_score is not None and best_score >= pass_mark,
        }
    course["assessment"] = assessment
    course["enrollment_status"] = enrollment["status"]
    course["completed_at"] = enrollment["completed_at"]
    return course


def complete_lesson(learner_id: str, course_id: str, lesson_id: str) -> dict:
    db = _get_db()
    course = (db.table("courses").select("id").eq("id", course_id)
              .eq("status", "published").limit(1).execute().data)
    if not course:
        raise HTTPException(404, "Course not found.")
    _require_enrollment(db, learner_id, course_id)

    modules = (db.table("modules").select("id").eq("course_id", course_id).execute().data)
    module_ids = [module["id"] for module in modules]
    lesson = []
    if module_ids:
        lesson = (db.table("lessons").select("id").eq("id", lesson_id)
                  .in_("module_id", module_ids).limit(1).execute().data)
    if not lesson:
        raise HTTPException(404, "Lesson not found in this course.")

    row = {"learner_id": learner_id, "lesson_id": lesson_id}
    db.table("lesson_progress").upsert(row, on_conflict="learner_id,lesson_id").execute()
    completed = sync_course_completion(learner_id, course_id)
    return {"ok": True, "lesson_id": lesson_id, "course_completed": completed}
