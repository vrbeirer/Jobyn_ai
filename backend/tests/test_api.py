import app.main as main
from app.main import app
from app.services.pipeline import _load_demo_repo
from fastapi.testclient import TestClient

SAMPLE = "Implemented multi-provider LLM failover with Groq and Gemini retries.\nBuilt a RAG pipeline with embeddings."


def test_health_and_meta():
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        body = health.json()
        assert body["status"] == "ok"
        assert body["training_status"] in {"pending", "ready"}
        meta = client.get("/api/meta")
        assert meta.status_code == 200
        assert meta.json()["sample_available"] is True


def test_sample_endpoint_is_labelled():
    with TestClient(app) as client:
        response = client.get("/api/sample")
        assert response.status_code == 200
        body = response.json()
        assert body["is_sample"] is True
        assert body["claims"]
        assert any("Sample analysis" in warning for warning in body["warnings"])


def test_analyze_requires_repos():
    with TestClient(app) as client:
        response = client.post(
            "/api/analyze",
            files={"resume": ("resume.txt", SAMPLE.encode(), "text/plain")},
            data={"repos": ""},
        )
        assert response.status_code == 422
        assert response.json()["code"] == "validation_error"


def test_analyze_rejects_too_many_repos():
    urls = "\n".join(f"https://github.com/owner/repo{i}" for i in range(6))
    with TestClient(app) as client:
        response = client.post(
            "/api/analyze",
            files={"resume": ("resume.txt", SAMPLE.encode(), "text/plain")},
            data={"repos": urls},
        )
        assert response.status_code == 422


def test_analyze_rejects_bad_file_type():
    with TestClient(app) as client:
        response = client.post(
            "/api/analyze",
            files={"resume": ("resume.exe", b"binary", "application/octet-stream")},
            data={"repos": "https://github.com/jobyn/demo-evidence-repo"},
        )
        assert response.status_code == 422
        assert response.json()["code"] == "resume_parse_error"


def test_analyze_with_mocked_github(monkeypatch):
    async def fake_fetch(urls):
        return [_load_demo_repo()], []

    monkeypatch.setattr(main, "fetch_repositories", fake_fetch)
    with TestClient(app) as client:
        response = client.post(
            "/api/analyze",
            files={"resume": ("resume.txt", SAMPLE.encode(), "text/plain")},
            data={"repos": "https://github.com/jobyn/demo-evidence-repo"},
        )
        assert response.status_code == 200
        body = response.json()
        assert body["is_sample"] is False
        assert body["claims"]
        assert body["repositories"][0]["files_inspected"] > 0
