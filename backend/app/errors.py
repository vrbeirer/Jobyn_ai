"""Domain errors mapped to HTTP responses in main.py."""

from __future__ import annotations


class JobynError(Exception):
    status_code = 400
    code = "error"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class ValidationError(JobynError):
    status_code = 422
    code = "validation_error"


class ResumeParseError(JobynError):
    status_code = 422
    code = "resume_parse_error"


class RepositoryError(JobynError):
    status_code = 502
    code = "repository_error"


class RateLimitError(JobynError):
    status_code = 429
    code = "rate_limited"

    def __init__(self, message: str, retry_after: int = 60):
        super().__init__(message)
        self.retry_after = max(1, int(retry_after))


class ServiceBusyError(JobynError):
    status_code = 503
    code = "service_unavailable"


class LLMError(JobynError):
    status_code = 502
    code = "llm_error"


class AuthError(JobynError):
    status_code = 401
    code = "auth_required"


class GitHubAuthError(JobynError):
    status_code = 502
    code = "github_auth_error"


class OwnershipError(JobynError):
    status_code = 403
    code = "repo_not_owned"
