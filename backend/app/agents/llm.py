"""Thin Gemini wrapper. All model calls go through here."""
from dataclasses import dataclass
from typing import AsyncIterator, TypeVar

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
            max_output_tokens=_s.ai_max_output_tokens,
        ),
    )
    um = resp.usage_metadata
    usage.model = _s.gemini_model
    usage.tokens_in += (getattr(um, "prompt_token_count", 0) or 0) if um else 0
    usage.tokens_out += (getattr(um, "candidates_token_count", 0) or 0) if um else 0
    return schema.model_validate_json(resp.text)  # strict validation of model output


async def stream_text(
    *, system: str, prompt: str, usage: Usage, temperature: float = 0.4
) -> AsyncIterator[str]:
    """Stream plain-text output as it is generated. Token usage is added to `usage`
    from the final chunk, which carries the totals."""
    client = _get_client()
    from google.genai import types
    usage.model = _s.gemini_model
    stream = await client.aio.models.generate_content_stream(
        model=_s.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(system_instruction=system, temperature=temperature,
                                           max_output_tokens=_s.ai_max_output_tokens),
    )
    last_usage = None
    async for chunk in stream:
        if chunk.usage_metadata:
            last_usage = chunk.usage_metadata
        text = chunk.text
        if text:
            yield text
    if last_usage:
        usage.tokens_in += getattr(last_usage, "prompt_token_count", 0) or 0
        usage.tokens_out += getattr(last_usage, "candidates_token_count", 0) or 0


async def embed(texts: list[str]) -> list[list[float]]:
    client = _get_client()
    from google.genai import types
    resp = await client.aio.models.embed_content(
        model=_s.gemini_embed_model,
        contents=texts,
        config=types.EmbedContentConfig(output_dimensionality=768),  # matches the SQL array dimension
    )
    return [list(e.values) for e in resp.embeddings]
