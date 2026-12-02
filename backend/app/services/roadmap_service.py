from app.core.db import get_db
from app.schemas.agents import RoadmapDraft
from app.services.pure import order_with_prerequisites


def save_roadmap(learner_id: str, draft: RoadmapDraft, run_id: str) -> str:
    db = get_db()
    published = {r["id"] for r in db.table("courses").select("id").eq("status", "published").execute().data}
    pre = db.table("course_prerequisites").select("course_id,prerequisite_course_id").execute().data
    prereqs: dict[str, set[str]] = {}
    for r in pre:
        prereqs.setdefault(r["course_id"], set()).add(r["prerequisite_course_id"])
    completed = {r["course_id"] for r in db.table("enrollments").select("course_id")
                 .eq("learner_id", learner_id).eq("status", "completed").execute().data}
    skill_ids = {r["name"].lower(): r["id"] for r in db.table("skills").select("id,name").execute().data}

    by_id = {it.course_id: it for it in draft.items}
    ordered = order_with_prerequisites([it.course_id for it in draft.items], prereqs, completed, published)

    prev = (db.table("roadmaps").select("id,version").eq("learner_id", learner_id)
            .order("version", desc=True).limit(1).execute().data)
    version = (prev[0]["version"] + 1) if prev else 1
    db.table("roadmaps").update({"status": "superseded"}).eq("learner_id", learner_id).eq("status", "active").execute()
    rm = db.table("roadmaps").insert({
        "learner_id": learner_id, "version": version, "status": "active",
        "rationale": draft.rationale, "agent_run_id": run_id,
    }).execute().data[0]
    rows = []
    for pos, cid in enumerate(ordered, start=1):
        it = by_id.get(cid)
        rows.append({
            "roadmap_id": rm["id"], "course_id": cid, "position": pos,
            "skill_id": skill_ids.get(it.skill_name.lower()) if it else None,
            "reason": it.reason if it else "Prerequisite for a later course.",
        })
    db.table("roadmap_items").insert(rows).execute()
    return rm["id"]
