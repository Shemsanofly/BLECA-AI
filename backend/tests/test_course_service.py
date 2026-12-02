import pytest
from fastapi import HTTPException

from app.services import course_service


class Query:
    def __init__(self, table, rows):
        self.table_name = table
        self.rows = rows
        self.filters = []

    def select(self, *_args):
        return self

    def eq(self, key, value):
        self.filters.append((key, value))
        return self

    def limit(self, *_args):
        return self

    def in_(self, key, values):
        self.filters.append((key, set(values)))
        return self

    def execute(self):
        rows = self.rows.get(self.table_name, [])
        for key, value in self.filters:
            if isinstance(value, set):
                rows = [row for row in rows if row.get(key) in value]
            else:
                rows = [row for row in rows if row.get(key) == value]
        return type("Result", (), {"data": rows})()


class Database:
    def __init__(self, rows):
        self.rows = rows

    def table(self, name):
        return Query(name, self.rows)


def test_course_details_are_rejected_for_a_learner_without_enrollment(monkeypatch):
    db = Database({
        "courses": [{"id": "course-1", "status": "published", "modules": []}],
        "enrollments": [],
    })
    monkeypatch.setattr(course_service, "_get_db", lambda: db)

    with pytest.raises(HTTPException) as error:
        course_service.get_course("learner-1", "course-1")

    assert error.value.status_code == 403


def test_lesson_completion_is_rejected_without_course_enrollment(monkeypatch):
    db = Database({
        "courses": [{"id": "course-1", "status": "published"}],
        "enrollments": [],
    })
    monkeypatch.setattr(course_service, "_get_db", lambda: db)

    with pytest.raises(HTTPException) as error:
        course_service.complete_lesson("learner-1", "course-1", "lesson-1")

    assert error.value.status_code == 403


def test_lesson_completion_rejects_a_lesson_from_another_course(monkeypatch):
    db = Database({
        "courses": [{"id": "course-1", "status": "published"}],
        "enrollments": [{"id": "enrollment-1", "learner_id": "learner-1",
                         "course_id": "course-1", "status": "active"}],
        "modules": [{"id": "module-2", "course_id": "course-2"}],
        "lessons": [{"id": "lesson-2", "module_id": "module-2"}],
    })
    monkeypatch.setattr(course_service, "_get_db", lambda: db)

    with pytest.raises(HTTPException) as error:
        course_service.complete_lesson("learner-1", "course-1", "lesson-2")

    assert error.value.status_code == 404
