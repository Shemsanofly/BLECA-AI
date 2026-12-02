"""In-app notifications, plus email when SMTP is configured and the person allows it.

Notifying never fails the action that caused it: problems are logged, not raised.
"""
import logging
import smtplib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.message import EmailMessage
from uuid import UUID

from fastapi import HTTPException

from app.core.config import get_settings
from app.core.db import get_db

_log = logging.getLogger(__name__)
_email_pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="email")

# Email wording. The app shows the same kinds using its own translations.
TEMPLATES: dict[str, dict[str, tuple[str, str]]] = {
    "review_completed": {
        "en": ("Your answers have been reviewed",
               "A reviewer has graded your written answers in {assessment_title}. Your score is now {score}%."),
        "sw": ("Majibu yako yamekaguliwa",
               "Mkaguzi ameweka alama kwa majibu yako ya maandishi katika {assessment_title}. Matokeo yako sasa ni {score}%."),
    },
    "mentor_assigned": {
        "en": ("You have a mentor", "{mentor_name} is now your mentor on BLECA AI."),
        "sw": ("Umepata mshauri", "{mentor_name} sasa ni mshauri wako kwenye BLECA AI."),
    },
    "mentee_assigned": {
        "en": ("You have a new mentee", "{learner_name} has been matched with you as a mentee."),
        "sw": ("Umepata mwanafunzi mpya", "{learner_name} amepangwa kwako kama mwanafunzi wako."),
    },
    "session_scheduled": {
        "en": ("Mentoring session added", "{mentor_name} added a mentoring session on {when}."),
        "sw": ("Kikao cha ushauri kimeongezwa", "{mentor_name} ameongeza kikao cha ushauri tarehe {when}."),
    },
    "mentorship_ended": {
        "en": ("Mentorship ended", "Your mentorship with {name} has ended."),
        "sw": ("Ushauri umeisha", "Ushauri wako na {name} umemalizika."),
    },
    "certificate_issued": {
        "en": ("You earned a certificate", "Congratulations! You completed {course_title} and earned a certificate."),
        "sw": ("Umepata cheti", "Hongera! Umekamilisha {course_title} na umepata cheti."),
    },
}
KINDS = frozenset(TEMPLATES)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def render(kind: str, params: dict, lang: str) -> tuple[str, str]:
    subject, body = TEMPLATES[kind]["sw" if lang == "sw" else "en"]
    return subject, body.format_map({k: ("" if v is None else v) for k, v in params.items()})


def notify(user_id: str, kind: str, params: dict | None = None, link: str | None = None) -> None:
    """Record a notification and, if possible, email it. Never raises."""
    if kind not in KINDS:
        _log.error("Unknown notification kind %s", kind)
        return
    params = params or {}
    try:
        row = get_db().table("notifications").insert(
            {"user_id": user_id, "kind": kind, "params": params, "link": link}).execute().data[0]
    except Exception:
        _log.exception("Could not record %s notification for %s", kind, user_id)
        return
    settings = get_settings()
    if settings.smtp_host and settings.smtp_from:
        _email_pool.submit(_email, row["id"], user_id, kind, params, link)


def _send(to: str, subject: str, body: str) -> None:
    s = get_settings()
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.smtp_from, to, subject
    msg.set_content(body)
    with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15) as smtp:
        if s.smtp_starttls:
            smtp.starttls()
        if s.smtp_username:
            smtp.login(s.smtp_username, s.smtp_password or "")
        smtp.send_message(msg)


def _email(notification_id: str, user_id: str, kind: str, params: dict, link: str | None) -> bool:
    """Email one notification if the person has an address and hasn't opted out."""
    try:
        db = get_db()
        rows = (db.table("profiles").select("email,preferred_language,email_notifications")
                .eq("id", user_id).limit(1).execute().data)
        if not rows or not rows[0].get("email") or not rows[0].get("email_notifications", True):
            return False
        subject, body = render(kind, params, rows[0].get("preferred_language") or "en")
        if link:
            body += f"\n\n{get_settings().app_url.rstrip('/')}{link}"
        _send(rows[0]["email"], subject, body)
        db.table("notifications").update({"emailed_at": _now()}).eq("id", notification_id).execute()
        return True
    except Exception:
        _log.exception("Could not email %s notification %s", kind, notification_id)
        return False


def list_for(user_id: str, limit: int = 30) -> dict:
    db = get_db()
    rows = (db.table("notifications").select("id,kind,params,link,read_at,created_at")
            .eq("user_id", user_id).order("created_at", desc=True).limit(limit).execute().data)
    unread = (db.table("notifications").select("id", count="exact").eq("user_id", user_id)
              .is_("read_at", "null").execute().count or 0)
    pref = db.table("profiles").select("email_notifications").eq("id", user_id).limit(1).execute().data
    return {"items": rows, "unread": unread,
            "email_enabled": bool(get_settings().smtp_host),
            "email_notifications": bool(pref[0].get("email_notifications", True)) if pref else True}


def mark_read(user_id: str, ids: list[str] | None) -> None:
    query = get_db().table("notifications").update({"read_at": _now()}).eq("user_id", user_id).is_("read_at", "null")
    if ids is not None:
        valid = []
        for i in ids:
            try:
                UUID(str(i))
                valid.append(i)
            except ValueError:
                raise HTTPException(422, "Invalid notification id.")
        query = query.in_("id", valid)
    query.execute()


def set_email_preference(user_id: str, enabled: bool) -> None:
    get_db().table("profiles").update({"email_notifications": enabled}).eq("id", user_id).execute()
