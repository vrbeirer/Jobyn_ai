"""Pydantic contracts shared by the API, the ML layer and the frontend."""

from __future__ import annotations

from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class ClaimLabel(str, Enum):
    supported = "supported"
    partial = "partial"
    insufficient = "insufficient"
    contradicted = "contradicted"


class EvidenceBasis(str, Enum):
    verified_evidence = "verified_evidence"
    model_inference = "model_inference"
    not_established = "not_established"


class EvidenceLevel(str, Enum):
    implemented = "implemented"
    used = "used"
    documented = "documented"
    declared = "declared"
    inferred = "inferred"


class EvidenceRef(BaseModel):
    repo: str
    path: str
    kind: str = "source"
    snippet: str = ""
    line_start: Optional[int] = None
    url: Optional[str] = None


class SkillNode(BaseModel):
    name: str
    category: str
    claimed: bool = False
    demonstrated: bool = False
    transferable: bool = False
    evidence_level: EvidenceLevel = EvidenceLevel.declared
    confidence: Optional[float] = None
    rationale: str = ""
    evidence: list[EvidenceRef] = Field(default_factory=list)


class ClaimAssessment(BaseModel):
    claim: str
    classification: ClaimLabel
    confidence: Optional[float] = None
    repo: Optional[str] = None
    file_path: Optional[str] = None
    evidence_snippet: Optional[str] = None
    evidence: list[EvidenceRef] = Field(default_factory=list)
    explanation: str = ""
    basis: EvidenceBasis = EvidenceBasis.not_established
    method: str = "heuristic-baseline"
    limitations: str = ""


class ResumeSummary(BaseModel):
    filename: str
    characters: int
    claims_found: int
    detected_sections: list[str] = Field(default_factory=list)


class RepositorySummary(BaseModel):
    url: str
    owner: str
    name: str
    default_branch: str = "main"
    files_inspected: int = 0
    bytes_inspected: int = 0
    skipped_files: int = 0
    error: Optional[str] = None


class EngineInfo(BaseModel):
    classifier: str
    classifier_version: str
    llm: str
    retrieval: str
    classifier_training: str = "pending"


class AnalysisResult(BaseModel):
    is_sample: bool = False
    generated_at: str
    resume: ResumeSummary
    repositories: list[RepositorySummary] = Field(default_factory=list)
    skills: list[SkillNode] = Field(default_factory=list)
    claims: list[ClaimAssessment] = Field(default_factory=list)
    engine: EngineInfo
    warnings: list[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str
    classifier_available: bool
    llm_configured: bool
    llm_model: Optional[str] = None
    retrieval: str
    memory_mb: Optional[float] = None
    training_status: str = "pending"


class ErrorResponse(BaseModel):
    detail: str
    code: str = "error"
