from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services import auth


def _session_token(login: str = "octocat") -> str:
    return auth.create_session(
        {
            "login": login,
            "id": 1,
            "name": "The Octocat",
            "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4",
            "html_url": f"https://github.com/{login}",
        },
        "gho_test_token",
    )


def test_session_round_trip():
    token = _session_token()
    session = auth.read_session(token)
    assert session["login"] == "octocat"
    assert session["access_token"] == "gho_test_token"


def test_start_redirects_to_github():
    with TestClient(app) as client:
        response = client.get(
            "/auth/github/start",
            params={"return_to": "http://localhost:5173/"},
            follow_redirects=False,
        )
    assert response.status_code == 302
    location = response.headers["location"]
    assert location.startswith("https://github.com/login/oauth/authorize?")
    assert "client_id=test-client" in location
    assert "redirect_uri=http%3A%2F%2Flocalhost%3A8000%2Fauth%2Fgithub%2Fcallback" in location
    assert response.cookies.get(auth.OAUTH_STATE_COOKIE)


def test_callback_rejects_a_missing_state_cookie():
    with TestClient(app) as client:
        response = client.get(
            "/auth/github/callback",
            params={"state": "forged", "code": "code"},
            follow_redirects=False,
        )
    assert response.status_code == 302
    assert "jobyn_auth_error" in response.headers["location"]


def test_return_to_rejects_unknown_origin():
    assert auth.normalise_return_to("https://evil.example/steal") == "http://localhost:5173/"
    assert auth.normalise_return_to("http://localhost:5173/intake?x=1") == (
        "http://localhost:5173/intake?x=1"
    )


def test_me_requires_a_token():
    with TestClient(app) as client:
        response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json()["code"] == "auth_required"


def test_me_returns_public_profile():
    token = _session_token()
    with TestClient(app) as client:
        response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    body = response.json()
    assert body["login"] == "octocat"
    assert "access_token" not in body


def test_analyze_requires_auth_when_enabled(monkeypatch):
    monkeypatch.setattr(settings, "require_github_auth", True)
    with TestClient(app) as client:
        response = client.post(
            "/api/analyze",
            files={"resume": ("resume.txt", b"Built a RAG pipeline.", "text/plain")},
            data={"repos": "https://github.com/octocat/hello-world"},
        )
    assert response.status_code == 401
    assert response.json()["code"] == "auth_required"
