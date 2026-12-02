"""Course certificates: issued on completion, verifiable by anyone with the code."""
import base64
import logging
import secrets
from datetime import datetime, timezone

from fastapi import HTTPException

from app.core.db import get_db

_log = logging.getLogger(__name__)


def new_code() -> str:
    """80 random bits as 16 base32 characters, e.g. BLECA-7K2M-Q9XD-4HTP-W3NA."""
    raw = base64.b32encode(secrets.token_bytes(10)).decode()
    return "BLECA-" + "-".join(raw[i:i + 4] for i in range(0, 16, 4))


def normalize_code(code: str) -> str:
    return "".join(code.split()).upper()


def ensure_certificate(learner_id: str, course_id: str) -> dict:
    """Issue the learner's certificate for a completed course, once. Safe to call repeatedly."""
    db = get_db()
    existing = (db.table("certificates").select("*").eq("learner_id", learner_id)
                .eq("course_id", course_id).limit(1).execute().data)
    if existing:
        return existing[0]
    row = {"learner_id": learner_id, "course_id": course_id, "code": new_code(),
           "status": "issued", "issued_at": datetime.now(timezone.utc).isoformat()}
    try:
        created = db.table("certificates").insert(row).execute().data[0]
    except Exception:
        # A concurrent request may have issued it first (unique learner/course).
        existing = (db.table("certificates").select("*").eq("learner_id", learner_id)
                    .eq("course_id", course_id).limit(1).execute().data)
        if existing:
            return existing[0]
        _log.exception("Could not issue certificate for %s / %s", learner_id, course_id)
        raise
    from app.services import notification_service
    course = db.table("courses").select("title").eq("id", course_id).limit(1).execute().data
    notification_service.notify(learner_id, "certificate_issued", {
        "course_title": course[0]["title"] if course else "", "code": created["code"],
    }, f"/certificates/{created['code']}")
    return created


def _describe(db, rows: list[dict]) -> list[dict]:
    course_ids = list({r["course_id"] for r in rows})
    learner_ids = list({r["learner_id"] for r in rows})
    courses = {c["id"]: c["title"] for c in db.table("courses").select("id,title").in_("id", course_ids).execute().data}
    names = {p["id"]: p["full_name"] for p in db.table("profiles").select("id,full_name").in_("id", learner_ids).execute().data}
    return [{"code": r["code"], "status": r["status"], "issued_at": r.get("issued_at"),
             "course_id": r["course_id"], "course_title": courses.get(r["course_id"], ""),
             "learner_name": names.get(r["learner_id"], "")} for r in rows]


def my_certificates(learner_id: str) -> list[dict]:
    db = get_db()
    rows = (db.table("certificates").select("*").eq("learner_id", learner_id)
            .in_("status", ["issued"]).order("issued_at", desc=True).execute().data)
    return _describe(db, rows)


def verify(code: str) -> dict:
    """Public lookup. Returns only what a certificate shows on its face."""
    db = get_db()
    rows = (db.table("certificates").select("*").eq("code", normalize_code(code))
            .in_("status", ["issued", "revoked"]).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "No certificate has this code.")
    return _describe(db, rows)[0]


def list_recent(limit: int = 50) -> list[dict]:
    db = get_db()
    rows = (db.table("certificates").select("*").in_("status", ["issued", "revoked"])
            .order("issued_at", desc=True).limit(limit).execute().data)
    return _describe(db, rows)


def set_revoked(admin_id: str, code: str, revoked: bool) -> dict:
    db = get_db()
    code = normalize_code(code)
    rows = db.table("certificates").select("id,status").eq("code", code).limit(1).execute().data
    if not rows:
        raise HTTPException(404, "No certificate has this code.")
    status = "revoked" if revoked else "issued"
    db.table("certificates").update({"status": status}).eq("code", code).execute()
    db.table("audit_log").insert({"actor_id": admin_id, "action": "revoke_certificate" if revoked else "reinstate_certificate",
                                  "entity": "certificates", "entity_id": rows[0]["id"], "details": {"code": code}}).execute()
    return verify(code)
