from app.services.pure import (build_evidence, chunk_text, grounding_verdict, order_with_prerequisites,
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


# ---- Tutor evidence trail ----


def test_grounding_verdict_explains_why_an_answer_is_or_is_not_grounded():
    assert grounding_verdict(retrieved=0, relevant=0, grounded=False) == "no_materials"
    assert grounding_verdict(retrieved=4, relevant=0, grounded=False) == "below_threshold"
    assert grounding_verdict(retrieved=4, relevant=2, grounded=False) == "not_supported"
    assert grounding_verdict(retrieved=4, relevant=2, grounded=True) == "grounded"
    # A grounded claim with nothing relevant to cite cannot be grounded.
    assert grounding_verdict(retrieved=4, relevant=0, grounded=True) == "below_threshold"


def test_build_evidence_ranks_rows_marks_threshold_and_citations():
    rows = [{"id": "a", "similarity": 0.8123}, {"id": "b", "similarity": 0.51},
            {"id": "c", "similarity": 0.3}, {"id": "gone", "similarity": 0.2}]
    described = {
        "a": {"material_title": "Python handbook", "page_number": 4, "excerpt": "A variable names a value."},
        "b": {"material_title": "Python handbook", "page_number": 7, "excerpt": "Loops repeat work."},
        "c": {"material_title": "Web basics", "page_number": None, "excerpt": "Tags mark up text."},
    }
    ev = build_evidence(rows, threshold=0.45, cited_ids=["a"], described=described, grounded=True)
    assert ev["verdict"] == "grounded" and ev["threshold"] == 0.45
    # Rows whose material was deleted are left out; the rest keep retrieval order and rank.
    assert [r["rank"] for r in ev["retrieved"]] == [1, 2, 3]
    first, second, third = ev["retrieved"]
    assert first == {"rank": 1, "similarity": 0.81, "material_title": "Python handbook", "page_number": 4,
                     "excerpt": "A variable names a value.", "above_threshold": True, "cited": True}
    assert second["above_threshold"] and not second["cited"]
    assert not third["above_threshold"] and not third["cited"]


def test_build_evidence_when_nothing_is_relevant_or_indexed():
    ev = build_evidence([{"id": "c", "similarity": 0.2}], threshold=0.45, cited_ids=[],
                        described={"c": {"material_title": "Web basics", "page_number": 1, "excerpt": "x"}},
                        grounded=False)
    assert ev["verdict"] == "below_threshold"
    assert build_evidence([], threshold=0.45, cited_ids=[], described={}, grounded=False)["verdict"] == "no_materials"


def test_repeats_reference_catches_quoted_model_answers_only():
    from app.services.pure import repeats_reference
    ref = "A list is an ordered, changeable collection written with square brackets."
    assert repeats_reference("Well done! The answer: a list is an ordered, changeable collection.", [ref])
    assert repeats_reference("A LIST IS AN ORDERED,   changeable collection", [ref])  # case and spacing
    assert not repeats_reference("Good try. Think about order and whether items can change.", [ref])
    assert repeats_reference("use print(len(items))", ["print(len(items))"])  # whole short code answer
    assert not repeats_reference("True, well reasoned", ["True"])  # too short to judge
    assert not repeats_reference("", [ref]) and not repeats_reference("anything", [])
