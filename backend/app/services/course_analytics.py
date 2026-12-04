"""Course analytics for the staff who run a course.

Everything here is an aggregate: counts and percentages, never a learner's name or
answers. `summarize` is pure so the arithmetic can be tested without a database.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

WEEKS = 8


def _as_datetime(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def _pct(part: float, whole: float) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def _week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())  # Monday


def summarize(course: dict, enrollments: list[dict], progress: list[dict], quiz: dict | None,
              questions: list[dict], attempts: list[dict], now: datetime) -> dict:
    """Aggregate one course's enrolments, lesson progress and quiz results.

    Only learners enrolled in the course are counted, so progress or attempts left
    behind by a removed enrolment don't skew the numbers.
    """
    learners = {row["learner_id"] for row in enrollments}
    lessons = [(module, lesson) for module in course.get("modules") or [] for lesson in module.get("lessons") or []]
    lesson_ids = {lesson["id"] for _, lesson in lessons}

    done_by_lesson: dict[str, set[str]] = {lesson_id: set() for lesson_id in lesson_ids}
    done_by_learner: dict[str, int] = {}
    for row in progress:
        if row["learner_id"] in learners and row["lesson_id"] in lesson_ids:
            if row["learner_id"] not in done_by_lesson[row["lesson_id"]]:
                done_by_lesson[row["lesson_id"]].add(row["learner_id"])
                done_by_learner[row["learner_id"]] = done_by_learner.get(row["learner_id"], 0) + 1

    enrolled = len(learners)
    completed = sum(1 for row in enrollments if row.get("status") == "completed")
    started = sum(1 for learner in learners if done_by_learner.get(learner))
    average_progress = (round(sum(done_by_learner.get(learner, 0) for learner in learners)
                              / (enrolled * len(lesson_ids)) * 100, 1)
                        if enrolled and lesson_ids else 0.0)

    # New enrolments and completions per week, oldest first, ending with the current week.
    first_week = _week_start(now.date()) - timedelta(weeks=WEEKS - 1)
    weekly = [{"week_start": (first_week + timedelta(weeks=i)).isoformat(), "enrolled": 0, "completed": 0}
              for i in range(WEEKS)]

    def add_to_week(when: Any, key: str) -> None:
        moment = _as_datetime(when)
        if moment is None:
            return
        index = (_week_start(moment.astimezone(timezone.utc).date()) - first_week).days // 7
        if 0 <= index < WEEKS:
            weekly[index][key] += 1

    for row in enrollments:
        add_to_week(row.get("enrolled_at"), "enrolled")
        if row.get("status") == "completed":
            add_to_week(row.get("completed_at"), "completed")

    result = {
        "enrolled": enrolled,
        "started": started,
        "completed": completed,
        "completion_rate": _pct(completed, enrolled),
        "average_progress": average_progress,
        "lesson_count": len(lesson_ids),
        "weekly": weekly,
        "lessons": [{
            "id": lesson["id"], "title": lesson["title"], "module_title": module["title"],
            "completed": len(done_by_lesson[lesson["id"]]),
            "percent": _pct(len(done_by_lesson[lesson["id"]]), enrolled),
        } for module, lesson in lessons],
        "quiz": None,
        "generated_at": now.isoformat(),
    }

    if quiz:
        pass_mark = float(quiz.get("pass_mark") or 0)
        submitted = [row for row in attempts if row["learner_id"] in learners
                     and row.get("submitted_at") is not None and row.get("score") is not None]
        best: dict[str, float] = {}
        for row in submitted:
            best[row["learner_id"]] = max(best.get(row["learner_id"], 0.0), float(row["score"]))
        passed = sum(1 for score in best.values() if score >= pass_mark)

        # A question counts as answered correctly when it earned full marks. Grades for
        # questions that have since been replaced are ignored.
        per_question = []
        for question in sorted(questions, key=lambda q: q.get("position", 0)):
            answered = right = 0
            for row in submitted:
                grade = (row.get("grades") or {}).get(question["id"])
                if not grade or grade.get("source") == "pending":
                    continue
                answered += 1
                if float(grade.get("points") or 0) >= float(grade.get("max") or question.get("points") or 0) > 0:
                    right += 1
            per_question.append({"id": question["id"], "prompt": question["prompt"], "position": question.get("position", 0),
                                 "answered": answered, "correct": right, "percent_correct": _pct(right, answered)})

        result["quiz"] = {
            "title": quiz.get("title") or "",
            "pass_mark": pass_mark,
            "attempts": len(submitted),
            "learners_attempted": len(best),
            "learners_passed": passed,
            "pass_rate": _pct(passed, len(best)),
            "average_best_score": round(sum(best.values()) / len(best), 1) if best else None,
            "questions": per_question,
        }
    return result


def get_course_analytics(user_id: str, roles: set[str] | frozenset[str], course_id: str) -> dict:
    from app.services import course_management as cm  # shares the course access rules

    db = cm._get_db()
    cm._require_editor(db, course_id, user_id, roles)
    course = cm.get_course(user_id, roles, course_id)
    lesson_ids = [lesson["id"] for module in course["modules"] for lesson in module["lessons"]]
    enrollments = (db.table("enrollments").select("learner_id,status,enrolled_at,completed_at")
                   .eq("course_id", course_id).execute().data)
    progress = (db.table("lesson_progress").select("learner_id,lesson_id")
                .in_("lesson_id", lesson_ids).execute().data) if lesson_ids else []
    quizzes = (db.table("assessments").select("id,title,pass_mark").eq("course_id", course_id)
               .eq("type", "quiz").limit(1).execute().data)
    quiz = quizzes[0] if quizzes else None
    questions = attempts = []
    if quiz:
        questions = (db.table("assessment_questions").select("id,prompt,position,points")
                     .eq("assessment_id", quiz["id"]).execute().data)
        attempts = (db.table("assessment_attempts").select("learner_id,score,grades,submitted_at")
                    .eq("assessment_id", quiz["id"]).not_.is_("submitted_at", "null").execute().data)
    result = summarize(course, enrollments, progress, quiz, questions, attempts, datetime.now(timezone.utc))
    result.update({"course_id": course["id"], "title": course["title"], "status": course["status"]})
    return result
