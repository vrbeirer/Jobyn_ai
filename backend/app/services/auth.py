"""GitHub OAuth, signed sessions and repository ownership checks.

The browser receives an encrypted, stateless session token in the URL fragment
after the OAuth callback. The fragment never reaches a server log, and the token
is stored in local storage and sent back as a Bearer token. The GitHub access
token stays inside the encrypted session payload.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import secrets
import time
from dataclasses import dataclass
from typing import Any, Iterable
from urllib.parse import quote, urlencode, urlparse, urlunparse

import httpx
from cryptography.fernet import Fernet, InvalidToken

from ..config import settings
from ..errors import AuthError, GitHubAuthError, OwnershipError
from .github import parse_github_target

GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_USER_URL = "https://api.github.com/user"
STATE_TTL_SECONDS = 10 * 60
OAUTH_STATE_COOKIE = "jobyn_oauth_state"
USER_AGENT = "jobyn-evidence-engine/2.0"


@dataclass
class GitHubIdentity:
    login: str
    id: int
    name: str | None = None
    avatar_url: str | None = None
    html_url: str | None = None


def _fernet() -> Fernet:
    secret = settings.session_secret
    if not secret:
        raise AuthError("GitHub sign-in is not configured. Ask the operator to set SESSION_SECRET.")
    key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode("utf-8")).digest())
    return Fernet(key)


def _state_signature(raw: str) -> str:
    secret = settings.session_secret or settings.github_client_secret
    if not secret:
        raise AuthError("GitHub sign-in is not configured.")
    return hmac.new(secret.encode("utf-8"), raw.encode("ascii"), hashlib.sha256).hexdigest()


def default_return_to() -> str:
    for origin in settings.frontend_origins:
        if origin and origin != "*" and origin.startswith(("http://", "https://")):
            return origin.rstrip("/") + "/"
    return "https://jobyn-v2.vercel.app/"


def normalise_return_to(value: str | None) -> str:
    """Only allow redirects back to a configured frontend origin."""
    fallback = default_return_to()
    if not value:
        return fallback
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        return fallback
    origin = f"{parsed.scheme}://{parsed.netloc}"
    allowed = {
        item.rstrip("/")
        for item in settings.frontend_origins
        if item and item != "*" and item.startswith(("http://", "https://"))
    }
    if origin not in allowed:
        return fallback
    path = parsed.path or "/"
    return urlunparse((parsed.scheme, parsed.netloc, path, "", parsed.query, ""))


def create_state(return_to: str) -> str:
    payload = {
        "r": return_to,
        "t": int(time.time()),
        "n": secrets.token_urlsafe(16),
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    encoded = raw.decode("ascii").rstrip("=")
    return f"{encoded}.{_state_signature(encoded)}"


def read_state(state: str | None) -> str:
    if not state or "." not in state:
        raise AuthError("The GitHub sign-in request has expired. Try again.")
    encoded, signature = state.rsplit(".", 1)
    expected = _state_signature(encoded)
    if not hmac.compare_digest(signature, expected):
        raise AuthError("The GitHub sign-in request was not valid. Try again.")
    try:
        padded = encoded + "=" * (-len(encoded) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")))
    except (ValueError, TypeError) as exc:
        raise AuthError("The GitHub sign-in request was not valid. Try again.") from exc
    if int(payload.get("t", 0)) + STATE_TTL_SECONDS < time.time():
        raise AuthError("The GitHub sign-in request has expired. Try again.")
    return normalise_return_to(str(payload.get("r") or ""))


def authorize_url(return_to: str, state: str | None = None) -> str:
    if not settings.github_client_id or not settings.github_client_secret:
        raise GitHubAuthError("GitHub sign-in is not configured on the server.")
    params = {
        "client_id": settings.github_client_id,
        "redirect_uri": settings.github_oauth_redirect_uri,
        "scope": settings.github_oauth_scopes,
        "state": state or create_state(return_to),
        "allow_signup": "true",
    }
    return f"{GITHUB_AUTHORIZE_URL}?{urlencode(params)}"


def state_matches(cookie_state: str | None, state: str | None) -> bool:
    if not cookie_state or not state:
        return False
    return hmac.compare_digest(cookie_state, state)


def clear_oauth_cookie(response):
    secure = settings.github_oauth_redirect_uri.startswith("https://")
    response.delete_cookie(
        OAUTH_STATE_COOKIE,
        path="/",
        secure=secure,
        httponly=True,
        samesite="lax",
    )
    return response


def redirect_with(
    return_to: str,
    *,
    token: str | None = None,
    expires_at: int | None = None,
    error: str | None = None,
):
    from fastapi.responses import RedirectResponse

    fragment: dict[str, str] = {}
    if token:
        fragment["jobyn_auth"] = token
    if token and expires_at:
        fragment["jobyn_auth_exp"] = str(expires_at)
    if error:
        fragment["jobyn_auth_error"] = error[:500]
    target = return_to.rstrip("#")
    return RedirectResponse(f"{target}#{urlencode(fragment, quote_via=quote)}", status_code=302)


def create_session(user: dict[str, Any], access_token: str) -> str:
    payload = {
        "login": str(user.get("login") or ""),
        "id": int(user.get("id") or 0),
        "name": user.get("name"),
        "avatar_url": user.get("avatar_url"),
        "html_url": user.get("html_url"),
        "access_token": access_token,
        "exp": int(time.time()) + settings.session_ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    return _fernet().encrypt(raw).decode("ascii")


def read_session(token: str | None) -> dict[str, Any]:
    if not token:
        raise AuthError("Connect GitHub to continue.")
    try:
        raw = _fernet().decrypt(token.encode("ascii"), ttl=settings.session_ttl_seconds)
        payload = json.loads(raw)
    except (InvalidToken, ValueError, TypeError) as exc:
        raise AuthError("Your GitHub connection expired. Reconnect GitHub and try again.") from exc
    if not payload.get("login") or not payload.get("access_token"):
        raise AuthError("Your GitHub connection is incomplete. Reconnect GitHub.")
    if int(payload.get("exp") or 0) <= time.time():
        raise AuthError("Your GitHub connection expired. Reconnect GitHub and try again.")
    return payload


def session_expires_at(token: str) -> int:
    return int(read_session(token).get("exp") or 0)


def public_user(session: dict[str, Any]) -> dict[str, Any]:
    return {
        "login": session.get("login"),
        "id": session.get("id"),
        "name": session.get("name"),
        "avatar_url": session.get("avatar_url"),
        "html_url": session.get("html_url"),
    }


def _auth_headers(access_token: str) -> dict[str, str]:
    return {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {access_token}",
        "User-Agent": USER_AGENT,
        "X-GitHub-Api-Version": "2022-11-28",
    }


async def complete_login(code: str) -> tuple[str, dict[str, Any]]:
    """Exchange an OAuth code, load the GitHub profile and create a session."""
    if not settings.github_client_id or not settings.github_client_secret:
        raise GitHubAuthError("GitHub sign-in is not configured on the server.")
    timeout = httpx.Timeout(20.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        token_response = await client.post(
            GITHUB_TOKEN_URL,
            headers={"Accept": "application/json", "User-Agent": USER_AGENT},
            data={
                "client_id": settings.github_client_id,
                "client_secret": settings.github_client_secret,
                "code": code,
                "redirect_uri": settings.github_oauth_redirect_uri,
            },
        )
        try:
            token_payload = token_response.json()
        except ValueError as exc:
            raise GitHubAuthError("GitHub returned an unreadable sign-in response.") from exc
        if token_payload.get("error"):
            detail = token_payload.get("error_description") or token_payload["error"]
            raise GitHubAuthError(f"GitHub sign-in failed: {detail}")
        access_token = str(token_payload.get("access_token") or "")
        if not access_token:
            raise GitHubAuthError("GitHub did not return an access token.")

        user_response = await client.get(GITHUB_USER_URL, headers=_auth_headers(access_token))
        if user_response.status_code == 401:
            raise GitHubAuthError("GitHub rejected the sign-in token. Try again.")
        if user_response.status_code >= 400:
            raise GitHubAuthError(f"GitHub returned status {user_response.status_code}.")
        try:
            user = user_response.json()
        except ValueError as exc:
            raise GitHubAuthError("GitHub returned an unreadable profile.") from exc

    if not user.get("login"):
        raise GitHubAuthError("GitHub did not return an account name.")
    return create_session(user, access_token), user


def _can_push(permissions: dict[str, Any] | None) -> bool:
    if not permissions:
        return False
    return bool(permissions.get("admin") or permissions.get("maintain") or permissions.get("push"))


async def _repo_permission(client: httpx.AsyncClient, owner: str, repo: str, access_token: str) -> bool:
    response = await client.get(
        f"{settings.github_api}/repos/{owner}/{repo}", headers=_auth_headers(access_token)
    )
    if response.status_code == 404:
        return False
    if response.status_code == 401:
        raise AuthError("Your GitHub connection expired. Reconnect GitHub and try again.")
    if response.status_code in (403, 429):
        raise GitHubAuthError("GitHub rate limit reached while checking repository access. Try again shortly.")
    if response.status_code >= 400:
        raise GitHubAuthError(f"GitHub returned status {response.status_code} while checking repository access.")
    try:
        payload = response.json()
    except ValueError as exc:
        raise GitHubAuthError("GitHub returned an unreadable repository response.") from exc
    return _can_push(payload.get("permissions"))


async def verify_repo_ownership(urls: Iterable[str], access_token: str) -> list[tuple[str, str]]:
    """Raise OwnershipError unless the signed-in user can push to every repository."""
    targets = [parse_github_target(url)[:2] for url in urls]
    timeout = httpx.Timeout(20.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        results = await asyncio.gather(
            *(_repo_permission(client, owner, repo, access_token) for owner, repo in targets),
            return_exceptions=True,
        )
    denied: list[str] = []
    for (owner, repo), result in zip(targets, results):
        if result is True:
            continue
        if isinstance(result, Exception):
            if isinstance(result, (AuthError, GitHubAuthError)):
                raise result
            raise GitHubAuthError("Could not verify repository access with GitHub.") from result
        denied.append(f"{owner}/{repo}")
    if denied:
        names = ", ".join(denied)
        raise OwnershipError(
            f"GitHub did not confirm push access to {names}. "
            "Connect the GitHub account that owns or collaborates on these repositories."
        )
    return targets


async def list_repositories(access_token: str) -> list[dict[str, Any]]:
    timeout = httpx.Timeout(20.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        response = await client.get(
            f"{settings.github_api}/user/repos",
            headers=_auth_headers(access_token),
            params={
                "per_page": 100,
                "sort": "updated",
                "affiliation": "owner,collaborator,organization_member",
            },
        )
    if response.status_code == 401:
        raise AuthError("Your GitHub connection expired. Reconnect GitHub and try again.")
    if response.status_code in (403, 429):
        raise GitHubAuthError("GitHub rate limit reached. Try again shortly.")
    if response.status_code >= 400:
        raise GitHubAuthError(f"GitHub returned status {response.status_code}.")
    try:
        payload = response.json()
    except ValueError as exc:
        raise GitHubAuthError("GitHub returned an unreadable repository list.") from exc
    repositories = []
    for item in payload if isinstance(payload, list) else []:
        if not _can_push(item.get("permissions")):
            continue
        repositories.append(
            {
                "full_name": item.get("full_name"),
                "html_url": item.get("html_url"),
                "private": bool(item.get("private")),
                "default_branch": item.get("default_branch"),
                "updated_at": item.get("updated_at"),
            }
        )
    return repositories
