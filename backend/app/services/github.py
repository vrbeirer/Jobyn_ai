"""Public GitHub repository ingestion.

Only public GitHub URLs are accepted. Repository content is fetched as data,
never executed, and bounded by strict file/byte limits.
"""

from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass, field
from typing import Iterable
from urllib.parse import parse_qs, quote, urlparse

import httpx

from ..config import settings
from ..errors import RepositoryError, ValidationError

GITHUB_URL_RE = re.compile(
    r"^https?://(?:www\.)?github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$"
)

RESERVED_OWNERS = {
    "orgs", "features", "topics", "collections", "events", "sponsors",
    "marketplace", "explore", "notifications", "settings", "login", "join",
    "about", "pricing", "enterprise", "search", "apps", "trending",
}

README_RE = re.compile(r"^(readme|readme\.md|readme\.rst|readme\.txt)$", re.IGNORECASE)
SOURCE_EXT = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".go", ".rs", ".java",
    ".kt", ".kts", ".rb", ".php", ".cs", ".cpp", ".cc", ".c", ".h", ".hpp",
    ".vue", ".svelte", ".sql", ".html", ".css", ".scss", ".sh",
}
DEP_FILENAMES = {
    "package.json": "dependency",
    "requirements.txt": "dependency",
    "requirements.in": "dependency",
    "pyproject.toml": "dependency",
    "pipfile": "dependency",
    "setup.py": "dependency",
    "setup.cfg": "dependency",
    "go.mod": "dependency",
    "cargo.toml": "dependency",
    "gemfile": "dependency",
    "composer.json": "dependency",
    "pom.xml": "dependency",
    "build.gradle": "dependency",
    "build.gradle.kts": "dependency",
    "dockerfile": "config",
    "docker-compose.yml": "config",
    "docker-compose.yaml": "config",
    "makefile": "config",
    ".env.example": "config",
}
CONFIG_NAMES = {
    "tsconfig.json", "vite.config.ts", "vite.config.js", "next.config.js",
    "next.config.mjs", "tailwind.config.ts", "tailwind.config.js",
    "alembic.ini", "serverless.yml", "vercel.json", "netlify.toml",
}
SKIP_DIR_PARTS = {
    "node_modules", "dist", "build", ".git", "vendor", "third_party",
    "third-party", ".venv", "venv", "__pycache__", ".next", "coverage",
    "site-packages", "assets", "static", "public", "migrations",
}
SKIP_EXT = {
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp", ".pdf",
    ".zip", ".tar", ".gz", ".whl", ".pt", ".pth", ".onnx", ".bin",
    ".mp4", ".mp3", ".woff", ".woff2", ".ttf", ".lock", ".csv",
}

PROMPT_INJECTION_PATTERNS = re.compile(
    r"(ignore (all|any|the) (previous|prior|above)|system prompt|you are now|"
    r"disregard (all|any|the) (previous|prior)|act as|developer message)",
    re.IGNORECASE,
)


@dataclass
class RepoFile:
    repo: str
    path: str
    kind: str
    content: str
    url: str = ""


@dataclass
class RepoBundle:
    url: str
    owner: str
    name: str
    default_branch: str
    files: list[RepoFile] = field(default_factory=list)
    bytes_inspected: int = 0
    skipped_files: int = 0
    error: str | None = None


def parse_github_target(url: str) -> tuple[str, str, str | None]:
    """Validate a GitHub URL and return (owner, repo, optional branch)."""
    cleaned = (url or "").strip()
    if not cleaned:
        raise ValidationError("Repository URL is empty.")
    if len(cleaned) > 300:
        raise ValidationError("Repository URL is too long.")
    parsed = urlparse(cleaned.split("#", 1)[0])
    if parsed.scheme not in {"http", "https"} or parsed.netloc.lower() not in {"github.com", "www.github.com"}:
        raise ValidationError(
            f"'{url}' is not a valid public GitHub repository URL. Use https://github.com/owner/repo."
        )
    parts = [part for part in parsed.path.strip("/").split("/") if part]
    if len(parts) < 2:
        raise ValidationError(f"'{url}' does not point to a repository.")
    owner, repo = parts[0], parts[1]
    if repo.endswith(".git"):
        repo = repo[:-4]
    ref = None
    if len(parts) > 2:
        if len(parts) < 4 or parts[2] != "tree":
            raise ValidationError(
                f"'{url}' is not a valid public GitHub repository URL. Use https://github.com/owner/repo."
            )
        ref = "/".join(parts[3:])
    query_ref = parse_qs(parsed.query).get("ref", [None])[0]
    ref = ref or query_ref
    if owner.lower() in RESERVED_OWNERS or owner in {".", ".."} or repo in {".", ".."}:
        raise ValidationError(f"'{url}' does not point to a repository.")
    if len(owner) > 100 or len(repo) > 100:
        raise ValidationError("Repository owner or name is too long.")
    if ref is not None and (not ref.strip() or len(ref) > 200):
        raise ValidationError("Repository branch is invalid.")
    return owner, repo, ref


def parse_github_url(url: str) -> tuple[str, str]:
    """Validate a GitHub repository URL and return (owner, repo)."""
    owner, repo, _ = parse_github_target(url)
    return owner, repo


def sanitise_text(text: str, limit: int = 4000) -> str:
    """Neutralise obvious prompt-injection markers in repository data.

    The data is still passed as a delimited, clearly-labelled data block; this is
    defence in depth, not a substitute for treating repo content as untrusted.
    """
    text = PROMPT_INJECTION_PATTERNS.sub("[removed-instruction]", text)
    return text[:limit]


def _headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "jobyn-evidence-engine/2.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    return headers


def _classify_file(path: str) -> str | None:
    name = path.rsplit("/", 1)[-1].lower()
    if README_RE.match(name):
        return "readme"
    if name in DEP_FILENAMES:
        return DEP_FILENAMES[name]
    if name in CONFIG_NAMES:
        return "config"
    ext = "." + name.rsplit(".", 1)[-1] if "." in name else ""
    if ext in SOURCE_EXT:
        return "source"
    return None


def _priority(kind: str) -> int:
    return {"readme": 0, "dependency": 1, "config": 2, "source": 3}.get(kind, 4)


def select_paths(tree: list[dict]) -> list[tuple[str, str]]:
    selected: list[tuple[int, str, str]] = []
    for entry in tree:
        if entry.get("type") != "blob":
            continue
        path = entry.get("path", "")
        if not path or entry.get("size", 0) > settings.max_file_bytes:
            continue
        lower_parts = [p.lower() for p in path.split("/")[:-1]]
        if any(part in SKIP_DIR_PARTS for part in lower_parts):
            continue
        ext = "." + path.rsplit(".", 1)[-1].lower() if "." in path else ""
        if ext in SKIP_EXT:
            continue
        kind = _classify_file(path)
        if not kind:
            continue
        # De-prioritise deep test fixtures but keep some test evidence.
        depth = path.count("/")
        selected.append((_priority(kind) * 100 + min(depth, 20), path, kind))
    selected.sort(key=lambda item: (item[0], len(item[1])))
    return [(path, kind) for _, path, kind in selected[: settings.max_repo_files]]


async def _get_json(client: httpx.AsyncClient, url: str) -> dict:
    resp = await client.get(url, headers=_headers())
    if resp.status_code == 404:
        raise RepositoryError("Repository not found or it is private.")
    if resp.status_code in (403, 429):
        raise RepositoryError("GitHub rate limit reached. Try again shortly.")
    if resp.status_code >= 400:
        raise RepositoryError(f"GitHub returned status {resp.status_code}.")
    try:
        return resp.json()
    except ValueError as exc:
        raise RepositoryError("GitHub returned an unreadable response.") from exc


async def _fetch_raw(
    client: httpx.AsyncClient, owner: str, repo: str, branch: str, path: str
) -> bytes | None:
    url = f"https://raw.githubusercontent.com/{owner}/{repo}/{quote(branch)}/{quote(path)}"
    try:
        async with client.stream("GET", url) as resp:
            if resp.status_code != 200:
                return None
            buffer = bytearray()
            async for chunk in resp.aiter_bytes():
                buffer.extend(chunk)
                if len(buffer) > settings.max_file_bytes:
                    return None
            return bytes(buffer)
    except httpx.HTTPError:
        return None


async def fetch_repository(client: httpx.AsyncClient, url: str) -> RepoBundle:
    owner, repo, ref = parse_github_target(url)
    if ref:
        branch = ref
    else:
        meta = await _get_json(client, f"{settings.github_api}/repos/{owner}/{repo}")
        branch = meta.get("default_branch") or "main"
    bundle = RepoBundle(url=url, owner=owner, name=repo, default_branch=branch)

    tree_url = f"{settings.github_api}/repos/{owner}/{repo}/git/trees/{quote(branch)}?recursive=1"
    tree_payload = await _get_json(client, tree_url)
    if tree_payload.get("truncated"):
        bundle.error = "Repository tree was truncated by GitHub; inspected a partial set of files."
    selected = select_paths(tree_payload.get("tree", []))

    semaphore = asyncio.Semaphore(settings.fetch_concurrency)

    async def load(path: str, kind: str) -> RepoFile | None:
        async with semaphore:
            raw = await _fetch_raw(client, owner, repo, branch, path)
        if raw is None:
            bundle.skipped_files += 1
            return None
        if b"\x00" in raw[:1024]:
            bundle.skipped_files += 1
            return None
        text = raw.decode("utf-8", errors="ignore")
        if not text.strip():
            bundle.skipped_files += 1
            return None
        if kind != "source":
            text = sanitise_text(text, limit=14_000)
        else:
            text = text[:24_000]
        raw_url = f"https://github.com/{owner}/{repo}/blob/{quote(branch)}/{quote(path)}"
        return RepoFile(repo=f"{owner}/{repo}", path=path, kind=kind, content=text, url=raw_url)

    results = await asyncio.gather(*(load(p, k) for p, k in selected))
    for item in results:
        if item is None:
            continue
        if bundle.bytes_inspected + len(item.content) > settings.max_repo_total_bytes:
            bundle.skipped_files += 1
            continue
        bundle.bytes_inspected += len(item.content)
        bundle.files.append(item)

    if not bundle.files:
        raise RepositoryError("No readable source, dependency or README files were found in this repository.")
    return bundle


async def fetch_repositories(urls: Iterable[str]) -> tuple[list[RepoBundle], list[str]]:
    """Fetch all repositories, returning successful bundles and human warnings."""
    unique: list[str] = []
    for url in urls:
        clean = (url or "").strip()
        if clean and clean not in unique:
            unique.append(clean)
    if len(unique) > settings.max_repos:
        raise ValidationError(f"Please provide at most {settings.max_repos} repositories.")

    bundles: list[RepoBundle] = []
    warnings: list[str] = []
    timeout = httpx.Timeout(20.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        results = await asyncio.gather(
            *(fetch_repository(client, url) for url in unique), return_exceptions=True
        )
    for url, result in zip(unique, results):
        if isinstance(result, RepoBundle):
            bundles.append(result)
            if result.error:
                warnings.append(f"{result.owner}/{result.name}: {result.error}")
        elif isinstance(result, RepositoryError):
            warnings.append(f"{url}: {result.message}")
        elif isinstance(result, ValidationError):
            warnings.append(f"{url}: {result.message}")
        else:  # pragma: no cover - defensive
            warnings.append(f"{url}: could not be inspected.")
    return bundles, warnings
