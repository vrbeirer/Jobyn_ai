import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import SitePage from "./components/site/SitePage";
import WorkspacePage from "./components/workspace/WorkspacePage";
import TransitionOverlay from "./components/TransitionOverlay";
import { ApiError, analyze, getMe, getMeta, getSample, logout } from "./lib/api";
import {
  clearSessionToken,
  consumeAuthFragment,
  getSessionToken,
  githubConnectUrl,
  setSessionToken,
} from "./lib/session";
import { getRoute, navigate, type Route } from "./lib/router";
import type { AnalysisResult, GitHubUser } from "./lib/types";

type Transition = { target: string; sample: boolean };

const MIN_ANALYSIS_MS = 9_000;
const COMPLETE_HOLD_MS = 400;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export default function App() {
  const reduce = useReducedMotion();
  const [route, setRoute] = useState<Route>(getRoute);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(true);
  const [oauthEnabled, setOauthEnabled] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [transition, setTransition] = useState<Transition | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [overlayError, setOverlayError] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<{ file: File; repos: string[] } | null>(null);
  const scrollOnReveal = useRef(false);

  useEffect(() => {
    if (!scrollOnReveal.current || !result || loading || overlayOpen) return;
    scrollOnReveal.current = false;
    document.getElementById("report")?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  }, [result, loading, overlayOpen, reduce]);

  useEffect(() => {
    const onPop = () => {
      setRoute(getRoute());
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    let active = true;
    getMeta()
      .then((meta) => {
        if (!active) return;
        if (typeof meta.auth_required === "boolean") setAuthRequired(meta.auth_required);
        if (typeof meta.github_oauth_enabled === "boolean") setOauthEnabled(meta.github_oauth_enabled);
      })
      .catch(() => {
        // Keep the secure default (auth required) if metadata is unavailable.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const { token, expiresAt, error: redirectError } = consumeAuthFragment();
    if (token) setSessionToken(token, expiresAt);
    if (redirectError) setAuthError(redirectError);

    const existing = token ?? getSessionToken();
    if (!existing) {
      setAuthLoading(false);
      return () => {
        active = false;
      };
    }

    getMe()
      .then((me) => {
        if (!active) return;
        setUser(me);
        if (token) {
          window.setTimeout(() => {
            if (getRoute() !== "app") return;
            document.getElementById("intake")?.scrollIntoView({
              behavior: reduce ? "auto" : "smooth",
              block: "start",
            });
          }, 160);
        }
      })
      .catch((err) => {
        if (!active) return;
        clearSessionToken();
        setUser(null);
        if (err instanceof ApiError && err.status === 401) {
          setAuthError("Your GitHub connection expired. Reconnect GitHub to continue.");
        } else if (!redirectError) {
          setAuthError(
            err instanceof ApiError ? err.message : "Could not verify your GitHub connection.",
          );
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reduce]);

  function handleConnect() {
    setAuthError(null);
    window.location.assign(githubConnectUrl());
  }

  function handleLogout() {
    clearSessionToken();
    setUser(null);
    setAuthError(null);
    void logout().catch(() => undefined);
  }

  async function handleAnalyze(file: File, repos: string[]) {
    if (authRequired && !user) {
      setError("Connect GitHub so jobyn.ai can verify that you own the repositories you submit.");
      return;
    }
    setError(null);
    setAuthError(null);
    setOverlayError(null);
    setLastRequest({ file, repos });
    setOverlayOpen(true);
    setLoading(true);
    setStage(0);
    const startedAt = Date.now();
    let succeeded = false;
    const timer = window.setInterval(() => {
      setStage((current) => Math.min(current + 1, 3));
    }, 2100);
    try {
      const data = await analyze(file, repos);
      const remaining = MIN_ANALYSIS_MS - (Date.now() - startedAt);
      if (remaining > 0) await wait(remaining);
      setStage(4);
      if (!reduce) await wait(COMPLETE_HOLD_MS);
      setResult(data);
      setOverlayOpen(false);
      scrollOnReveal.current = true;
      succeeded = true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionToken();
        setUser(null);
        setAuthError("Your GitHub connection expired. Reconnect GitHub to continue.");
      }
      const message =
        err instanceof ApiError ? err.message : "Server busy, please try again in a moment.";
      setError(message);
      setOverlayError(message);
    } finally {
      window.clearInterval(timer);
      setLoading(false);
      setStage(0);
      if (succeeded) {
        // Fallback for when the reveal effect has already run.
        window.setTimeout(() => {
          if (!scrollOnReveal.current) return;
          scrollOnReveal.current = false;
          document.getElementById("report")?.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
            block: "start",
          });
        }, 600);
      }
    }
  }

  const dismissOverlay = useCallback(() => {
    setOverlayOpen(false);
    setOverlayError(null);
  }, []);

  function retryAnalysis() {
    if (!lastRequest) return;
    void handleAnalyze(lastRequest.file, lastRequest.repos);
  }

  async function loadSample() {
    setError(null);
    setSampleLoading(true);
    try {
      const data = await getSample();
      setResult(data);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the sample analysis.");
    } finally {
      setSampleLoading(false);
    }
  }

  function startOwnCheck() {
    setResult(null);
    setError(null);
    setOverlayOpen(false);
    setOverlayError(null);
    navigate("/app");
  }

  function enterApp(sample = false) {
    if (transition) return;
    const target = sample ? "/app?sample=1" : "/app";
    if (reduce) {
      navigate(target);
      return;
    }
    setTransition({ target, sample });
    window.setTimeout(() => {
      navigate(target);
      window.setTimeout(() => setTransition(null), 560);
    }, 5000);
  }

  function handleSample() {
    if (route === "landing") {
      enterApp(true);
      return;
    }
    void loadSample();
  }

  useEffect(() => {
    if (route !== "app") return;
    if (result || sampleLoading) return;
    if (new URLSearchParams(window.location.search).has("sample")) {
      void loadSample();
    }
    // Only react to entering the workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  return (
    <div id="top" className="min-h-screen">
      {route === "landing" ? (
        <SitePage onStart={() => enterApp(false)} onSample={handleSample} />
      ) : (
        <WorkspacePage
          result={result}
          loading={loading}
          stage={stage}
          error={error || authError}
          sampleLoading={sampleLoading}
          user={user}
          authLoading={authLoading}
          authRequired={authRequired}
          oauthEnabled={oauthEnabled}
          onAnalyze={handleAnalyze}
          onSample={handleSample}
          onConnect={handleConnect}
          onLogout={handleLogout}
          onStartOwn={startOwnCheck}
          onHome={() => navigate("/")}
          overlayOpen={overlayOpen}
          overlayError={overlayError}
          canRetryAnalysis={!!lastRequest}
          onDismissAnalysis={dismissOverlay}
          onRetryAnalysis={retryAnalysis}
        />
      )}
      <TransitionOverlay show={!!transition} />
    </div>
  );
}
