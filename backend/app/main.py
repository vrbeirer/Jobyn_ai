"""Jobyn.ai V2 FastAPI application."""

from __future__ import annotations

import asyncio
import logging
import re
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from . import __version__
from .config import settings
from .errors import (
    AuthError,
    JobynError,
    RepositoryError,
    ServiceBusyError,
    ValidationError,
)
from .schemas import AnalysisResult, ErrorResponse, HealthResponse
from .services import auth
from .services.classifier import classifier
from .services.github import fetch_repositories
from .services.llm import llm_client
from .services.pipeline import analyse, sample_analysis
from .services.ratelimit import enforce_analysis_limit, enforce_auth_limit
from .services.resume import extract_text_from_bytes

logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("jobyn.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    classifier.load()
    app.state.semaphore = asyncio.Semaphore(settings.max_concurrent_analyses)
    if not settings.frontend_origins:
        logger.warning(
            "FRONTEND_ORIGINS is empty; cross-origin browser requests will be rejected."
        )
    yield
    await llm_client.close()


app = FastAPI(
    title="Jobyn.ai V2",
    description="Evidence-based technical skill intelligence.",
    version=__version__,
    docs_url="/docs" if settings.api_docs_enabled else None,
    redoc_url="/redoc" if settings.api_docs_enabled else None,
    openapi_url="/openapi.json" if settings.api_docs_enabled else None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def limit_request_size(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > settings.max_request_bytes:
        return JSONResponse(
            status_code=413,
            content={"detail": "Request is larger than the allowed limit.", "code": "request_too_large"},
        )
    return await call_next(request)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault(
        "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
    )

    docs_path = settings.api_docs_enabled and path.startswith(
        ("/docs", "/redoc", "/openapi.json")
    )
    if not docs_path:
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        )

    if path.startswith(("/api/", "/auth/")):
        response.headers.setdefault("Cache-Control", "no-store")

    scheme = request.headers.get("x-forwarded-proto", request.url.scheme)
    if scheme == "https":
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    return response


@app.exception_handler(JobynError)
async def jobyn_error_handler(_: Request, exc: JobynError):
    headers: dict[str, str] = {}
    if exc.status_code == 401:
        headers["WWW-Authenticate"] = "Bearer"
    retry_after = getattr(exc, "retry_after", None)
    if retry_after:
        headers["Retry-After"] = str(retry_after)
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "code": exc.code},
        headers=headers or None,
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": "Invalid request payload.", "code": "validation_error", "errors": exc.errors()[:5]},
    )


def _bearer_token(request: Request) -> str:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthError("Connect GitHub to continue.")
    return token.strip()


@app.get(
    "/api/auth/github/start",
    include_in_schema=False,
    dependencies=[Depends(enforce_auth_limit)],
)
@app.get("/auth/github/start", dependencies=[Depends(enforce_auth_limit)])
async def github_start(return_to: str = ""):
    target = auth.normalise_return_to(return_to)
    state = auth.create_state(target)
    response = RedirectResponse(auth.authorize_url(target, state), status_code=302)
    response.set_cookie(
        auth.OAUTH_STATE_COOKIE,
        state,
        max_age=auth.STATE_TTL_SECONDS,
        httponly=True,
        secure=settings.github_oauth_redirect_uri.startswith("https://"),
        samesite="lax",
        path="/",
    )
    return response


@app.get("/api/auth/github/callback", include_in_schema=False)
@app.get("/auth/github/callback")
async def github_callback(
    request: Request,
    state: str = "",
    code: str = "",
    error: str = "",
    error_description: str = "",
):
    if not auth.state_matches(request.cookies.get(auth.OAUTH_STATE_COOKIE), state):
        return auth.redirect_with(
            auth.default_return_to(),
            error="The GitHub sign-in request was not valid. Start again from the app.",
        )
    try:
        return_to = auth.read_state(state)
    except AuthError as exc:
        return auth.clear_oauth_cookie(
            auth.redirect_with(auth.default_return_to(), error=exc.message)
        )
    if error:
        return auth.clear_oauth_cookie(
            auth.redirect_with(return_to, error=error_description or error)
        )
    if not code:
        return auth.clear_oauth_cookie(
            auth.redirect_with(return_to, error="GitHub did not return an authorization code.")
        )
    try:
        token, _user = await auth.complete_login(code)
        expires_at = auth.session_expires_at(token)
    except JobynError as exc:
        return auth.clear_oauth_cookie(auth.redirect_with(return_to, error=exc.message))
    return auth.clear_oauth_cookie(
        auth.redirect_with(return_to, token=token, expires_at=expires_at)
    )


@app.get("/api/auth/me")
async def auth_me(request: Request) -> dict:
    session = auth.read_session(_bearer_token(request))
    return auth.public_user(session)


@app.get("/api/auth/repos", dependencies=[Depends(enforce_auth_limit)])
async def auth_repos(request: Request) -> dict:
    session = auth.read_session(_bearer_token(request))
    repositories = await auth.list_repositories(str(session["access_token"]))
    return {"repositories": repositories}


@app.post("/api/auth/logout")
async def auth_logout() -> dict:
    # Sessions are stateless; the browser deletes the token.
    return {"status": "ok"}


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=__version__,
        classifier_available=classifier.available,
        llm_configured=llm_client.enabled,
        retrieval="tfidf-cosine",
        training_status=classifier.status,
    )


@app.get("/api/meta")
async def meta() -> dict:
    summary = settings.public_summary()
    summary.update(
        {
            "version": __version__,
            "sample_available": True,
            "classifier_training": classifier.status,
            "labels": ["supported", "partial", "insufficient", "contradicted"],
        }
    )
    return summary


@app.get("/api/sample", response_model=AnalysisResult)
async def sample() -> AnalysisResult:
    return await sample_analysis()


@app.post(
    "/api/analyze",
    response_model=AnalysisResult,
    responses={400: {"model": ErrorResponse}},
    dependencies=[Depends(enforce_analysis_limit)],
)
async def analyze(
    request: Request,
    resume: UploadFile = File(...),
    repos: str = Form(""),
) -> AnalysisResult:
    data = await resume.read()
    if len(data) > settings.max_resume_bytes:
        raise ValidationError(f"Resume exceeds the {settings.max_resume_bytes // 1_000_000} MB limit.")

    urls = [part for part in re.split(r"[\s,]+", repos or "") if part]
    if not urls:
        raise ValidationError("Provide at least one public GitHub repository URL.")
    if len(set(urls)) > settings.max_repos:
        raise ValidationError(f"Provide at most {settings.max_repos} repositories.")

    if settings.require_github_auth:
        session = auth.read_session(_bearer_token(request))
        await auth.verify_repo_ownership(urls, str(session["access_token"]))

    resume_text = extract_text_from_bytes(data, resume.filename or "resume")

    semaphore: asyncio.Semaphore = request.app.state.semaphore
    try:
        await asyncio.wait_for(
            semaphore.acquire(), timeout=settings.analysis_queue_timeout
        )
    except asyncio.TimeoutError as exc:
        raise ServiceBusyError("Server busy, please try again in a moment.") from exc

    try:
        bundles, warnings = await fetch_repositories(urls)
        if not bundles:
            raise RepositoryError(
                "None of the supplied repositories could be inspected. "
                + (warnings[0] if warnings else "Check that each URL is public.")
            )
        logger.info(
            "Analysing %s with %d repositories (%d files).",
            resume.filename,
            len(bundles),
            sum(len(b.files) for b in bundles),
        )
        return await analyse(resume_text, resume.filename or "resume", bundles, warnings)
    finally:
        semaphore.release()


@app.get("/")
async def root() -> dict:
    return {
        "name": "Jobyn.ai V2",
        "version": __version__,
        "docs": "/docs" if settings.api_docs_enabled else None,
        "health": "/health",
        "sample": "/api/sample",
    }
