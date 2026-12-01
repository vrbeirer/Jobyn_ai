import type { AnalysisResult, Meta } from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "error", status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(
      "Could not reach the analysis service. It may be waking up — try again in a moment.",
      "network_error",
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      (data as { detail?: string }).detail ?? "The analysis service returned an error.",
      (data as { code?: string }).code ?? "error",
      response.status,
    );
  }
  return data as T;
}

export function analyze(resume: File, repos: string[]): Promise<AnalysisResult> {
  const body = new FormData();
  body.append("resume", resume);
  body.append("repos", repos.join("\n"));
  return request<AnalysisResult>("/api/analyze", { method: "POST", body });
}

export function getSample(): Promise<AnalysisResult> {
  return request<AnalysisResult>("/api/sample");
}

export function getMeta(): Promise<Meta> {
  return request<Meta>("/api/meta");
}
