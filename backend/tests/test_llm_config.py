import pytest

from app.agents import llm


def test_model_client_is_created_only_when_a_model_call_is_requested(monkeypatch):
    monkeypatch.setattr(llm, "_s", type("Settings", (), {"gemini_api_key": None})())
    monkeypatch.setattr(llm, "_client", None)

    with pytest.raises(RuntimeError, match="GEMINI_API_KEY"):
        llm._get_client()


class _FakeModels:
    def __init__(self):
        self.configs = []

    async def generate_content(self, *, model, contents, config):
        self.configs.append(config)
        return type("Resp", (), {"usage_metadata": None, "text": '{"ok": true}'})()

    async def generate_content_stream(self, *, model, contents, config):
        self.configs.append(config)

        async def chunks():
            yield type("Chunk", (), {"usage_metadata": None, "text": "hi"})()
        return chunks()


def test_every_model_call_caps_its_output_length(monkeypatch):
    import asyncio
    from pydantic import BaseModel

    class Out(BaseModel):
        ok: bool

    models = _FakeModels()
    client = type("Client", (), {"aio": type("Aio", (), {"models": models})()})()
    monkeypatch.setattr(llm, "_get_client", lambda: client)
    monkeypatch.setattr(llm, "_s", type("Settings", (), {"gemini_model": "m", "ai_max_output_tokens": 1234})())

    async def run():
        await llm.generate_structured(system="s", prompt="p", schema=Out, usage=llm.Usage())
        async for _ in llm.stream_text(system="s", prompt="p", usage=llm.Usage()):
            pass
    asyncio.run(run())
    assert [c.max_output_tokens for c in models.configs] == [1234, 1234]
