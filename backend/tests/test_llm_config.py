import pytest

from app.agents import llm


def test_model_client_is_created_only_when_a_model_call_is_requested(monkeypatch):
    monkeypatch.setattr(llm, "_s", type("Settings", (), {"gemini_api_key": None})())
    monkeypatch.setattr(llm, "_client", None)

    with pytest.raises(RuntimeError, match="GEMINI_API_KEY"):
        llm._get_client()
