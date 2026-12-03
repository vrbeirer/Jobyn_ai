import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import Header from "./components/Header";
import Hero from "./components/Hero";
import IntakeForm from "./components/IntakeForm";
import Processing from "./components/Processing";
import Results from "./components/Results";
import Method from "./components/Method";
import Footer from "./components/Footer";
import { ApiError, analyze, getMe, getMeta, getSample, logout } from "./lib/api";
import {
  clearSessionToken,
  consumeAuthFragment,
  getSessionToken,
  githubConnectUrl,
  setSessionToken,
} from "./lib/session";
import type { AnalysisResult, GitHubUser } from "./lib/types";

export default function App() {
  const reduce = useReducedMotion();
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
  const resultsRef = useRef<HTMLDivElement>(null);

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
    const { token, error: redirectError } = consumeAuthFragment();
    if (token) setSessionToken(token);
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
            document.getElementById("intake")?.scrollIntoView({
              behavior: reduce ? "auto" : "smooth",
              block: "start",
            });
          }, 120);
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
    void logout().catch(() => undefined);
  }

  function scrollToResults() {
    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    }, 80);
  }

  async function handleAnalyze(file: File, repos: string[]) {
    if (authRequired && !user) {
      setError("Connect GitHub so Jobyn can verify that you own the repositories you submit.");
      return;
    }
    setError(null);
    setLoading(true);
    setStage(0);
    const timer = window.setInterval(() => {
      setStage((current) => Math.min(current + 1, 3));
    }, 1700);
    try {
      const data = await analyze(file, repos);
      setResult(data);
      scrollToResults();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionToken();
        setUser(null);
        setAuthError("Your GitHub connection expired. Reconnect GitHub to continue.");
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong while analysing.");
    } finally {
      window.clearInterval(timer);
      setLoading(false);
      setStage(0);
    }
  }

  async function handleSample() {
    setError(null);
    setSampleLoading(true);
    try {
      const data = await getSample();
      setResult(data);
      scrollToResults();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the sample analysis.");
    } finally {
      setSampleLoading(false);
    }
  }

  return (
    <div id="top" className="min-h-screen">
      <Header
        onSample={handleSample}
        sampleLoading={sampleLoading}
        user={user}
        authLoading={authLoading}
        authRequired={authRequired}
        oauthEnabled={oauthEnabled}
        onConnect={handleConnect}
        onLogout={handleLogout}
      />
      <main>
        <Hero onSample={handleSample} sampleLoading={sampleLoading} />
        <IntakeForm
          onSubmit={handleAnalyze}
          onSample={handleSample}
          loading={loading}
          sampleLoading={sampleLoading}
          error={error || authError}
          user={user}
          authLoading={authLoading}
          authRequired={authRequired}
          oauthEnabled={oauthEnabled}
          onConnect={handleConnect}
        />
        {loading ? <Processing stage={stage} /> : null}
        {result && !loading ? (
          <div ref={resultsRef} className="scroll-mt-20">
            <Results result={result} />
          </div>
        ) : null}
        <Method />
      </main>
      <Footer />
    </div>
  );
}
