"""Central runtime configuration.

Every value can be overridden with an environment variable so the same image
runs locally, in tests and on Render without code changes.
"""

from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
APP_DIR = Path(__file__).resolve().parent

try:
    from dotenv import load_dotenv

    load_dotenv(BASE_DIR.parent / ".env")
    load_dotenv(BASE_DIR / ".env")
except ImportError:
    pass


def _resolve_dir(value: str, default: Path) -> Path:
    if not value:
        return default
    path = Path(value)
    if not path.is_absolute():
        path = (BASE_DIR.parent / path).resolve()
    return path


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


def _bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    """Small, explicit settings object (no extra dependency required)."""

    def __init__(self) -> None:
        self.openrouter_api_key: str = os.getenv("OPENROUTER_API_KEY", "").strip()
        self.openrouter_base_url: str = os.getenv(
            "OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"
        ).rstrip("/")
        self.openrouter_model: str = os.getenv(
            "OPENROUTER_MODEL", "google/gemma-4-31b-it:free"
        ).strip()
        self.openrouter_timeout: float = _float("OPENROUTER_TIMEOUT", 25.0)
        self.openrouter_max_tokens: int = _int("OPENROUTER_MAX_TOKENS", 900)
        self.openrouter_max_retries: int = _int("OPENROUTER_MAX_RETRIES", 2)
        self.app_url: str = os.getenv("APP_URL", "https://jobyn.ai")

        # Empty by default: no wildcard. Production must set the exact origin(s).
        origins = os.getenv("FRONTEND_ORIGINS", "")
        self.frontend_origins: list[str] = [o.strip().rstrip("/") for o in origins.split(",") if o.strip()]

        self.github_token: str = os.getenv("GITHUB_TOKEN", "").strip()
        self.github_api: str = os.getenv("GITHUB_API", "https://api.github.com").rstrip("/")
        self.github_client_id: str = os.getenv("GITHUB_CLIENT_ID", "").strip()
        self.github_client_secret: str = os.getenv("GITHUB_CLIENT_SECRET", "").strip()
        self.github_oauth_redirect_uri: str = os.getenv(
            "GITHUB_OAUTH_REDIRECT_URI",
            "https://jobyn-ai.onrender.com/auth/github/callback",
        ).strip()
        self.github_oauth_scopes: str = os.getenv("GITHUB_OAUTH_SCOPES", "read:user").strip()
        self.session_secret: str = (
            os.getenv("SESSION_SECRET", "").strip() or self.github_client_secret
        )
        self.session_ttl_seconds: int = _int("SESSION_TTL_SECONDS", 12 * 60 * 60)
        self.require_github_auth: bool = _bool("REQUIRE_GITHUB_AUTH", True)
        self.api_docs_enabled: bool = _bool(
            "ENABLE_API_DOCS", not bool(os.getenv("RENDER"))
        )
        self.max_repos: int = _int("MAX_REPOS", 5)
        self.max_repo_files: int = _int("MAX_REPO_FILES", 90)
        self.max_file_bytes: int = _int("MAX_FILE_BYTES", 180_000)
        self.max_repo_total_bytes: int = _int("MAX_REPO_TOTAL_BYTES", 4_500_000)
        self.max_resume_bytes: int = _int("MAX_RESUME_BYTES", 4_000_000)
        self.max_request_bytes: int = _int("MAX_REQUEST_BYTES", 8_000_000)
        self.max_claims: int = _int("MAX_CLAIMS", 8)
        self.max_skills: int = _int("MAX_SKILLS", 36)
        self.max_evidence_chunks: int = _int("MAX_EVIDENCE_CHUNKS", 240)
        self.max_concurrent_analyses: int = _int("MAX_CONCURRENT_ANALYSES", 2)
        self.analysis_queue_timeout: float = _float("ANALYSIS_QUEUE_TIMEOUT", 45.0)
        self.fetch_concurrency: int = _int("FETCH_CONCURRENCY", 6)

        self.rate_limit_enabled: bool = _bool("RATE_LIMIT_ENABLED", True)
        self.rate_limit_window_seconds: int = _int("RATE_LIMIT_WINDOW_SECONDS", 60)
        self.rate_limit_analyses: int = _int("RATE_LIMIT_ANALYSES", 4)
        self.rate_limit_auth: int = _int("RATE_LIMIT_AUTH", 20)

        self.model_dir: Path = _resolve_dir(
            os.getenv("MODEL_DIR", ""), BASE_DIR / "models" / "claim_classifier"
        )
        self.model_artifact_sha256: str = os.getenv("MODEL_ARTIFACT_SHA256", "").strip().lower()
        self.classifier_max_length: int = _int("CLASSIFIER_MAX_LENGTH", 256)
        self.classifier_threads: int = _int("CLASSIFIER_THREADS", 1)
        self.embedding_backend: str = os.getenv("EMBEDDING_BACKEND", "tfidf").strip().lower()
        self.skill_similarity_threshold: float = _float("SKILL_SIMILARITY_THRESHOLD", 0.16)
        self.sample_path: Path = APP_DIR / "fixtures" / "sample_analysis.json"
        self.log_level: str = os.getenv("LOG_LEVEL", "INFO").upper()
        self.colab_training_pending: bool = not (self.model_dir / "model.onnx").exists()

    def public_summary(self) -> dict:
        return {
            "llm_enabled": bool(self.openrouter_api_key),
            "llm_model": self.openrouter_model if self.openrouter_api_key else None,
            "embedding_backend": self.embedding_backend,
            "auth_required": self.require_github_auth,
            "github_oauth_enabled": bool(self.github_client_id and self.github_client_secret),
            "limits": {
                "max_repos": self.max_repos,
                "max_repo_files": self.max_repo_files,
                "max_file_bytes": self.max_file_bytes,
                "max_resume_bytes": self.max_resume_bytes,
                "max_claims": self.max_claims,
            },
        }


settings = Settings()
