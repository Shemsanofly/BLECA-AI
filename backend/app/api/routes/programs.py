"""Routes for written-answer review, mentoring and certificates."""
import asyncio

from fastapi import APIRouter, Depends, Query, Request, Response

from app.core.ratelimit import certificate_lookups, client_ip

from app.core.security import CurrentUser, require_roles
from app.schemas.programs import (AssignMentorIn, EmailPreferenceIn, MarkReadIn, MentorProfileIn,
                                  ReviewIn, SessionIn)
from app.core.security import get_current_user
from app.services import (certificate_service, mentoring_service, notification_service,
                          results_service, review_service)

router = APIRouter(tags=["programs"])
public = APIRouter(tags=["public"])
staff = Depends(require_roles("admin", "instructor"))
admin = Depends(require_roles("admin"))
mentor = Depends(require_roles("mentor"))
learner = Depends(require_roles("learner"))


# ---- Written-answer review (admins and instructors) ----
@router.get("/reviews/attempts")
async def list_reviews(status: str = Query("pending", pattern="^(pending|reviewed)$"), user: CurrentUser = staff):
    """Admins see every attempt; instructors only those on courses they created or teach."""
    def run():
        ids = review_service.reviewable_assessment_ids(user.id, user.roles)
        return review_service.list_attempts(status, assessment_ids=ids)
    return await asyncio.to_thread(run)


@router.get("/reviews/attempts/{attempt_id}")
async def get_review(attempt_id: str, user: CurrentUser = staff):
    def run():
        review_service.ensure_can_review(user.id, user.roles, attempt_id)
        return review_service.get_attempt(attempt_id)
    return await asyncio.to_thread(run)


@router.post("/reviews/attempts/{attempt_id}")
async def submit_review(attempt_id: str, body: ReviewIn, user: CurrentUser = staff):
    grades = {qid: g.model_dump() for qid, g in body.grades.items()}

    def run():
        review_service.ensure_can_review(user.id, user.roles, attempt_id)
        return review_service.submit_review(user.id, attempt_id, grades)
    return await asyncio.to_thread(run)


# ---- Mentoring ----
@router.get("/mentor/profile")
async def get_mentor_profile(user: CurrentUser = mentor):
    return await asyncio.to_thread(mentoring_service.get_mentor_profile, user.id)


@router.put("/mentor/profile")
async def save_mentor_profile(body: MentorProfileIn, user: CurrentUser = mentor):
    return await asyncio.to_thread(mentoring_service.save_mentor_profile, user.id, body.model_dump())


@router.get("/mentor/mentees")
async def my_mentees(user: CurrentUser = mentor):
    return await asyncio.to_thread(mentoring_service.my_mentees, user.id)


@router.post("/mentor/assignments/{assignment_id}/sessions", status_code=201)
async def add_session(assignment_id: str, body: SessionIn, user: CurrentUser = mentor):
    return await asyncio.to_thread(mentoring_service.add_session, user.id, assignment_id,
                                   body.scheduled_at, body.notes)


@router.post("/mentoring/assignments/{assignment_id}/end", status_code=204)
async def end_mentorship(assignment_id: str,
                         user: CurrentUser = Depends(require_roles("admin", "mentor"))):
    await asyncio.to_thread(mentoring_service.end, user.id, user.roles, assignment_id)
    return Response(status_code=204)


@router.get("/learner/mentor")
async def my_mentor(user: CurrentUser = learner):
    return {"mentor": await asyncio.to_thread(mentoring_service.my_mentor, user.id)}


@router.get("/admin/mentoring/assignments")
async def active_mentorships(user: CurrentUser = admin):
    return await asyncio.to_thread(mentoring_service.list_active)


@router.get("/admin/mentoring/learners/{learner_id}/suggestions")
async def mentor_suggestions(learner_id: str, user: CurrentUser = admin):
    return await asyncio.to_thread(mentoring_service.mentor_suggestions, learner_id)


@router.post("/admin/mentoring/assignments", status_code=201)
async def assign_mentor(body: AssignMentorIn, user: CurrentUser = admin):
    return await asyncio.to_thread(mentoring_service.assign, user.id, body.learner_id, body.mentor_id)


# ---- Certificates ----
@router.get("/learner/certificates")
async def my_certificates(user: CurrentUser = learner):
    return await asyncio.to_thread(certificate_service.my_certificates, user.id)


@router.get("/admin/certificates")
async def recent_certificates(user: CurrentUser = admin):
    return await asyncio.to_thread(certificate_service.list_recent)


@router.post("/admin/certificates/{code}/revoke")
async def revoke_certificate(code: str, user: CurrentUser = admin):
    return await asyncio.to_thread(certificate_service.set_revoked, user.id, code, True)


@router.post("/admin/certificates/{code}/reinstate")
async def reinstate_certificate(code: str, user: CurrentUser = admin):
    return await asyncio.to_thread(certificate_service.set_revoked, user.id, code, False)


@public.get("/certificates/verify/{code}")
async def verify_certificate(code: str, request: Request):
    """Public: anyone with a certificate's code can check it is genuine (rate-limited per address)."""
    certificate_lookups.check(f"verify:{client_ip(request)}")
    return await asyncio.to_thread(certificate_service.verify, code)


# ---- Results and notifications ----
@router.get("/learner/results")
async def my_results(user: CurrentUser = learner):
    return await asyncio.to_thread(results_service.my_results, user.id)


signed_in = Depends(get_current_user)


@router.get("/notifications")
async def my_notifications(user: CurrentUser = signed_in):
    return await asyncio.to_thread(notification_service.list_for, user.id)


@router.post("/notifications/read", status_code=204)
async def mark_notifications_read(body: MarkReadIn, user: CurrentUser = signed_in):
    await asyncio.to_thread(notification_service.mark_read, user.id, body.ids)
    return Response(status_code=204)


@router.put("/notifications/preferences", status_code=204)
async def set_notification_preferences(body: EmailPreferenceIn, user: CurrentUser = signed_in):
    await asyncio.to_thread(notification_service.set_email_preference, user.id, body.email_notifications)
    return Response(status_code=204)
