from app.services.pure import (chunk_text, order_with_prerequisites,
                               tutor_course_scope, with_lesson_progress)


def test_chunking_overlap_and_limits():
    text = ("Python is a language. " * 200)
    chunks = chunk_text(text, size=300, overlap=50)
    assert len(chunks) > 5 and all(len(c) <= 300 for c in chunks)


def test_prerequisites_added_and_ordered():
    prereqs = {"web": {"html"}, "html": set(), "react": {"js"}, "js": {"html"}}
    out = order_with_prerequisites(["react"], prereqs, completed=set(), published={"web", "html", "react", "js"})
    assert out == ["html", "js", "react"]


def test_completed_courses_skipped():
    out = order_with_prerequisites(["react"], {"react": {"js"}}, {"js"}, {"react", "js"})
    assert out == ["react"]


def test_tutor_scope_only_includes_enrolled_courses():
    assert tutor_course_scope(None, ["course-b", "course-a", "course-a"]) == ["course-a", "course-b"]


def test_tutor_scope_limits_an_explicit_request_to_that_enrolled_course():
    assert tutor_course_scope("course-a", ["course-a", "course-b"]) == ["course-a"]


def test_tutor_scope_rejects_an_explicit_course_outside_enrollment():
    import pytest

    with pytest.raises(ValueError, match="not enrolled"):
        tutor_course_scope("course-x", ["course-a"])


def test_tutor_scope_with_no_enrollments_is_empty():
    assert tutor_course_scope(None, []) == []


def test_lesson_progress_marks_only_completed_lessons_and_preserves_order():
    course = {"modules": [{"id": "module", "position": 1, "lessons": [
        {"id": "lesson-b", "position": 2}, {"id": "lesson-a", "position": 1},
    ]}]}
    result = with_lesson_progress(course, {"lesson-a": "2026-11-28T12:00:00Z"})
    lessons = result["modules"][0]["lessons"]
    assert [lesson["id"] for lesson in lessons] == ["lesson-a", "lesson-b"]
    assert lessons[0]["completed_at"] == "2026-11-28T12:00:00Z"
    assert lessons[1]["completed_at"] is None
    assert course["modules"][0]["lessons"][0]["id"] == "lesson-b"


def test_grading_and_levels():
    from app.services.pure import grade_objective, level_from_pct
    assert grade_objective({"type": "mcq", "points": 1, "correct_answer": "b"}, "b") == 1.0
    assert grade_objective({"type": "mcq", "points": 1, "correct_answer": "b"}, "a") == 0.0
    assert grade_objective({"type": "multi", "points": 2, "correct_answer": ["a", "c"]}, ["c", "a"]) == 2.0
    assert grade_objective({"type": "multi", "points": 2, "correct_answer": ["a", "c"]}, ["a"]) == 0.0
    assert [level_from_pct(p) for p in (0, 19, 50, 100)] == [0, 1, 3, 5]
