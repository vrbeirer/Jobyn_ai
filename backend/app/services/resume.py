"""Resume ingestion: PDF/text extraction and deterministic claim segmentation.

Resume text is treated as untrusted data throughout. Nothing is executed and no
content is persisted after a request finishes.
"""

from __future__ import annotations

import re

import fitz  # PyMuPDF

from ..errors import ResumeParseError

MAX_RESUME_CHARS = 60_000
MAX_PDF_PAGES = 30

SECTION_HEADERS = {
    "summary": ["summary", "profile", "objective", "about"],
    "experience": ["experience", "employment", "work history", "professional experience"],
    "projects": ["projects", "project experience", "selected projects"],
    "skills": ["skills", "technical skills", "technologies", "tech stack"],
    "education": ["education", "academics"],
    "certifications": ["certifications", "certificates", "licenses"],
}

CLAIM_VERBS = re.compile(
    r"\b(implement(ed|s|ing)?|built|build|develop(ed|s|ing)?|design(ed|s|ing)?|"
    r"integrat(ed|es|ing)|deploy(ed|s|ing)?|optimi[sz](ed|es|ing)|"
    r"led|lead|created|migrat(ed|es|ing)|architect(ed|s|ing)?|automat(ed|es|ing)|"
    r"shipped|maintain(ed|s|ing)?|scal(ed|es|ing)|reduced|improved|engineer(ed|ing)|"
    r"authored|owned|launch(ed|es|ing)?|refactor(ed|s|ing)?|delivered)\b",
    re.IGNORECASE,
)

TECH_HINT = re.compile(
    r"\b(python|javascript|typescript|react|next\.?js|node\.?js|fastapi|flask|django|"
    r"java|kotlin|go(lang)?|rust|c\+\+|c#|\.net|php|ruby|rails|sql|postgres(ql)?|mysql|"
    r"mongo(db)?|redis|graphql|rest|grpc|aws|gcp|azure|docker|kubernetes|terraform|"
    r"pytorch|tensorflow|transformers?|langchain|llamaindex|rag|retrieval|rerank(er|ing)?|embedding(s)?|"
    r"faiss|vector|llm|openai|anthropic|gemini|groq|ollama|hugging\s?face|"
    r"microservice(s)?|streaming|websocket|celery|kafka|spark|airflow|"
    r"ci/cd|github actions|linux|tailwind|graphql|prisma|supabase|firebase)\b",
    re.IGNORECASE,
)


def extract_text_from_bytes(data: bytes, filename: str) -> str:
    """Extract plain text from an uploaded PDF or text-like resume."""
    if not data:
        raise ResumeParseError("The uploaded resume file is empty.")
    if len(data) > 4_000_000:
        raise ResumeParseError("Resume file is larger than the 4 MB limit.")

    lower = filename.lower()
    if lower.endswith(".pdf"):
        try:
            with fitz.open(stream=data, filetype="pdf") as doc:
                if doc.page_count == 0:
                    raise ResumeParseError("The PDF contains no pages.")
                if doc.page_count > MAX_PDF_PAGES:
                    raise ResumeParseError(
                        f"PDF has too many pages ({MAX_PDF_PAGES} maximum). Upload a shorter résumé."
                    )
                text = "\n".join(page.get_text("text") for page in doc)
        except ResumeParseError:
            raise
        except Exception as exc:  # pragma: no cover - library specific
            raise ResumeParseError("Could not read this PDF. Try exporting it again.") from exc
    elif lower.endswith((".txt", ".md", ".text")):
        text = data.decode("utf-8", errors="ignore")
    else:
        raise ResumeParseError("Unsupported file type. Upload a PDF or plain-text resume.")

    text = _normalise(text)
    if len(text) < 80:
        raise ResumeParseError(
            "We could not extract enough readable text. If this is a scanned PDF, upload a text-based version."
        )
    return text[:MAX_RESUME_CHARS]


def _normalise(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def detect_sections(text: str) -> list[str]:
    lower = text.lower()
    found = []
    for section, headers in SECTION_HEADERS.items():
        if any(re.search(rf"(?m)^\s*{re.escape(h)}\b", lower) for h in headers):
            found.append(section)
    return found


def extract_claims(text: str, max_claims: int = 8) -> list[str]:
    """Pull statement-like technical claims out of a resume.

    Conservative and deterministic: a statement must begin with an action verb
    and mention a technology. This keeps retrieval focused and avoids treating
    headings or summary blocks as claims.
    """
    candidates: list[str] = []
    seen: set[str] = set()

    def consider(sentence: str) -> None:
        claim = re.sub(r"\s+", " ", sentence).strip(" \t\u2022\u2013\u2014-*|")
        if not (24 <= len(claim) <= 300):
            return
        words = claim.split()
        if len(words) < 4:
            return
        if not CLAIM_VERBS.search(words[0]):
            return
        if not TECH_HINT.search(claim):
            return
        letters = [c for c in claim if c.isalpha()]
        if letters and sum(c.isupper() for c in letters) / len(letters) > 0.6:
            return
        key = re.sub(r"[^a-z0-9 ]", "", claim.lower())[:90]
        if key in seen:
            return
        seen.add(key)
        candidates.append(claim)

    for raw in re.split(r"[\n\r]+", text):
        line = re.sub(r"^\s*[\u2022\u2013\u2014*\-]+\s*", "", raw)
        for sentence in re.split(r"(?<=[.!?;])\s+", line):
            consider(sentence)
            if len(candidates) >= max_claims * 3:
                break
        if len(candidates) >= max_claims * 3:
            break

    return candidates[:max_claims]
