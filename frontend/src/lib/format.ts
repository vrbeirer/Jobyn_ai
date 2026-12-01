import type { ClaimLabel, EvidenceBasis, EvidenceLevel } from "./types";

export const LABELS: Record<ClaimLabel, { title: string; tone: string; note: string }> = {
  supported: {
    title: "Supported",
    tone: "text-verified border-verified/40 bg-verified/[0.06]",
    note: "Repository evidence directly matches the claim.",
  },
  partial: {
    title: "Partial",
    tone: "text-partial border-partial/40 bg-partial/[0.06]",
    note: "Some evidence matches, but not the full scope of the claim.",
  },
  insufficient: {
    title: "Insufficient",
    tone: "text-insufficient border-insufficient/40 bg-insufficient/[0.06]",
    note: "The supplied repositories do not establish this claim either way.",
  },
  contradicted: {
    title: "Contradicted",
    tone: "text-contradicted border-contradicted/40 bg-contradicted/[0.06]",
    note: "Evidence conflicts with the claim, such as a stub or explicit negation.",
  },
};

export const BASIS: Record<EvidenceBasis, { title: string; hint: string }> = {
  verified_evidence: {
    title: "Verified source evidence",
    hint: "At least one inspected source file supports this assessment.",
  },
  model_inference: {
    title: "Model inference",
    hint: "Only documentation or dependency evidence was available; the label is inferred.",
  },
  not_established: {
    title: "Not established",
    hint: "No repository excerpt addressed this claim.",
  },
};

export const LEVELS: Record<EvidenceLevel, { title: string; rank: number }> = {
  implemented: { title: "Implemented", rank: 5 },
  used: { title: "Used", rank: 4 },
  documented: { title: "Documented", rank: 3 },
  declared: { title: "Declared", rank: 2 },
  inferred: { title: "Inferred", rank: 1 },
};

export function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

export function isGithubUrl(value: string): boolean {
  return /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(
    value.trim(),
  );
}
