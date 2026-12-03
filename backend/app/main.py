"""Jobyn.ai V2 FastAPI application."""

from __future__ import annotations

import asyncio
import logging
import re
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from . import __version__
from .config import settings
from .errors import AuthError, JobynError, RepositoryError, ValidationError
from .schemas import AnalysisResult, ErrorResponse, HealthResponse
from .services import auth
from .services.classifier import classifier
from .services.github import fetch_repositories
from .services.llm import llm_client
from .services.pipeline import analyse, sample_analysis
from .services.resume import extract_text_from_bytes

logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("jobyn.api")


def _memory_mb() -> float | None:
    try:
        import psutil

        return round(psutil.Process().memory_info().rss / 1_048_576, 1)
    except Exception:
        pass
    try:
        import resource

        usage = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return round(usage / 1024, 1)
    except Exception:
        return None


@asynccontextmanager
async def lifespan(app: FastAPI):
    classifier.load()
    app.state.semaphore = asyncio.Semaphore(settings.max_concurrent_analyses)
    yield
    await llm_client.close()


app = FastAPI(
    title="Jobyn.ai V2",
    description="Evidence-based technical skill intelligence.",
    version=__version__,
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


@app.exception_handler(JobynError)
async def jobyn_error_handler(_: Request, exc: JobynError):
    headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.message, "code": exc.code},
        headers=headers,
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


@app.get("/api/auth/github/start", include_in_schema=False)
@app.get("/auth/github/start")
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
    except JobynError as exc:
        return auth.clear_oauth_cookie(auth.redirect_with(return_to, error=exc.message))
    return auth.clear_oauth_cookie(auth.redirect_with(return_to, token=token))


@app.get("/api/auth/me")
async def auth_me(request: Request) -> dict:
    session = auth.read_session(_bearer_token(request))
    return auth.public_user(session)


@app.get("/api/auth/repos")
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
        llm_model=settings.openrouter_model if llm_client.enabled else None,
        retrieval="tfidf-cosine",
        memory_mb=_memory_mb(),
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


@app.post("/api/analyze", response_model=AnalysisResult, responses={400: {"model": ErrorResponse}})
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
    async with semaphore:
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


@app.get("/")
async def root() -> dict:
    return {
        "name": "Jobyn.ai V2",
        "version": __version__,
        "docs": "/docs",
        "health": "/health",
        "sample": "/api/sample",
    }
