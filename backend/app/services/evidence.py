"""Repository evidence chunking and implementation-pattern detection.

Patterns describe *what was implemented*, not merely what was installed. For
example a `langchain` dependency is a declaration; a retrieval + generation
pipeline in source code is an implementation.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .github import RepoFile

CHUNK_TARGET = 900
CHUNK_OVERLAP_LINES = 2


@dataclass
class Chunk:
    repo: str
    path: str
    kind: str
    text: str
    line_start: int
    url: str


@dataclass
class PatternFinding:
    name: str
    label: str
    repo: str
    path: str
    snippet: str
    strength: str = "implemented"


def chunk_files(files: list[RepoFile], max_chunks: int = 240) -> list[Chunk]:
    chunks: list[Chunk] = []
    for file in files:
        lines = file.content.splitlines()
        if not lines:
            continue
        if file.kind in {"readme", "dependency"}:
            text = "\n".join(lines)[:CHUNK_TARGET * 2]
            if text.strip():
                chunks.append(Chunk(file.repo, file.path, file.kind, text, 1, file.url))
            continue
        buffer: list[str] = []
        start = 1
        size = 0
        for idx, line in enumerate(lines, start=1):
            if not buffer:
                start = idx
            buffer.append(line)
            size += len(line) + 1
            if size >= CHUNK_TARGET:
                chunks.append(
                    Chunk(file.repo, file.path, file.kind, "\n".join(buffer), start, file.url)
                )
                buffer = buffer[-CHUNK_OVERLAP_LINES:]
                size = sum(len(item) + 1 for item in buffer)
            if len(chunks) >= max_chunks:
                return chunks
        if buffer and size > 40:
            chunks.append(Chunk(file.repo, file.path, file.kind, "\n".join(buffer), start, file.url))
        if len(chunks) >= max_chunks:
            break
    return chunks[:max_chunks]


_PROVIDER_RE = re.compile(
    r"\b(openai|anthropic|groq|gemini|google\.generativeai|mistral|cohere|ollama|azure\.openai)\b",
    re.IGNORECASE,
)
_RETRIEVAL_RE = re.compile(
    r"\b(retriev|embedding|vectorstore|vector_store|similarity_search|faiss|chroma|pinecone)\w*",
    re.IGNORECASE,
)
_GENERATION_RE = re.compile(r"\b(generate|generation|completion|chat\.completions|invoke|llm|prompt)\w*", re.IGNORECASE)
_FALLBACK_RE = re.compile(
    r"\b(fallback|fall back|except|retry|backoff|failover|try:)\b", re.IGNORECASE
)
_DB_RE = re.compile(
    r"\b(sqlalchemy|prisma|mongoose|asyncpg|psycopg|sqlite3?|pymongo|create\s+table|"
    r"select\s+.+\s+from|\.objects\.|find_one|findMany)\b",
    re.IGNORECASE,
)
_AUTH_RE = re.compile(r"\b(jwt|oauth|bcrypt|passport|argon2|session|authenticate|authorize)\w*", re.IGNORECASE)
_TEST_RE = re.compile(r"\b(pytest|unittest|jest|vitest|describe\(|it\(|assert)\b")
_ASYNC_RE = re.compile(r"\b(asyncio|await |Promise\.all|tokio|gather\(|create_task)\b")
_STREAM_RE = re.compile(r"\b(stream|sse|server.sent|websocket|wss?://|ReadableStream)\b", re.IGNORECASE)
_ORCH_RE = re.compile(r"\b(kubernetes|k8s|helm|kubectl|deployment\.ya?ml|replicas)\b", re.IGNORECASE)
_API_RE = re.compile(
    r"(@app\.(get|post|put|delete)|@router\.(get|post|put|delete)|app\.(get|post|use)\(|"
    r"router\.(get|post)|@RestController|@RequestMapping)",
    re.IGNORECASE,
)


def _snippet_around(content: str, start: int, width: int = 220) -> str:
    line_start = content.rfind("\n", 0, start) + 1
    line_end = content.find("\n", start)
    if line_end == -1:
        line_end = len(content)
    line = content[line_start:line_end].strip()
    if len(line) <= width:
        return line
    offset = max(0, start - line_start)
    left = max(0, offset - width // 3)
    return line[left : left + width].strip()


def detect_patterns(files: list[RepoFile]) -> list[PatternFinding]:
    findings: list[PatternFinding] = []
    seen: set[tuple[str, str]] = set()

    def add(name: str, label: str, file: RepoFile, snippet: str, strength: str = "implemented") -> None:
        key = (name, file.path)
        if key in seen:
            return
        seen.add(key)
        findings.append(PatternFinding(name, label, file.repo, file.path, snippet[:240], strength))

    for file in files:
        if file.kind not in {"source", "config"}:
            continue
        content = file.content
        lower_name = file.path.rsplit("/", 1)[-1].lower()

        providers = {m.group(1).lower() for m in _PROVIDER_RE.finditer(content)}
        if len(providers) >= 2 and _FALLBACK_RE.search(content):
            m = _FALLBACK_RE.search(content)
            add("llm_failover", "Multi-provider LLM failover", file, _snippet_around(content, m.start()))
        if _PROVIDER_RE.search(content) or re.search(r"chat\.completions|messages\.create", content):
            m = _PROVIDER_RE.search(content) or re.search(r"chat\.completions|messages\.create", content)
            if m:
                add("llm_calls", "LLM provider integration", file, _snippet_around(content, m.start()))
        if _RETRIEVAL_RE.search(content) and _GENERATION_RE.search(content):
            m = _RETRIEVAL_RE.search(content)
            add("rag_pipeline", "Retrieval-augmented generation pipeline", file, _snippet_around(content, m.start()))
        if _RETRIEVAL_RE.search(content):
            m = _RETRIEVAL_RE.search(content)
            add("embeddings", "Embedding / retrieval implementation", file, _snippet_around(content, m.start()))
        if re.search(r"\b(faiss|cosine_similarity|vector_search|nearest neighbor|top_k)\b", content, re.IGNORECASE):
            m = re.search(r"\b(faiss|cosine_similarity|vector_search|nearest neighbor|top_k)\b", content, re.IGNORECASE)
            add("vector_search", "Vector similarity search", file, _snippet_around(content, m.start()))
        if _DB_RE.search(content) and file.kind == "source":
            m = _DB_RE.search(content)
            add("database", "Database access layer", file, _snippet_around(content, m.start()))
        if _AUTH_RE.search(content) and file.kind == "source":
            m = _AUTH_RE.search(content)
            add("auth", "Authentication / authorization", file, _snippet_around(content, m.start()))
        if _TEST_RE.search(content) and ("test" in file.path.lower() or file.kind == "source"):
            m = _TEST_RE.search(content)
            add("tests", "Automated tests", file, _snippet_around(content, m.start()), "used")
        if _ASYNC_RE.search(content) and file.kind == "source":
            m = _ASYNC_RE.search(content)
            add("async", "Asynchronous / concurrent code", file, _snippet_around(content, m.start()), "used")
        if _STREAM_RE.search(content) and file.kind == "source":
            m = _STREAM_RE.search(content)
            add("streaming", "Streaming / realtime transport", file, _snippet_around(content, m.start()))
        if _ORCH_RE.search(content):
            m = _ORCH_RE.search(content)
            add("orchestration", "Container orchestration", file, _snippet_around(content, m.start()))
        if _API_RE.search(content) and file.kind == "source":
            m = _API_RE.search(content)
            add("api_service", "HTTP API service", file, _snippet_around(content, m.start()), "used")
        if lower_name.startswith("dockerfile"):
            add("containers", "Container packaging", file, f"FROM {content.splitlines()[0][:160]}", "implemented")
        if "/.github/workflows/" in file.path.lower() or file.path.lower().startswith(".github/workflows/"):
            add("ci_cd", "CI/CD workflow", file, file.path, "implemented")

    return findings


PATTERN_BY_SKILL = {
    "RAG": {"rag_pipeline"},
    "Embeddings": {"embeddings"},
    "Vector Search": {"vector_search"},
    "LLM Integration": {"llm_calls"},
    "Kubernetes": {"orchestration"},
    "Testing": {"tests"},
}
