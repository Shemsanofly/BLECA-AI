import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.core.db import get_db
from app.core.security import CurrentUser, require_roles
from app.schemas.learner import LearnerProfileIn
from app.services import course_service

router = APIRouter(tags=["learner"])
learner = Depends(require_roles("learner"))


def _get_profile(uid: str) -> dict:
    db = get_db()
    p = db.table("learner_profiles").select("*").eq("user_id", uid).limit(1).execute().data
    placement_ids = [row["id"] for row in db.table("assessments").select("id")
                     .eq("type", "placement").execute().data]
    done = bool(placement_ids) and (db.table("assessment_attempts").select("id", count="exact")
            .eq("learner_id", uid).in_("assessment_id", placement_ids)
            .not_.is_("submitted_at", "null").execute().count or 0) > 0
    rm = (db.table("roadmaps").select("id", count="exact").eq("learner_id", uid)
          .eq("status", "active").execute().count or 0) > 0
    enrollments = (db.table("enrollments").select(
        "course_id,status,courses(id,title,modules(id,lessons(id)))"
    ).eq("learner_id", uid).in_("status", ["active", "completed"]).order("enrolled_at", desc=True).execute().data)
    lesson_ids: set[str] = set()
    course_rows = []
    for enrollment in enrollments:
        course = enrollment.get("courses")
        if isinstance(course, list):
            course = course[0] if course else None
        if not course:
            continue
        ids = [lesson["id"] for module in (course.get("modules") or [])
               for lesson in (module.get("lessons") or [])]
        lesson_ids.update(ids)
        course_rows.append({
            "id": course["id"], "title": course["title"], "status": enrollment["status"],
            "lesson_ids": ids,
        })
    completed = set()
    if lesson_ids:
        completed = {row["lesson_id"] for row in db.table("lesson_progress").select("lesson_id")
                     .eq("learner_id", uid).in_("lesson_id", list(lesson_ids)).execute().data}
    for row in course_rows:
        ids = row.pop("lesson_ids")
        row["lesson_count"] = len(ids)
        row["completed_lessons"] = sum(1 for lesson_id in ids if lesson_id in completed)
    return {"profile": p[0] if p else None, "assessment_done": done,
            "has_roadmap": rm, "courses": course_rows}


def _put_profile(uid: str, body: LearnerProfileIn) -> dict:
    db = get_db()
    existing = db.table("learner_profiles").select("consent_at").eq("user_id", uid).limit(1).execute().data
    consent_at = (existing[0]["consent_at"] if existing and existing[0]["consent_at"]
                  else datetime.now(timezone.utc).isoformat())
    db.table("learner_profiles").upsert({
        "user_id": uid, "interests": body.interests, "goals": body.goals,
        "education_level": body.education_level, "current_level": body.current_level,
        "consent_at": consent_at,
    }).execute()
    db.table("profiles").update({"preferred_language": body.preferred_language}).eq("id", uid).execute()
    return {"ok": True}


@router.get("/learner/profile")
async def get_profile(user: CurrentUser = learner):
    return await asyncio.to_thread(_get_profile, user.id)


@router.put("/learner/profile")
async def put_profile(body: LearnerProfileIn, user: CurrentUser = learner):
    return await asyncio.to_thread(_put_profile, user.id, body)


def _courses(uid: str) -> list[dict]:
    db = get_db()
    cs = db.table("courses").select("id,title,description,level,language").eq("status", "published").execute().data
    enr = {r["course_id"] for r in db.table("enrollments").select("course_id").eq("learner_id", uid).execute().data}
    return [{**c, "enrolled": c["id"] in enr} for c in cs]


def _enroll(uid: str, course_id: str) -> dict:
    db = get_db()
    c = db.table("courses").select("id").eq("id", course_id).eq("status", "published").limit(1).execute().data
    if not c:
        raise HTTPException(404, "Course not found")
    ex = db.table("enrollments").select("id").eq("learner_id", uid).eq("course_id", course_id).limit(1).execute().data
    if not ex:
        db.table("enrollments").insert({"learner_id": uid, "course_id": course_id}).execute()
    return {"ok": True}


def _current_roadmap(uid: str) -> dict:
    rm = (get_db().table("roadmaps")
          .select("id,version,rationale,created_at,roadmap_items(position,reason,status,courses(id,title,level))")
          .eq("learner_id", uid).eq("status", "active").order("version", desc=True).limit(1).execute().data)
    if not rm:
        return {"roadmap": None}
    rm[0]["roadmap_items"].sort(key=lambda i: i["position"])
    return {"roadmap": rm[0]}


@router.get("/courses")
async def list_courses(user: CurrentUser = learner):
    return await asyncio.to_thread(_courses, user.id)


@router.post("/courses/{course_id}/enroll")
async def enroll(course_id: str, user: CurrentUser = learner):
    return await asyncio.to_thread(_enroll, user.id, course_id)


@router.get("/courses/{course_id}")
async def get_course(course_id: str, user: CurrentUser = learner):
    return await asyncio.to_thread(course_service.get_course, user.id, course_id)


@router.post("/courses/{course_id}/lessons/{lesson_id}/complete")
async def complete_lesson(course_id: str, lesson_id: str, user: CurrentUser = learner):
    return await asyncio.to_thread(course_service.complete_lesson, user.id, course_id, lesson_id)


@router.get("/roadmap/current")
async def current_roadmap(user: CurrentUser = learner):
    return await asyncio.to_thread(_current_roadmap, user.id)
