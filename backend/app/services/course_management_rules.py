"""Pure authorization and validation rules for course authoring."""


MAX_PDF_BYTES = 15 * 1024 * 1024


def can_manage_course(course: dict, roles: set[str] | frozenset[str],
                      user_id: str, instructor_ids: set[str]) -> bool:
    if "admin" in roles:
        return True
    return "instructor" in roles and (
        course.get("created_by") == user_id or user_id in instructor_ids
    )


def validate_course_can_publish(course: dict) -> None:
    modules = course.get("modules") or []
    lessons = [lesson for module in modules for lesson in (module.get("lessons") or [])]
    if not lessons:
        raise ValueError("A course needs at least one module and lesson before publishing")
    if not any((lesson.get("content") or "").strip() for lesson in lessons):
        raise ValueError("A course needs at least one lesson with content before publishing")


def validate_pdf_upload(filename: str | None, content_type: str | None,
                        content: bytes, max_bytes: int = MAX_PDF_BYTES) -> None:
    if not filename or not filename.lower().endswith(".pdf") or content_type != "application/pdf":
        raise ValueError("Upload a PDF file")
    if len(content) > max_bytes:
        raise ValueError("PDF files must be 15 MB or smaller")
    if not content.startswith(b"%PDF-"):
        raise ValueError("The uploaded file is not a valid PDF")
