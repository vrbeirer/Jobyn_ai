"""Dependency-free TF-IDF retrieval over repository evidence chunks.

Production deliberately avoids importing scikit-learn or sentence-transformers
so a small Render instance stays well inside its memory budget. The same tokeniser
and scoring are used by the offline evaluation baseline for comparability.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field

from .evidence import Chunk

TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z0-9_+#.-]{1,}")

STOPWORDS = {
    "the", "and", "for", "with", "using", "used", "use", "that", "this", "from",
    "into", "over", "across", "while", "were", "was", "are", "has", "have", "had",
    "been", "being", "which", "where", "when", "what", "who", "how", "its", "it",
    "their", "our", "your", "they", "them", "then", "than", "also", "via", "per",
    "built", "build", "implemented", "implement", "developed", "develop", "created",
    "create", "designed", "design", "engineered", "engineer", "worked", "work",
    "project", "projects", "application", "applications", "system", "systems",
    "service", "services", "platform", "feature", "features", "using", "able",
    "new", "all", "any", "each", "more", "most", "some", "such", "not", "can",
    "will", "would", "should", "could", "about", "within", "without", "between",
    "through", "during", "after", "before", "both", "other", "only", "same",
}

NEGATION_RE = re.compile(
    r"\b(not implemented|not yet implemented|todo|fixme|placeholder|raise\s+notimplementederror|"
    r"stub|deprecated|unsupported|does not support|doesn't support|no support|not available)\b",
    re.IGNORECASE,
)

IMPLEMENTATION_RE = re.compile(
    r"(\bdef\s+\w+|\bclass\s+\w+|\basync\s+def|\bfunction\s+\w+|=>|\bawait\b|"
    r"\btry:|\bexcept\b|\breturn\b|\bimport\s+\w+|@app\.|@router\.|\bexport\s+const\b)",
)


def tokenize(text: str) -> list[str]:
    normalised = re.sub(r"[_\-/.]", " ", text)
    return [t.lower() for t in TOKEN_RE.findall(normalised) if t.lower() not in STOPWORDS and len(t) > 1]


@dataclass
class ScoredChunk:
    chunk: Chunk
    score: float


@dataclass
class TfidfIndex:
    chunks: list[Chunk]
    doc_tokens: list[Counter] = field(default_factory=list)
    idf: dict[str, float] = field(default_factory=dict)
    norms: list[float] = field(default_factory=list)

    @classmethod
    def build(cls, chunks: list[Chunk]) -> "TfidfIndex":
        index = cls(chunks=chunks)
        index.doc_tokens = [Counter(tokenize(c.text)) for c in chunks]
        df: Counter = Counter()
        for counts in index.doc_tokens:
            df.update(counts.keys())
        n = max(1, len(chunks))
        index.idf = {term: math.log((1 + n) / (1 + freq)) + 1.0 for term, freq in df.items()}
        for counts in index.doc_tokens:
            index.norms.append(index._norm(counts))
        return index

    def _norm(self, counts: Counter) -> float:
        return math.sqrt(sum((tf * self.idf.get(term, 1.0)) ** 2 for term, tf in counts.items()))

    def search(self, query: str, top_k: int = 4, min_score: float = 0.0) -> list[ScoredChunk]:
        q_counts = Counter(tokenize(query))
        if not q_counts or not self.chunks:
            return []
        q_norm = math.sqrt(sum((tf * self.idf.get(term, 1.0)) ** 2 for term, tf in q_counts.items()))
        if q_norm == 0:
            return []
        scored: list[ScoredChunk] = []
        for i, counts in enumerate(self.doc_tokens):
            if self.norms[i] == 0:
                continue
            dot = 0.0
            for term, tf in q_counts.items():
                if term in counts:
                    idf = self.idf.get(term, 1.0)
                    dot += tf * counts[term] * idf * idf
            score = dot / (q_norm * self.norms[i])
            if score > min_score:
                scored.append(ScoredChunk(self.chunks[i], score))
        scored.sort(key=lambda s: s.score, reverse=True)
        return scored[:top_k]


def contradiction_signal(text: str, claim: str) -> bool:
    """True when a negation/stub marker sits next to the claim's best-matching line."""
    claim_tokens = set(tokenize(claim))
    if not claim_tokens:
        return False
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines:
        return False
    best_idx = 0
    best_overlap = -1
    for idx, line in enumerate(lines):
        overlap = len(claim_tokens & set(tokenize(line)))
        if overlap > best_overlap:
            best_overlap = overlap
            best_idx = idx
    window = lines[max(0, best_idx - 1) : best_idx + 2]
    return any(NEGATION_RE.search(line) for line in window)


def implementation_signal(text: str) -> bool:
    return bool(IMPLEMENTATION_RE.search(text))
