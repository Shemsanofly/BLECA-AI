"""Mentor profiles, mentor assignments, and mentoring sessions."""
import re
from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException

from app.core.db import get_db
from app.services import notification_service

_ACTIVE = ["approved", "active"]


def _uuid(value: str, what: str) -> str:
    try:
        UUID(str(value))
        return str(value)
    except ValueError:
        raise HTTPException(404, f"{what} not found.")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _words(values) -> set[str]:
    return {w for v in values or [] for w in re.findall(r"[a-z0-9+#]+", str(v).lower()) if len(w) > 2}


def match_score(interests: list[str], goals: str | None, expertise: list[str]) -> float:
    """Share of the mentor's expertise words that appear in the learner's interests and goals (0-100)."""
    mentor = _words(expertise)
    if not mentor:
        return 0.0
    learner = _words(interests) | _words([goals or ""])
    return round(100 * len(mentor & learner) / len(mentor), 1)


# ---- Mentor's own profile ----

def get_mentor_profile(user_id: str) -> dict:
    rows = get_db().table("mentor_profiles").select("*").eq("user_id", user_id).limit(1).execute().data
    return rows[0] if rows else {"user_id": user_id, "bio": "", "expertise": [], "capacity": 5, "is_active": True}


def save_mentor_profile(user_id: str, body: dict) -> dict:
    expertise = list(dict.fromkeys(e.strip() for e in body["expertise"] if e.strip()))[:20]
    row = {"user_id": user_id, "bio": body["bio"].strip(), "expertise": expertise,
           "capacity": body["capacity"], "is_active": body["is_active"]}
    get_db().table("mentor_profiles").upsert(row, on_conflict="user_id").execute()
    return get_mentor_profile(user_id)


# ---- Admin: assign and end ----

def _names(db, ids: list[str]) -> dict[str, dict]:
    if not ids:
        return {}
    return {p["id"]: p for p in db.table("profiles").select("id,full_name,email").in_("id", ids).execute().data}


def _active_counts(db, mentor_ids: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {m: 0 for m in mentor_ids}
    if mentor_ids:
        for row in (db.table("mentor_assignments").select("mentor_id").in_("mentor_id", mentor_ids)
                    .in_("status", _ACTIVE).execute().data):
            counts[row["mentor_id"]] = counts.get(row["mentor_id"], 0) + 1
    return counts


def mentor_suggestions(learner_id: str) -> list[dict]:
    """Active mentors with free capacity, best expertise match first."""
    db = get_db()
    learner_id = _uuid(learner_id, "Learner")
    lp = db.table("learner_profiles").select("interests,goals").eq("user_id", learner_id).limit(1).execute().data
    interests, goals = (lp[0].get("interests") or [], lp[0].get("goals")) if lp else ([], None)
    mentor_role = {r["user_id"] for r in db.table("user_roles").select("user_id").eq("role", "mentor").execute().data}
    mentors = [m for m in db.table("mentor_profiles").select("*").eq("is_active", True).execute().data
               if m["user_id"] in mentor_role and m["user_id"] != learner_id]
    counts = _active_counts(db, [m["user_id"] for m in mentors])
    names = _names(db, [m["user_id"] for m in mentors])
    out = []
    for m in mentors:
        load = counts.get(m["user_id"], 0)
        if load >= m["capacity"]:
            continue
        out.append({"mentor_id": m["user_id"], "full_name": names.get(m["user_id"], {}).get("full_name", ""),
                    "bio": m.get("bio") or "", "expertise": m.get("expertise") or [],
                    "active_mentees": load, "capacity": m["capacity"],
                    "match_score": match_score(interests, goals, m.get("expertise") or [])})
    return sorted(out, key=lambda r: (-r["match_score"], r["active_mentees"], r["full_name"]))


def assign(admin_id: str, learner_id: str, mentor_id: str) -> dict:
    db = get_db()
    learner_id, mentor_id = _uuid(learner_id, "Learner"), _uuid(mentor_id, "Mentor")
    if learner_id == mentor_id:
        raise HTTPException(422, "A person cannot mentor themselves.")
    if not db.table("user_roles").select("user_id").eq("user_id", learner_id).eq("role", "learner").limit(1).execute().data:
        raise HTTPException(404, "Learner not found.")
    suggestion = next((s for s in mentor_suggestions(learner_id) if s["mentor_id"] == mentor_id), None)
    if suggestion is None:
        raise HTTPException(409, "This mentor is not available (inactive, not a mentor, or at capacity).")
    if db.table("mentor_assignments").select("id").eq("learner_id", learner_id).in_("status", _ACTIVE).limit(1).execute().data:
        raise HTTPException(409, "This learner already has a mentor. End that mentorship first.")
    row = db.table("mentor_assignments").insert({
        "learner_id": learner_id, "mentor_id": mentor_id, "status": "active", "proposed_by": "admin",
        "match_score": suggestion["match_score"], "approved_by": admin_id, "started_at": _now(),
    }).execute().data[0]
    db.table("audit_log").insert({"actor_id": admin_id, "action": "assign_mentor", "entity": "mentor_assignments",
                                  "entity_id": row["id"], "details": {"learner_id": learner_id, "mentor_id": mentor_id}}).execute()
    names = _names(db, [learner_id, mentor_id])
    notification_service.notify(learner_id, "mentor_assigned",
                                {"mentor_name": names.get(mentor_id, {}).get("full_name", "")}, "/dashboard")
    notification_service.notify(mentor_id, "mentee_assigned",
                                {"learner_name": names.get(learner_id, {}).get("full_name", "")}, "/mentor")
    return row


def _describe_assignments(db, rows: list[dict]) -> list[dict]:
    names = _names(db, list({r["learner_id"] for r in rows} | {r["mentor_id"] for r in rows}))
    return [{"id": r["id"], "status": r["status"], "started_at": r.get("started_at"),
             "learner_id": r["learner_id"], "learner_name": names.get(r["learner_id"], {}).get("full_name", ""),
             "mentor_id": r["mentor_id"], "mentor_name": names.get(r["mentor_id"], {}).get("full_name", "")}
            for r in rows]


def list_active() -> list[dict]:
    db = get_db()
    rows = db.table("mentor_assignments").select("*").in_("status", _ACTIVE).order("started_at", desc=True).execute().data
    return _describe_assignments(db, rows)


def end(actor_id: str, roles, assignment_id: str) -> None:
    db = get_db()
    assignment_id = _uuid(assignment_id, "Mentorship")
    rows = db.table("mentor_assignments").select("*").eq("id", assignment_id).in_("status", _ACTIVE).limit(1).execute().data
    if not rows:
        raise HTTPException(404, "Mentorship not found.")
    if "admin" not in roles and rows[0]["mentor_id"] != actor_id:
        raise HTTPException(403, "Only the mentor or an admin can end this mentorship.")
    db.table("mentor_assignments").update({"status": "ended", "ended_at": _now()}).eq("id", assignment_id).execute()
    db.table("audit_log").insert({"actor_id": actor_id, "action": "end_mentorship", "entity": "mentor_assignments",
                                  "entity_id": assignment_id, "details": {}}).execute()
    learner_id, mentor_id = rows[0]["learner_id"], rows[0]["mentor_id"]
    names = _names(db, [learner_id, mentor_id])
    # Tell whoever did not end it (both, if an admin did).
    if actor_id != learner_id:
        notification_service.notify(learner_id, "mentorship_ended",
                                    {"name": names.get(mentor_id, {}).get("full_name", "")}, "/dashboard")
    if actor_id != mentor_id:
        notification_service.notify(mentor_id, "mentorship_ended",
                                    {"name": names.get(learner_id, {}).get("full_name", "")}, "/mentor")


# ---- Sessions ----

def _sessions(db, assignment_ids: list[str]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {a: [] for a in assignment_ids}
    if assignment_ids:
        for s in (db.table("mentor_sessions").select("id,assignment_id,scheduled_at,notes")
                  .in_("assignment_id", assignment_ids).order("scheduled_at", desc=True).execute().data):
            out.setdefault(s["assignment_id"], []).append(s)
    return out


def add_session(mentor_id: str, assignment_id: str, scheduled_at: datetime, notes: str) -> dict:
    db = get_db()
    assignment_id = _uuid(assignment_id, "Mentorship")
    owned = (db.table("mentor_assignments").select("id,learner_id").eq("id", assignment_id).eq("mentor_id", mentor_id)
             .in_("status", _ACTIVE).limit(1).execute().data)
    if not owned:
        raise HTTPException(404, "Mentorship not found.")
    session = db.table("mentor_sessions").insert({
        "assignment_id": assignment_id, "scheduled_at": scheduled_at.isoformat(),
        "notes": notes.strip() or None, "created_by": mentor_id,
    }).execute().data[0]
    mentor_name = _names(db, [mentor_id]).get(mentor_id, {}).get("full_name", "")
    notification_service.notify(owned[0]["learner_id"], "session_scheduled", {
        "mentor_name": mentor_name, "scheduled_at": scheduled_at.isoformat(),
        "when": scheduled_at.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
    }, "/dashboard")
    return session


# ---- What each side sees ----

def my_mentees(mentor_id: str) -> list[dict]:
    db = get_db()
    rows = (db.table("mentor_assignments").select("*").eq("mentor_id", mentor_id)
            .in_("status", _ACTIVE).order("started_at").execute().data)
    if not rows:
        return []
    learner_ids = [r["learner_id"] for r in rows]
    names = _names(db, learner_ids)
    goals = {p["user_id"]: p for p in db.table("learner_profiles").select("user_id,goals,interests")
             .in_("user_id", learner_ids).execute().data}
    enrolments: dict[str, dict[str, int]] = {}
    for e in (db.table("enrollments").select("learner_id,status").in_("learner_id", learner_ids)
              .in_("status", ["active", "completed"]).execute().data):
        counts = enrolments.setdefault(e["learner_id"], {"active": 0, "completed": 0})
        counts[e["status"]] += 1
    sessions = _sessions(db, [r["id"] for r in rows])
    return [{"assignment_id": r["id"], "started_at": r.get("started_at"), "learner_id": r["learner_id"],
             "full_name": names.get(r["learner_id"], {}).get("full_name", ""),
             "email": names.get(r["learner_id"], {}).get("email"),
             "goals": goals.get(r["learner_id"], {}).get("goals"),
             "interests": goals.get(r["learner_id"], {}).get("interests") or [],
             "courses_active": enrolments.get(r["learner_id"], {}).get("active", 0),
             "courses_completed": enrolments.get(r["learner_id"], {}).get("completed", 0),
             "sessions": sessions.get(r["id"], [])} for r in rows]


def my_mentor(learner_id: str) -> dict | None:
    db = get_db()
    rows = (db.table("mentor_assignments").select("*").eq("learner_id", learner_id)
            .in_("status", _ACTIVE).limit(1).execute().data)
    if not rows:
        return None
    a = rows[0]
    person = _names(db, [a["mentor_id"]]).get(a["mentor_id"], {})
    profile = get_mentor_profile(a["mentor_id"])
    return {"assignment_id": a["id"], "started_at": a.get("started_at"), "mentor_id": a["mentor_id"],
            "full_name": person.get("full_name", ""), "email": person.get("email"),
            "bio": profile.get("bio") or "", "expertise": profile.get("expertise") or [],
            "sessions": _sessions(db, [a["id"]]).get(a["id"], [])}
