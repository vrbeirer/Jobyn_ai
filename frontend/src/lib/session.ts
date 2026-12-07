import { API_BASE } from "./config";

const SESSION_KEY = "jobyn.github.session";

interface StoredSession {
  token: string;
  expiresAt?: number;
}

function readStored(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    if (raw.startsWith("{")) {
      const parsed = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
      if (typeof parsed.token !== "string" || !parsed.token) return null;
      return {
        token: parsed.token,
        expiresAt:
          typeof parsed.expiresAt === "number" && Number.isFinite(parsed.expiresAt)
            ? parsed.expiresAt
            : undefined,
      };
    }
    // Backwards compatibility with sessions stored as a plain token.
    return { token: raw };
  } catch {
    return null;
  }
}

export function getSessionToken(): string | null {
  const stored = readStored();
  if (!stored) return null;
  if (stored.expiresAt && stored.expiresAt <= Date.now()) {
    clearSessionToken();
    return null;
  }
  return stored.token;
}

export function setSessionToken(token: string, expiresAt?: number): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify({ token, expiresAt }));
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

export function consumeAuthFragment(): {
  token?: string;
  expiresAt?: number;
  error?: string;
} {
  const raw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const token = params.get("jobyn_auth");
  const error = params.get("jobyn_auth_error");
  if (!token && !error) return {};
  const expiry = Number(params.get("jobyn_auth_exp"));
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  return {
    token: token ?? undefined,
    expiresAt: Number.isFinite(expiry) && expiry > 0 ? expiry * 1000 : undefined,
    error: error ?? undefined,
  };
}

export function githubConnectUrl(): string {
  const returnTo = `${window.location.origin}${window.location.pathname}`;
  return `${API_BASE}/auth/github/start?return_to=${encodeURIComponent(returnTo)}`;
}
