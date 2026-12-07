"""Analysis orchestration shared by the live API and the bundled sample."""

from __future__ import annotations

import tempfile
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from ..config import APP_DIR, settings
from ..schemas import (
    AnalysisResult,
    ClaimAssessment,
    EngineInfo,
    EvidenceBasis,
    EvidenceRef,
    RepositorySummary,
    ResumeSummary,
    SkillNode,
)
from .classifier import classifier
from .evidence import chunk_files, detect_patterns
from .github import RepoBundle, RepoFile, _classify_file, sanitise_text
from .llm import llm_client
from .resume import detect_sections, extract_claims
from .retrieval import TfidfIndex
from .skills import analyse_skills

FIXTURES = APP_DIR / "fixtures"
DEMO_REPO = FIXTURES / "demo_repo"
SAMPLE_RESUME = FIXTURES / "sample_resume.txt"


@contextmanager
def analysis_workspace() -> Iterator[Path]:
    """Transient scratch space that is always removed after a request."""
    with tempfile.TemporaryDirectory(prefix="jobyn-") as directory:
        yield Path(directory)


def _load_demo_repo() -> RepoBundle:
    bundle = RepoBundle(
        url="https://github.com/jobyn/demo-evidence-repo",
        owner="jobyn",
        name="demo-evidence-repo",
        default_branch="main",
    )
    for path in sorted(DEMO_REPO.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(DEMO_REPO).as_posix()
        kind = _classify_file(rel)
        if not kind:
            continue
        content = path.read_text(encoding="utf-8", errors="ignore")
        bundle.files.append(
            RepoFile(
                repo="jobyn/demo-evidence-repo",
                path=rel,
                kind=kind,
                content=content,
                url=f"https://github.com/jobyn/demo-evidence-repo/blob/main/{rel}",
            )
        )
        bundle.bytes_inspected += len(content)
    return bundle


def _evidence_refs(ranked, limit: int = 2) -> list[EvidenceRef]:
    chosen = [item for item in ranked if item.score >= 0.04]
    chosen.sort(key=lambda item: (item.chunk.kind != "source", -item.score))
    refs: list[EvidenceRef] = []
    for scored in chosen:
        chunk = scored.chunk
        snippet = " ".join(chunk.text.split())[:260]
        refs.append(
            EvidenceRef(
                repo=chunk.repo,
                path=chunk.path,
                kind=chunk.kind,
                snippet=snippet,
                line_start=chunk.line_start,
                url=chunk.url,
            )
        )
        if len(refs) >= limit:
            break
    return refs


def _basis_for(refs: list[EvidenceRef]) -> EvidenceBasis:
    if any(ref.kind == "source" for ref in refs):
        return EvidenceBasis.verified_evidence
    if refs:
        return EvidenceBasis.model_inference
    return EvidenceBasis.not_established


async def _run(
    resume_text: str,
    resume_filename: str,
    bundles: list[RepoBundle],
    warnings: list[str],
    use_llm: bool,
    is_sample: bool,
) -> AnalysisResult:
    all_files: list[RepoFile] = [file for bundle in bundles for file in bundle.files]
    patterns = detect_patterns(all_files)
    skills = analyse_skills(resume_text, all_files, patterns, max_skills=settings.max_skills)

    chunks = chunk_files(all_files, max_chunks=settings.max_evidence_chunks)
    index = TfidfIndex.build(chunks)

    claims = extract_claims(resume_text, max_claims=settings.max_claims)
    assessments: list[ClaimAssessment] = []

    for claim in claims:
        ranked = index.search(claim, top_k=4, min_score=0.02)
        prediction = classifier.predict(claim, ranked)
        refs = _evidence_refs(ranked)
        primary = refs[0] if refs else None
        assessments.append(
            ClaimAssessment(
                claim=claim,
                classification=prediction.label,
                confidence=prediction.confidence,
                repo=primary.repo if primary else None,
                file_path=primary.path if primary else None,
                evidence_snippet=primary.snippet if primary else None,
                evidence=refs,
                explanation=prediction.rationale,
                basis=_basis_for(refs),
                method=prediction.method,
                limitations=(
                    "Classification is produced by a compact model over retrieved excerpts. "
                    "It describes whether the supplied repositories support the wording of the claim, "
                    "not the candidate's professional ability."
                ),
            )
        )

    if use_llm and llm_client.enabled and assessments:
        items = [
            {
                "id": i,
                "claim": sanitise_text(item.claim, limit=1000),
                "evidence": [
                    {"path": ref.path, "excerpt": sanitise_text(ref.snippet, limit=700)}
                    for ref in item.evidence[:2]
                ],
            }
            for i, item in enumerate(assessments)
        ]
        explanations = await llm_client.explain_claims(items)
        for i, item in enumerate(assessments):
            text = explanations.get(i)
            if text:
                item.explanation = text[:600]

    if not classifier.available:
        warnings.append(
            "The fine-tuned ONNX classifier is not installed, so claim labels come from the "
            "transparent heuristic baseline. Run the Colab notebook and add the artifacts to enable the trained model."
        )

    engine = EngineInfo(
        classifier=classifier.version,
        classifier_version=classifier.status,
        llm=settings.openrouter_model if llm_client.enabled and use_llm else "disabled",
        retrieval="tfidf-cosine",
        classifier_training=classifier.status,
    )

    return AnalysisResult(
        is_sample=is_sample,
        generated_at=datetime.now(timezone.utc).isoformat(),
        resume=ResumeSummary(
            filename=resume_filename,
            characters=len(resume_text),
            claims_found=len(claims),
            detected_sections=detect_sections(resume_text),
        ),
        repositories=[
            RepositorySummary(
                url=bundle.url,
                owner=bundle.owner,
                name=bundle.name,
                default_branch=bundle.default_branch,
                files_inspected=len(bundle.files),
                bytes_inspected=bundle.bytes_inspected,
                skipped_files=bundle.skipped_files,
                error=bundle.error,
            )
            for bundle in bundles
        ],
        skills=skills,
        claims=assessments,
        engine=engine,
        warnings=warnings,
    )


async def analyse(
    resume_text: str,
    resume_filename: str,
    bundles: list[RepoBundle],
    warnings: list[str] | None = None,
    use_llm: bool = True,
) -> AnalysisResult:
    with analysis_workspace() as workspace:
        (workspace / "resume.txt").write_text(resume_text[:2000], encoding="utf-8")
        return await _run(
            resume_text,
            resume_filename,
            bundles,
            warnings or [],
            use_llm=use_llm,
            is_sample=False,
        )


_sample_cache: AnalysisResult | None = None


async def sample_analysis() -> AnalysisResult:
    global _sample_cache
    if _sample_cache is not None:
        return _sample_cache
    resume_text = SAMPLE_RESUME.read_text(encoding="utf-8")
    bundle = _load_demo_repo()
    result = await _run(
        resume_text,
        "sample-resume.txt",
        [bundle],
        [
            "Sample analysis: computed by the same engine from a bundled demo repository. "
            "It is not a real candidate and contains no personal data."
        ],
        use_llm=False,
        is_sample=True,
    )
    _sample_cache = result
    return result


def skill_counts(skills: list[SkillNode]) -> dict[str, int]:
    return {
        "claimed": sum(1 for s in skills if s.claimed),
        "demonstrated": sum(1 for s in skills if s.demonstrated),
    }
