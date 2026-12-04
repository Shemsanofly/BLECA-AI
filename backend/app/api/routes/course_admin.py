import asyncio

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Response, UploadFile

from app.core.security import CurrentUser, require_roles
from app.schemas.course_management import (
    CourseCreateIn,
    CourseQuizIn,
    CourseUpdateIn,
    LessonCreateIn,
    LessonUpdateIn,
    ModuleCreateIn,
    ModuleUpdateIn,
    ReorderIn,
)
from app.services import course_analytics
from app.services import course_management as svc
from app.services.course_management_rules import MAX_PDF_BYTES

router = APIRouter(prefix="/admin/courses", tags=["course-management"])
staff = Depends(require_roles("admin", "instructor"))


@router.get("")
async def list_courses(user: CurrentUser = staff):
    return await asyncio.to_thread(svc.list_courses, user.id, user.roles)


@router.post("", status_code=201)
async def create_course(body: CourseCreateIn, user: CurrentUser = staff):
    return await asyncio.to_thread(svc.create_course, user.id, body.model_dump())


@router.get("/{course_id}")
async def get_course(course_id: str, user: CurrentUser = staff):
    return await asyncio.to_thread(svc.get_course, user.id, user.roles, course_id)


@router.get("/{course_id}/analytics")
async def get_analytics(course_id: str, user: CurrentUser = staff):
    return await asyncio.to_thread(course_analytics.get_course_analytics, user.id, user.roles, course_id)


@router.get("/{course_id}/assessment")
async def get_assessment(course_id: str, user: CurrentUser = staff):
    return await asyncio.to_thread(svc.get_course_quiz, user.id, user.roles, course_id)


@router.put("/{course_id}/assessment")
async def save_assessment(course_id: str, body: CourseQuizIn, user: CurrentUser = staff):
    return await asyncio.to_thread(
        svc.save_course_quiz, user.id, user.roles, course_id, body.model_dump()
    )


@router.patch("/{course_id}")
async def update_course(course_id: str, body: CourseUpdateIn, user: CurrentUser = staff):
    changes = body.model_dump(exclude_unset=True)
    return await asyncio.to_thread(svc.update_course, user.id, user.roles, course_id, changes)


@router.post("/{course_id}/modules", status_code=201)
async def add_module(course_id: str, body: ModuleCreateIn, user: CurrentUser = staff):
    return await asyncio.to_thread(svc.add_module, user.id, user.roles, course_id, body.title)


@router.patch("/{course_id}/modules/{module_id}")
async def update_module(course_id: str, module_id: str, body: ModuleUpdateIn,
                        user: CurrentUser = staff):
    return await asyncio.to_thread(
        svc.update_module, user.id, user.roles, course_id, module_id, body.title
    )


@router.put("/{course_id}/modules/order")
async def reorder_modules(course_id: str, body: ReorderIn, user: CurrentUser = staff):
    await asyncio.to_thread(svc.reorder_modules, user.id, user.roles, course_id, body.ids)
    return {"ok": True}


@router.delete("/{course_id}/modules/{module_id}", status_code=204)
async def delete_module(course_id: str, module_id: str, user: CurrentUser = staff):
    await asyncio.to_thread(svc.delete_module, user.id, user.roles, course_id, module_id)
    return Response(status_code=204)


@router.put("/{course_id}/modules/{module_id}/lessons/order")
async def reorder_lessons(course_id: str, module_id: str, body: ReorderIn, user: CurrentUser = staff):
    await asyncio.to_thread(svc.reorder_lessons, user.id, user.roles, course_id, module_id, body.ids)
    return {"ok": True}


@router.delete("/{course_id}/modules/{module_id}/lessons/{lesson_id}", status_code=204)
async def delete_lesson(course_id: str, module_id: str, lesson_id: str, user: CurrentUser = staff):
    await asyncio.to_thread(svc.delete_lesson, user.id, user.roles, course_id, module_id, lesson_id)
    return Response(status_code=204)


@router.post("/{course_id}/modules/{module_id}/lessons", status_code=201)
async def add_lesson(course_id: str, module_id: str, body: LessonCreateIn,
                     user: CurrentUser = staff):
    return await asyncio.to_thread(
        svc.add_lesson, user.id, user.roles, course_id, module_id, body.title, body.content
    )


@router.patch("/{course_id}/modules/{module_id}/lessons/{lesson_id}")
async def update_lesson(course_id: str, module_id: str, lesson_id: str,
                        body: LessonUpdateIn, user: CurrentUser = staff):
    return await asyncio.to_thread(
        svc.update_lesson, user.id, user.roles, course_id, module_id, lesson_id,
        body.model_dump(exclude_unset=True),
    )


@router.post("/{course_id}/materials", status_code=201)
async def upload_material(
    course_id: str,
    title: str = Form(..., min_length=1, max_length=200),
    file: UploadFile = File(...),
    user: CurrentUser = staff,
):
    await asyncio.to_thread(svc.ensure_course_editor, user.id, user.roles, course_id)
    content = await file.read(MAX_PDF_BYTES + 1)
    await file.close()
    return await asyncio.to_thread(
        svc.upload_material, user.id, user.roles, course_id, title,
        file.filename, file.content_type, content,
    )


@router.post("/{course_id}/publish")
async def publish_course(course_id: str, user: CurrentUser = Depends(require_roles("admin"))):
    return await asyncio.to_thread(svc.publish_course, user.id, course_id)


@router.post("/{course_id}/archive")
async def archive_course(course_id: str, user: CurrentUser = Depends(require_roles("admin"))):
    return await asyncio.to_thread(svc.set_course_archived, user.id, course_id, True)


@router.post("/{course_id}/restore")
async def restore_course(course_id: str, user: CurrentUser = Depends(require_roles("admin"))):
    return await asyncio.to_thread(svc.set_course_archived, user.id, course_id, False)


@router.post("/{course_id}/materials/{material_id}/approve-and-ingest", status_code=202)
async def approve_material(course_id: str, material_id: str, background: BackgroundTasks,
                           user: CurrentUser = staff):
    """Start indexing in the background; poll the course to see ingest_status."""
    material = await asyncio.to_thread(svc.ensure_material_access, user.id, user.roles, material_id)
    if material["course_id"] != course_id:
        raise HTTPException(404, "Material not found in this course.")
    from app.services import ingestion
    await asyncio.to_thread(ingestion.start_ingest, material_id)
    background.add_task(ingestion.run_ingest, material_id, user.id)
    return {"material_id": material_id, "ingest_status": "processing"}
