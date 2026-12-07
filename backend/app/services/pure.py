"""Pure functions: easy to unit test, no network or env needed."""

from copy import deepcopy


def _chunk_spans(text: str, size: int, overlap: int) -> list[tuple[int, str]]:
    """Split whitespace-normalized text into overlapping chunks with their start offsets."""
    spans, start = [], 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):  # prefer to break at a sentence/space
            cut = max(text.rfind(". ", start, end), text.rfind(" ", start, end))
            if cut > start + size // 2:
                end = cut + 1
        raw = text[start:end]
        chunk = raw.strip()
        if chunk:
            spans.append((start + len(raw) - len(raw.lstrip()), chunk))
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return spans


def chunk_text(text: str, size: int = 900, overlap: int = 120) -> list[str]:
    return [chunk for _, chunk in _chunk_spans(" ".join(text.split()), size, overlap)]


def chunk_pages(pages: list[str], size: int = 900, overlap: int = 120) -> list[tuple[str, int]]:
    """Chunk a paged document and return (chunk, 1-based page where the chunk starts).

    Produces exactly the same chunks as chunk_text("\n".join(pages)), so existing
    retrieval behaviour is unchanged; only the page attribution is added."""
    starts: list[tuple[int, int]] = []   # (offset in joined text, page number)
    parts: list[str] = []
    offset = 0
    for number, page in enumerate(pages, start=1):
        normalized = " ".join(page.split())
        if not normalized:
            continue
        if parts:
            offset += 1  # the joining space
        starts.append((offset, number))
        parts.append(normalized)
        offset += len(normalized)
    joined = " ".join(parts)
    result = []
    for start, chunk in _chunk_spans(joined, size, overlap):
        page = next(number for begin, number in reversed(starts) if begin <= start)
        result.append((chunk, page))
    return result


def excerpt(text: str, limit: int = 280) -> str:
    """Shorten text for display, cutting at a word boundary."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    cut = text.rfind(" ", 0, limit)
    return text[:cut if cut > limit // 2 else limit].rstrip(" .,;:") + "…"


def order_with_prerequisites(
    course_ids: list[str],
    prereqs: dict[str, set[str]],
    completed: set[str],
    published: set[str],
) -> list[str]:
    """Return course_ids ordered so prerequisites come first.
    Missing published prerequisites are added automatically."""
    ordered: list[str] = []

    def visit(c: str, stack: frozenset[str]) -> None:
        if c in completed or c in ordered or c in stack:
            return
        for p in sorted(prereqs.get(c, set())):
            if p in published:
                visit(p, stack | {c})
        ordered.append(c)

    for c in course_ids:
        visit(c, frozenset())
    return ordered


MAX_FOLLOW_UPS = 3
FOLLOW_UP_LIMIT = 150


def clean_follow_ups(items, question: str = "") -> list[str]:
    """Tidy the model's suggested follow-up questions: text only, whitespace collapsed,
    no blanks, overlong items or repeats (including the question just asked), at most three."""
    seen = {" ".join(question.split()).casefold()} if question else set()
    out: list[str] = []
    for item in items if isinstance(items, list) else []:
        if not isinstance(item, str):
            continue
        text = " ".join(item.split()).strip("-•* ")
        key = text.casefold()
        if not text or len(text) > FOLLOW_UP_LIMIT or key in seen:
            continue
        seen.add(key)
        out.append(text)
        if len(out) == MAX_FOLLOW_UPS:
            break
    return out


def grounding_verdict(retrieved: int, relevant: int, grounded: bool) -> str:
    """Why a tutor answer is, or is not, backed by course materials.

    retrieved: excerpts found in the learner's courses; relevant: those at or above the
    similarity threshold (the only ones the model sees); grounded: the model cited one.
    """
    if retrieved == 0:
        return "no_materials"        # nothing indexed in the learner's courses
    if relevant == 0:
        return "below_threshold"     # excerpts exist, none close enough to the question
    return "grounded" if grounded else "not_supported"  # relevant excerpts did not support it


def build_evidence(rows: list[dict], threshold: float, cited_ids: list[str],
                   described: dict[str, dict], grounded: bool) -> dict:
    """The evidence trail shown under a tutor answer: every retrieved excerpt in retrieval
    order with its relevance, whether it passed the threshold and whether it was cited.

    rows: retrieval results ({"id", "similarity"}), best first. described: chunk id ->
    {"material_title", "page_number", "excerpt"}; rows without a description (material
    deleted) are left out.
    """
    cited = {str(c) for c in cited_ids}
    retrieved = []
    for row in rows:
        info = described.get(str(row["id"]))
        if not info:
            continue
        similarity = float(row["similarity"])
        retrieved.append({
            "rank": len(retrieved) + 1, "similarity": round(similarity, 2),
            "material_title": info["material_title"], "page_number": info.get("page_number"),
            "excerpt": info["excerpt"], "above_threshold": similarity >= threshold,
            "cited": str(row["id"]) in cited,
        })
    relevant = sum(r["above_threshold"] for r in retrieved)
    return {"verdict": grounding_verdict(len(retrieved), relevant, grounded),
            "threshold": threshold, "retrieved": retrieved}


def tutor_course_scope(requested_course_id: str | None, enrolled_course_ids: list[str]) -> list[str]:
    """Limit tutor retrieval to courses the learner is enrolled in."""
    enrolled = set(enrolled_course_ids)
    if requested_course_id:
        if requested_course_id not in enrolled:
            raise ValueError("You are not enrolled in this course")
        return [requested_course_id]
    return sorted(enrolled)


def with_lesson_progress(course: dict, completed_at_by_lesson: dict[str, str]) -> dict:
    """Return an ordered course tree annotated with the learner's completion state."""
    result = deepcopy(course)
    result["modules"] = sorted(result.get("modules") or [], key=lambda m: m.get("position", 0))
    for module in result["modules"]:
        module["lessons"] = sorted(module.get("lessons") or [], key=lambda lesson: lesson.get("position", 0))
        for lesson in module["lessons"]:
            lesson["completed_at"] = completed_at_by_lesson.get(lesson["id"])
    return result


def grade_objective(q: dict, answer) -> float:
    """Deterministic grading for mcq / multi questions."""
    pts = float(q["points"])
    if q["type"] == "mcq":
        return pts if answer == q["correct_answer"] else 0.0
    if q["type"] == "multi":
        ok = isinstance(answer, list) and set(answer) == set(q["correct_answer"])
        return pts if ok else 0.0
    return 0.0


def level_from_pct(pct: float) -> int:
    """Map 0-100 percent to a 0-5 competency level."""
    return max(0, min(5, int(pct / 100 * 5 + 0.5)))


def score_attempt(questions: list[dict], answers: dict, written_grades: dict[str, dict]) -> dict:
    """Score an attempt. Objective questions are graded here; written (short/code) answers
    take their points from written_grades ({question_id: {"points", "source", "comment"}}),
    clamped to the question's maximum. Returns the percentage, per-question grades,
    per-skill totals, and whether any written answer is still ungraded."""
    total = got = 0.0
    grades: dict[str, dict] = {}
    skills: dict[str, dict] = {}
    needs_review = False
    for q in questions:
        maximum = float(q["points"])
        if q["type"] in ("mcq", "multi"):
            earned = grade_objective(q, answers.get(q["id"]))
            grades[q["id"]] = {"points": earned, "max": maximum, "source": "auto", "comment": None}
        else:
            given = written_grades.get(q["id"])
            if given is None:
                needs_review = True
                earned = 0.0
                grades[q["id"]] = {"points": 0.0, "max": maximum, "source": "pending", "comment": None}
            else:
                earned = min(max(float(given["points"]), 0.0), maximum)
                grades[q["id"]] = {"points": earned, "max": maximum, "source": given.get("source", "ai"),
                                   "comment": given.get("comment")}
        total += maximum
        got += earned
        if q.get("skill_id"):
            entry = skills.setdefault(q["skill_id"], {"skill": (q.get("skills") or {}).get("name", ""),
                                                      "tot": 0.0, "got": 0.0})
            entry["tot"] += maximum
            entry["got"] += earned
    pct = round(100 * got / total, 2) if total else 0.0
    return {"percent": pct, "grades": grades, "skills": skills, "needs_review": needs_review}


def skill_levels(skills: dict[str, dict]) -> list[dict]:
    """Per-skill percentage and 0-5 level from score_attempt's skill totals."""
    out = []
    for skill_id, s in skills.items():
        pct = round(100 * s["got"] / s["tot"], 1) if s["tot"] else 0.0
        out.append({"skill_id": skill_id, "skill": s["skill"], "percent": pct, "level": level_from_pct(pct)})
    return sorted(out, key=lambda r: r["percent"])


def _words(text: str) -> list[str]:
    import re
    return re.findall(r"\w+|[^\w\s]", (text or "").lower())


def repeats_reference(text: str, references: list[str], run: int = 6) -> bool:
    """True if `text` repeats a reference answer: `run` consecutive tokens of one, or the
    whole of a shorter one. Used to keep model answers out of feedback learners see, even
    if a learner's answer talks the grader into quoting them."""
    said = _words(text)
    if not said:
        return False
    joined = " " + " ".join(said) + " "
    for reference in references:
        ref = _words(reference)
        if len(ref) < 3:
            continue  # too short to tell copying from coincidence ("True", "len(x)")
        n = min(run, len(ref))
        for i in range(len(ref) - n + 1):
            if " " + " ".join(ref[i:i + n]) + " " in joined:
                return True
    return False
