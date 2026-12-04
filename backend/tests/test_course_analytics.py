from datetime import datetime, timezone

from app.services.course_analytics import summarize

NOW = datetime(2026, 12, 3, 12, tzinfo=timezone.utc)  # a Thursday
COURSE = {"modules": [
    {"title": "Spreadsheets", "lessons": [{"id": "l1", "title": "Cells"}, {"id": "l2", "title": "Formulas"}]},
    {"title": "Charts", "lessons": [{"id": "l3", "title": "Bar charts"}]},
]}
ENROLLED = [
    {"learner_id": "a", "status": "completed", "enrolled_at": "2026-11-02T09:00:00+00:00", "completed_at": "2026-12-01T09:00:00Z"},
    {"learner_id": "b", "status": "active", "enrolled_at": "2026-11-30T09:00:00+00:00", "completed_at": None},
    {"learner_id": "c", "status": "active", "enrolled_at": datetime(2026, 12, 2, tzinfo=timezone.utc), "completed_at": None},
    {"learner_id": "d", "status": "active", "enrolled_at": "2025-01-01T00:00:00+00:00", "completed_at": None},
]
PROGRESS = [
    {"learner_id": "a", "lesson_id": "l1"}, {"learner_id": "a", "lesson_id": "l2"}, {"learner_id": "a", "lesson_id": "l3"},
    {"learner_id": "b", "lesson_id": "l1"}, {"learner_id": "b", "lesson_id": "l2"},
    {"learner_id": "c", "lesson_id": "l1"},
    {"learner_id": "gone", "lesson_id": "l1"},       # no longer enrolled: ignored
    {"learner_id": "a", "lesson_id": "old-lesson"},  # lesson since deleted: ignored
]


def test_enrolment_progress_and_where_learners_stop():
    result = summarize(COURSE, ENROLLED, PROGRESS, None, [], [], NOW)
    assert (result["enrolled"], result["started"], result["completed"]) == (4, 3, 1)
    assert result["completion_rate"] == 25.0
    assert result["average_progress"] == 50.0  # 6 of 12 learner-lessons
    assert [(row["title"], row["completed"], row["percent"]) for row in result["lessons"]] == [
        ("Cells", 3, 75.0), ("Formulas", 2, 50.0), ("Bar charts", 1, 25.0)]
    assert result["lessons"][2]["module_title"] == "Charts"
    assert result["quiz"] is None


def test_weekly_counts_cover_the_last_eight_weeks():
    weekly = summarize(COURSE, ENROLLED, PROGRESS, None, [], [], NOW)["weekly"]
    assert len(weekly) == 8
    assert weekly[0]["week_start"] == "2026-10-12" and weekly[-1]["week_start"] == "2026-11-30"
    assert sum(w["enrolled"] for w in weekly) == 3  # the 2025 enrolment is older than the window
    assert weekly[-1] == {"week_start": "2026-11-30", "enrolled": 2, "completed": 1}
    assert weekly[3] == {"week_start": "2026-11-02", "enrolled": 1, "completed": 0}


def test_quiz_pass_rate_uses_each_learners_best_score_and_full_marks_per_question():
    quiz = {"title": "Check", "pass_mark": 70}
    questions = [{"id": "q2", "prompt": "Second", "position": 2, "points": 1},
                 {"id": "q1", "prompt": "First", "position": 1, "points": 2}]
    attempts = [
        {"learner_id": "a", "score": 50, "submitted_at": "x", "grades": {"q1": {"points": 2, "max": 2}, "q2": {"points": 0, "max": 1}}},
        {"learner_id": "a", "score": 100, "submitted_at": "x", "grades": {"q1": {"points": 2, "max": 2}, "q2": {"points": 1, "max": 1}}},
        {"learner_id": "b", "score": 40, "submitted_at": "x", "grades": {"q1": {"points": 1, "max": 2}, "old": {"points": 1, "max": 1}}},
        {"learner_id": "c", "score": None, "submitted_at": None, "grades": {}},           # unfinished
        {"learner_id": "gone", "score": 100, "submitted_at": "x", "grades": {}},          # not enrolled
    ]
    quiz_result = summarize(COURSE, ENROLLED, PROGRESS, quiz, questions, attempts, NOW)["quiz"]
    assert quiz_result["attempts"] == 3
    assert (quiz_result["learners_attempted"], quiz_result["learners_passed"], quiz_result["pass_rate"]) == (2, 1, 50.0)
    assert quiz_result["average_best_score"] == 70.0
    assert [(q["prompt"], q["answered"], q["correct"], q["percent_correct"]) for q in quiz_result["questions"]] == [
        ("First", 3, 2, 66.7), ("Second", 2, 1, 50.0)]


def test_an_empty_course_has_no_division_errors():
    result = summarize({"modules": []}, [], [], {"title": "Q", "pass_mark": 50}, [], [], NOW)
    assert result["enrolled"] == 0 and result["completion_rate"] == 0.0 and result["average_progress"] == 0.0
    assert result["quiz"]["pass_rate"] == 0.0 and result["quiz"]["average_best_score"] is None
