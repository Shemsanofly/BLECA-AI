"""Draft course authoring, publication checks, and private material uploads."""

import logging
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import text

from app.core.config import get_settings
from app.services.course_management_rules import (
    can_manage_course,
    validate_course_can_publish,
    validate_pdf_upload,
)

_COURSE_SELECT = (
    "id,title,description,level,language,status,created_by,created_at,"
    "modules(id,title,position,lessons(id,title,content,position)),"
    "learning_materials(id,title,mime_type,is_approved,ingest_status,ingest_error,uploaded_by,created_at)"
)
_log = logging.getLogger(__name__)


def _get_db():
    from app.core.db import get_db
    return get_db()


def _required_text(value: str, label: str) -> str:
    value = value.strip()
    if not value:
        raise HTTPException(422, f"{label} cannot be empty.")
    return value


def _shape_course(course: dict) -> dict:
    course["modules"] = sorted(course.get("modules") or [], key=lambda item: item["position"])
    for module in course["modules"]:
        module["lessons"] = sorted(module.get("lessons") or [], key=lambda item: item["position"])
    course["learning_materials"] = sorted(
        course.get("learning_materials") or [], key=lambda item: item["created_at"], reverse=True
    )
    return course


def _course_row(db, course_id: str) -> dict:
    rows = (db.table("courses").select("id,created_by,status").eq("id", course_id)
            .limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Course not found.")
    return rows[0]


def _require_editor(db, course_id: str, user_id: str, roles: set[str] | frozenset[str]) -> dict:
    course = _course_row(db, course_id)
    assignments = (db.table("course_instructors").select("instructor_id")
                   .eq("course_id", course_id).execute().data)
    instructor_ids = {row["instructor_id"] for row in assignments}
    if not can_manage_course(course, roles, user_id, instructor_ids):
        raise HTTPException(403, "You cannot manage this course.")
    return course


def ensure_course_editor(user_id: str, roles: set[str] | frozenset[str], course_id: str) -> None:
    _require_editor(_get_db(), course_id, user_id, roles)


def get_course_quiz(user_id: str, roles: set[str] | frozenset[str], course_id: str) -> dict | None:
    db = _get_db()
    _require_editor(db, course_id, user_id, roles)
    rows = (db.table("assessments").select(
        "id,title,pass_mark,assessment_questions(id,type,prompt,options,correct_answer,points,position)"
    ).eq("course_id", course_id).eq("type", "quiz").order("created_at").limit(1).execute().data)
    if not rows:
        return None
    quiz = rows[0]
    quiz["questions"] = sorted(quiz.pop("assessment_questions") or [], key=lambda row: row["position"])
    return quiz


def save_course_quiz(user_id: str, roles: set[str] | frozenset[str], course_id: str,
                     payload: dict) -> dict:
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can have their assessment edited.")

    values = {"title": payload["title"].strip(), "pass_mark": payload["pass_mark"]}
    db.rpc("save_course_quiz", {
        "p_course_id": course_id,
        "p_created_by": user_id,
        "p_title": values["title"],
        "p_pass_mark": values["pass_mark"],
        "p_questions": payload["questions"],
    }).execute()
    return get_course_quiz(user_id, roles, course_id) or {}


def list_courses(user_id: str, roles: set[str] | frozenset[str]) -> list[dict]:
    db = _get_db()
    query = db.table("courses").select(_COURSE_SELECT)
    if "admin" not in roles:
        owned = (db.table("courses").select("id").eq("created_by", user_id).execute().data)
        assigned = (db.table("course_instructors").select("course_id")
                    .eq("instructor_id", user_id).execute().data)
        ids = sorted({row["id"] for row in owned} | {row["course_id"] for row in assigned})
        if not ids:
            return []
        query = query.in_("id", ids)
    rows = query.order("created_at", desc=True).execute().data
    return [_shape_course(row) for row in rows]


def get_course(user_id: str, roles: set[str] | frozenset[str], course_id: str) -> dict:
    db = _get_db()
    _require_editor(db, course_id, user_id, roles)
    rows = db.table("courses").select(_COURSE_SELECT).eq("id", course_id).limit(1).execute().data
    if not rows:
        raise HTTPException(404, "Course not found.")
    return _shape_course(rows[0])


def create_course(user_id: str, body: dict) -> dict:
    row = {**body, "title": _required_text(body["title"], "Course title"),
           "created_by": user_id, "status": "draft"}
    created = (_get_db().table("courses").insert(row).execute().data or [])
    if not created:
        raise HTTPException(500, "Could not create course.")
    return created[0]


def update_course(user_id: str, roles: set[str] | frozenset[str], course_id: str, changes: dict) -> dict:
    if not changes:
        raise HTTPException(422, "Provide at least one course field to update.")
    if any(value is None for key, value in changes.items() if key != "description"):
        raise HTTPException(422, "Course title, level, and language cannot be empty.")
    if "title" in changes:
        changes["title"] = _required_text(changes["title"], "Course title")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    rows = db.table("courses").update(changes).eq("id", course_id).execute().data
    return rows[0] if rows else {"id": course_id, **changes}


def add_module(user_id: str, roles: set[str] | frozenset[str], course_id: str, title: str) -> dict:
    title = _required_text(title, "Module title")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    existing = db.table("modules").select("position").eq("course_id", course_id).execute().data
    position = max((item["position"] for item in existing), default=0) + 1
    rows = db.table("modules").insert({"course_id": course_id, "title": title, "position": position}).execute().data
    return rows[0]


def update_module(user_id: str, roles: set[str] | frozenset[str], course_id: str,
                  module_id: str, title: str) -> dict:
    title = _required_text(title, "Module title")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    module = (db.table("modules").select("id").eq("id", module_id)
              .eq("course_id", course_id).limit(1).execute().data)
    if not module:
        raise HTTPException(404, "Module not found in this course.")
    rows = db.table("modules").update({"title": title}).eq("id", module_id).execute().data
    return rows[0] if rows else {"id": module_id, "title": title}


def add_lesson(user_id: str, roles: set[str] | frozenset[str], course_id: str,
               module_id: str, title: str, content: str) -> dict:
    title = _required_text(title, "Lesson title")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    module = (db.table("modules").select("id").eq("id", module_id)
              .eq("course_id", course_id).limit(1).execute().data)
    if not module:
        raise HTTPException(404, "Module not found in this course.")
    existing = db.table("lessons").select("position").eq("module_id", module_id).execute().data
    position = max((item["position"] for item in existing), default=0) + 1
    rows = db.table("lessons").insert({
        "module_id": module_id, "title": title, "content": content, "position": position,
    }).execute().data
    return rows[0]


def update_lesson(user_id: str, roles: set[str] | frozenset[str], course_id: str,
                  module_id: str, lesson_id: str, changes: dict) -> dict:
    if not changes:
        raise HTTPException(422, "Provide a lesson title or content to update.")
    if any(value is None for value in changes.values()):
        raise HTTPException(422, "Lesson title and content cannot be null.")
    if "title" in changes:
        changes["title"] = _required_text(changes["title"], "Lesson title")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    module = (db.table("modules").select("id").eq("id", module_id)
              .eq("course_id", course_id).limit(1).execute().data)
    if not module:
        raise HTTPException(404, "Module not found in this course.")
    lesson = (db.table("lessons").select("id").eq("id", lesson_id)
              .eq("module_id", module_id).limit(1).execute().data)
    if not lesson:
        raise HTTPException(404, "Lesson not found in this module.")
    rows = db.table("lessons").update(changes).eq("id", lesson_id).execute().data
    return rows[0] if rows else {"id": lesson_id, **changes}


def publish_course(admin_id: str, course_id: str) -> dict:
    db = _get_db()
    course = _course_row(db, course_id)
    if course["status"] == "published":
        return {"id": course_id, "status": "published"}
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be published.")
    rows = (db.table("courses").select("modules(id,lessons(id,content))")
            .eq("id", course_id).limit(1).execute().data)
    tree = rows[0] if rows else {"modules": []}
    quiz = (db.table("assessments").select("id,assessment_questions(id)").eq("course_id", course_id)
            .eq("type", "quiz").limit(1).execute().data)
    quiz_questions = len(quiz[0].get("assessment_questions") or []) if quiz else 0
    try:
        validate_course_can_publish(tree, quiz_questions)
    except ValueError as exc:
        raise HTTPException(409, str(exc))
    db.table("courses").update({"status": "published"}).eq("id", course_id).execute()
    try:
        db.table("audit_log").insert({
            "actor_id": admin_id, "action": "publish_course", "entity": "courses",
            "entity_id": course_id, "details": {},
        }).execute()
    except Exception:
        _log.exception("Published course %s but could not write its audit record", course_id)
    return {"id": course_id, "status": "published"}


def ensure_material_access(user_id: str, roles: set[str] | frozenset[str], material_id: str) -> dict:
    db = _get_db()
    rows = (db.table("learning_materials").select("id,course_id")
            .eq("id", material_id).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Material not found.")
    _require_editor(db, rows[0]["course_id"], user_id, roles)
    return rows[0]


def upload_material(user_id: str, roles: set[str] | frozenset[str], course_id: str,
                    title: str, filename: str | None, content_type: str | None,
                    content: bytes) -> dict:
    try:
        validate_pdf_upload(filename, content_type, content)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    title = title.strip()
    if not title or len(title) > 200:
        raise HTTPException(422, "Material title must be between 1 and 200 characters.")
    db = _get_db()
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] == "archived":
        raise HTTPException(409, "Materials cannot be added to an archived course.")
    path = f"{course_id}/{uuid4()}.pdf"
    storage = db.storage.from_(get_settings().materials_bucket)
    try:
        storage.upload(path=path, file=content, file_options={
            "content-type": "application/pdf", "cache-control": "3600", "upsert": "false",
        })
    except Exception:
        raise HTTPException(502, "Could not upload the learning material.")
    try:
        row = db.table("learning_materials").insert({
            "course_id": course_id, "title": title, "storage_path": path,
            "mime_type": "application/pdf", "uploaded_by": user_id,
        }).execute().data[0]
    except Exception:
        try:
            storage.remove([path])
        except Exception:
            pass
        raise HTTPException(500, "Could not save the learning material record.")
    try:
        db.table("audit_log").insert({
            "actor_id": user_id, "action": "upload_learning_material", "entity": "learning_materials",
            "entity_id": row["id"], "details": {"course_id": course_id, "mime_type": "application/pdf"},
        }).execute()
    except Exception:
        _log.exception("Uploaded material %s but could not write its audit record", row["id"])
    row.pop("storage_path", None)
    return row


def _require_draft_editor(db, course_id: str, user_id: str, roles) -> dict:
    course = _require_editor(db, course_id, user_id, roles)
    if course["status"] != "draft":
        raise HTTPException(409, "Only draft courses can be edited.")
    return course


def _module_in_course(db, course_id: str, module_id: str) -> None:
    if not (db.table("modules").select("id").eq("id", module_id)
            .eq("course_id", course_id).limit(1).execute().data):
        raise HTTPException(404, "Module not found in this course.")


def delete_module(user_id: str, roles, course_id: str, module_id: str) -> None:
    """Delete a draft module and its lessons. Draft courses have no learners, so no progress is lost."""
    db = _get_db()
    _require_draft_editor(db, course_id, user_id, roles)
    _module_in_course(db, course_id, module_id)
    db.table("modules").delete().eq("id", module_id).eq("course_id", course_id).execute()


def delete_lesson(user_id: str, roles, course_id: str, module_id: str, lesson_id: str) -> None:
    db = _get_db()
    _require_draft_editor(db, course_id, user_id, roles)
    _module_in_course(db, course_id, module_id)
    deleted = db.table("lessons").delete().eq("id", lesson_id).eq("module_id", module_id).execute().data
    if not deleted:
        raise HTTPException(404, "Lesson not found in this module.")


def _reorder(db, table: str, parent_column: str, parent_id: str, ordered_ids: list[str]) -> None:
    current = [row["id"] for row in db.table(table).select("id").eq(parent_column, parent_id).execute().data]
    if len(ordered_ids) != len(set(ordered_ids)) or set(ordered_ids) != set(current):
        raise HTTPException(422, "Send every item in this list exactly once.")
    # Positions are unique per parent, so move everything out of the way first, then
    # write the final order, all in one transaction.
    with db.transaction() as connection:
        connection.execute(text(f"update {table} set position = -position - 1 where {parent_column} = :parent"),
                           {"parent": parent_id})
        for position, item_id in enumerate(ordered_ids, start=1):
            connection.execute(text(f"update {table} set position = :position where id = :id and {parent_column} = :parent"),
                               {"position": position, "id": item_id, "parent": parent_id})


def reorder_modules(user_id: str, roles, course_id: str, ordered_ids: list[str]) -> None:
    db = _get_db()
    _require_draft_editor(db, course_id, user_id, roles)
    _reorder(db, "modules", "course_id", course_id, ordered_ids)


def reorder_lessons(user_id: str, roles, course_id: str, module_id: str, ordered_ids: list[str]) -> None:
    db = _get_db()
    _require_draft_editor(db, course_id, user_id, roles)
    _module_in_course(db, course_id, module_id)
    _reorder(db, "lessons", "module_id", module_id, ordered_ids)


def set_course_archived(admin_id: str, course_id: str, archived: bool) -> dict:
    """Archive a course (hidden from learners), or restore an archived course as a draft."""
    db = _get_db()
    course = _course_row(db, course_id)
    if archived:
        if course["status"] == "archived":
            return {"id": course_id, "status": "archived"}
        new_status, action = "archived", "archive_course"
    else:
        if course["status"] != "archived":
            raise HTTPException(409, "Only archived courses can be restored.")
        new_status, action = "draft", "restore_course"
    db.table("courses").update({"status": new_status}).eq("id", course_id).execute()
    try:
        db.table("audit_log").insert({"actor_id": admin_id, "action": action, "entity": "courses",
                                      "entity_id": course_id, "details": {"from": course["status"]}}).execute()
    except Exception:
        _log.exception("Changed course %s to %s but could not write its audit record", course_id, new_status)
    return {"id": course_id, "status": new_status}
