from src.llm.router import generate


def test_generate_returns_text(monkeypatch):
    monkeypatch.setattr("src.llm.router.call_groq", lambda prompt: "ok")
    assert generate("hello") == "ok"
