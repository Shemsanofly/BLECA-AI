import pytest
from fastapi import HTTPException

from app.services import course_management


class Query:
    def __init__(self, db, table):
        self.db = db
        self.table_name = table
        self.filters = []
        self.update_values = None

    def select(self, *_args):
        return self

    def eq(self, key, value):
        self.filters.append((key, value))
        return self

    def limit(self, *_args):
        return self

    def execute(self):
        rows = self.db.tables.get(self.table_name, [])
        for key, value in self.filters:
            rows = [row for row in rows if row.get(key) == value]
        if self.update_values is not None:
            for row in rows:
                row.update(self.update_values)
        return type("Result", (), {"data": rows})()

    def update(self, values):
        self.update_values = values
        return self


class Database:
    def __init__(self, tables):
        self.tables = tables

    def table(self, name):
        return Query(self, name)


def test_instructor_cannot_edit_another_instructors_course(monkeypatch):
    db = Database({
        "courses": [{"id": "course-1", "created_by": "owner", "status": "draft"}],
        "course_instructors": [],
    })
    monkeypatch.setattr(course_management, "_get_db", lambda: db)

    with pytest.raises(HTTPException) as error:
        course_management.update_course("other", {"instructor"}, "course-1", {"title": "Changed"})

    assert error.value.status_code == 403
    assert "title" not in db.tables["courses"][0]


def test_instructor_can_edit_a_course_assigned_to_them(monkeypatch):
    db = Database({
        "courses": [{"id": "course-1", "created_by": "owner", "status": "draft", "title": "Old"}],
        "course_instructors": [{"course_id": "course-1", "instructor_id": "assigned"}],
    })
    monkeypatch.setattr(course_management, "_get_db", lambda: db)

    result = course_management.update_course("assigned", {"instructor"}, "course-1", {"title": "New"})

    assert result["title"] == "New"
