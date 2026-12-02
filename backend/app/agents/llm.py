"""Thin Gemini wrapper. All model calls go through here."""
from dataclasses import dataclass
from typing import TypeVar

from pydantic import BaseModel

from app.core.config import get_settings

T = TypeVar("T", bound=BaseModel)
_s = get_settings()
_client = None


def _get_client():
    global _client
    if not _s.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is required for AI features")
    if _client is None:
        from google import genai
        _client = genai.Client(api_key=_s.gemini_api_key)
    return _client


@dataclass
class Usage:
    model: str = ""
    tokens_in: int = 0
    tokens_out: int = 0


async def generate_structured(
    *, system: str, prompt: str, schema: type[T], usage: Usage, temperature: float = 0.3
) -> T:
    client = _get_client()
    from google.genai import types
    resp = await client.aio.models.generate_content(
        model=_s.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system,
            response_mime_type="application/json",
            response_schema=schema,
            temperature=temperature,
        ),
    )
    um = resp.usage_metadata
    usage.model = _s.gemini_model
    usage.tokens_in += (getattr(um, "prompt_token_count", 0) or 0) if um else 0
    usage.tokens_out += (getattr(um, "candidates_token_count", 0) or 0) if um else 0
    return schema.model_validate_json(resp.text)  # strict validation of model output


async def embed(texts: list[str]) -> list[list[float]]:
    client = _get_client()
    from google.genai import types
    resp = await client.aio.models.embed_content(
        model=_s.gemini_embed_model,
        contents=texts,
        config=types.EmbedContentConfig(output_dimensionality=768),  # matches the SQL array dimension
    )
    return [list(e.values) for e in resp.embeddings]
