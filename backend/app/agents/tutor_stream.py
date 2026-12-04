"""Pure helpers for streaming tutor answers.

While streaming, the model writes the learner-facing Markdown answer first, then a
line holding only META_MARKER, then a small JSON object with the structured fields
(grounded, cited_numbers, practice_exercise, follow_ups). The answer can be shown as it arrives;
the JSON is read and validated once the stream ends.
"""
import json
import re

from pydantic import BaseModel, ValidationError, field_validator

META_MARKER = "<<<META>>>"


class TutorStreamMeta(BaseModel):
    grounded: bool = False
    cited_numbers: list[int] = []
    practice_exercise: str = ""
    follow_ups: list = []

    @field_validator("follow_ups", mode="before")
    @classmethod
    def _any_list(cls, value):
        # A malformed suggestion list must not cost the citations: keep it loose here
        # and let clean_follow_ups() tidy it.
        return value if isinstance(value, list) else []


class AnswerSplitter:
    """Feed model text chunks in; get back the part that is safe to show the learner.

    Text that could be the start of META_MARKER is held back until the next chunk
    shows whether it is, so the marker never leaks into the answer even when it is
    split across chunks. Everything after the marker is kept as metadata.
    """

    def __init__(self, marker: str = META_MARKER):
        self.marker = marker
        self._pending = ""         # answer text not yet released
        self._meta: list[str] = []
        self._answer: list[str] = []
        self.in_meta = False

    def feed(self, chunk: str) -> str:
        if self.in_meta:
            self._meta.append(chunk)
            return ""
        text = self._pending + chunk
        at = text.find(self.marker)
        if at >= 0:
            self.in_meta = True
            self._meta.append(text[at + len(self.marker):])
            self._pending = ""
            return self._release(text[:at])
        keep = self._partial_marker_suffix(text)
        self._pending = text[len(text) - keep:] if keep else ""
        return self._release(text[:len(text) - keep])

    def finish(self) -> str:
        """Release any held-back text once the stream has ended."""
        rest, self._pending = self._pending, ""
        return self._release(rest) if not self.in_meta else ""

    @property
    def answer(self) -> str:
        return "".join(self._answer).strip()

    @property
    def meta_text(self) -> str:
        return "".join(self._meta)

    def _release(self, text: str) -> str:
        if text:
            self._answer.append(text)
        return text

    def _partial_marker_suffix(self, text: str) -> int:
        """Length of the longest end of `text` that is a proper prefix of the marker."""
        for size in range(min(len(self.marker) - 1, len(text)), 0, -1):
            if self.marker.startswith(text[-size:]):
                return size
        return 0


def parse_meta(text: str) -> TutorStreamMeta:
    """Read the metadata JSON, tolerating code fences and stray text. If it cannot be
    read, return the safe default: not grounded, no citations, no exercise."""
    body = re.sub(r"```(?:json)?", "", text or "").strip()
    start, end = body.find("{"), body.rfind("}")
    if start < 0 or end < start:
        return TutorStreamMeta()
    try:
        return TutorStreamMeta.model_validate(json.loads(body[start:end + 1]))
    except (ValueError, ValidationError):
        return TutorStreamMeta()
