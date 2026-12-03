import { API_BASE } from "./config";

const SESSION_KEY = "jobyn.github.session";

export function getSessionToken(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string): void {
  try {
    window.localStorage.setItem(SESSION_KEY, token);
  } catch {
    // Storage can be unavailable in private modes; the in-memory token still works.
  }
}

export function clearSessionToken(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function authHeaders(): Record<string, string> {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function consumeAuthFragment(): { token?: string; error?: string } {
  const raw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const token = params.get("jobyn_auth");
  const error = params.get("jobyn_auth_error");
  if (!token && !error) return {};
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  return { token: token ?? undefined, error: error ?? undefined };
}

export function githubConnectUrl(): string {
  const returnTo = `${window.location.origin}${window.location.pathname}`;
  return `${API_BASE}/auth/github/start?return_to=${encodeURIComponent(returnTo)}`;
}
