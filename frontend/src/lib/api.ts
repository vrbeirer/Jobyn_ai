import type { AnalysisResult, GitHubRepository, GitHubUser, Meta } from "./types";
import { API_BASE } from "./config";
import { authHeaders } from "./session";

const BASE = API_BASE;
const REQUEST_TIMEOUT_MS = 90_000;

export const SERVICE_BUSY_MESSAGE = "Server busy, please try again in a moment.";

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
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(authHeaders())) {
    headers.set(name, value);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(SERVICE_BUSY_MESSAGE, "service_unavailable");
  } finally {
    window.clearTimeout(timer);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new ApiError(SERVICE_BUSY_MESSAGE, "service_unavailable", response.status);
    }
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

export function getMe(): Promise<GitHubUser> {
  return request<GitHubUser>("/api/auth/me");
}

export function getRepositories(): Promise<{ repositories: GitHubRepository[] }> {
  return request<{ repositories: GitHubRepository[] }>("/api/auth/repos");
}

export function logout(): Promise<{ status: string }> {
  return request<{ status: string }>("/api/auth/logout", { method: "POST" });
}
