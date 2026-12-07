import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.errors import AuthError
from app.main import app
from app.services import auth
from app.services.ratelimit import SlidingWindowLimiter


def test_meta_does_not_expose_server_paths():
    with TestClient(app) as client:
        body = client.get("/api/meta").json()
    assert "classifier_model_dir" not in body
    assert "model_dir" not in body


def test_api_responses_have_hardening_headers():
    with TestClient(app) as client:
        response = client.get("/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert "default-src 'none'" in response.headers["content-security-policy"]


def test_analysis_cache_control_is_no_store():
    with TestClient(app) as client:
        response = client.get("/api/meta")
    assert response.headers["cache-control"] == "no-store"


def test_sliding_window_limiter_blocks_after_limit():
    limiter = SlidingWindowLimiter(limit=2, window_seconds=60)
    assert limiter.hit("a")[0] is True
    assert limiter.hit("a")[0] is True
    allowed, retry_after = limiter.hit("a")
    assert allowed is False
    assert retry_after >= 1
    assert limiter.hit("b")[0] is True


def test_session_rejects_expired_payload(monkeypatch):
    monkeypatch.setattr(settings, "session_ttl_seconds", -1)
    token = auth.create_session({"login": "octocat", "id": 1}, "gho_test")
    with pytest.raises(AuthError):
        auth.read_session(token)
