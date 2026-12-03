import pytest

from app.services.course_management_rules import (
    can_manage_course,
    validate_course_can_publish,
    validate_pdf_upload,
)


def test_admin_can_manage_any_course():
    assert can_manage_course({"created_by": "someone"}, {"admin"}, "admin", set())


def test_instructor_can_manage_created_or_assigned_courses_only():
    course = {"created_by": "owner"}
    assert can_manage_course(course, {"instructor"}, "owner", set())
    assert can_manage_course(course, {"instructor"}, "assigned", {"assigned"})
    assert not can_manage_course(course, {"instructor"}, "other", set())


def test_publish_requires_a_module_with_a_lesson():
    with pytest.raises(ValueError, match="at least one module and lesson"):
        validate_course_can_publish({"modules": [{"lessons": []}]}, quiz_questions=1)

    with pytest.raises(ValueError, match="lesson with content"):
        validate_course_can_publish({"modules": [{"lessons": [{"id": "lesson", "content": "  "}]}]}, quiz_questions=1)

    validate_course_can_publish({"modules": [{"lessons": [{"id": "lesson", "content": "Start here"}]}]}, quiz_questions=1)


def test_publish_requires_a_course_quiz():
    course = {"modules": [{"lessons": [{"id": "lesson", "content": "Start here"}]}]}
    with pytest.raises(ValueError, match="saved assessment"):
        validate_course_can_publish(course, quiz_questions=0)


def test_material_upload_requires_a_real_pdf_under_the_size_limit():
    validate_pdf_upload("lesson.pdf", "application/pdf", b"%PDF-1.7 sample", max_bytes=20)

    with pytest.raises(ValueError, match="PDF"):
        validate_pdf_upload("lesson.txt", "text/plain", b"plain text", max_bytes=20)
    with pytest.raises(ValueError, match="15 MB"):
        validate_pdf_upload("large.pdf", "application/pdf", b"%PDF-" + b"x" * 16, max_bytes=10)
