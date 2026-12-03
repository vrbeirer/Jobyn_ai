export type ClaimLabel = "supported" | "partial" | "insufficient" | "contradicted";

export type EvidenceBasis = "verified_evidence" | "model_inference" | "not_established";

export type EvidenceLevel =
  | "implemented"
  | "used"
  | "documented"
  | "declared"
  | "inferred";

export interface EvidenceRef {
  repo: string;
  path: string;
  kind: string;
  snippet: string;
  line_start?: number | null;
  url?: string | null;
}

export interface SkillNode {
  name: string;
  category: string;
  claimed: boolean;
  demonstrated: boolean;
  transferable: boolean;
  evidence_level: EvidenceLevel;
  confidence?: number | null;
  rationale: string;
  evidence: EvidenceRef[];
}

export interface ClaimAssessment {
  claim: string;
  classification: ClaimLabel;
  confidence?: number | null;
  repo?: string | null;
  file_path?: string | null;
  evidence_snippet?: string | null;
  evidence: EvidenceRef[];
  explanation: string;
  basis: EvidenceBasis;
  method: string;
  limitations: string;
}

export interface ResumeSummary {
  filename: string;
  characters: number;
  claims_found: number;
  detected_sections: string[];
}

export interface RepositorySummary {
  url: string;
  owner: string;
  name: string;
  default_branch: string;
  files_inspected: number;
  bytes_inspected: number;
  skipped_files: number;
  error?: string | null;
}

export interface EngineInfo {
  classifier: string;
  classifier_version: string;
  llm: string;
  retrieval: string;
  classifier_training: string;
}

export interface AnalysisResult {
  is_sample: boolean;
  generated_at: string;
  resume: ResumeSummary;
  repositories: RepositorySummary[];
  skills: SkillNode[];
  claims: ClaimAssessment[];
  engine: EngineInfo;
  warnings: string[];
}

export interface Meta {
  version: string;
  sample_available: boolean;
  classifier_training: string;
  llm_enabled: boolean;
  llm_model: string | null;
  labels: ClaimLabel[];
  auth_required?: boolean;
  github_oauth_enabled?: boolean;
}

export interface GitHubUser {
  login: string;
  id: number;
  name?: string | null;
  avatar_url?: string | null;
  html_url?: string | null;
}

export interface GitHubRepository {
  full_name: string;
  html_url: string;
  private: boolean;
  default_branch?: string | null;
  updated_at?: string | null;
}
