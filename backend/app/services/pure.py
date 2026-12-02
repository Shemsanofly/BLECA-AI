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
