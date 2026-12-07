import { ArrowLeft, ArrowUpRight, Loader2, Mail } from "lucide-react";
import Logo from "../Logo";
import IntakeForm from "../IntakeForm";
import Processing from "../Processing";
import Results from "../Results";
import AnimatedButton from "../ui/animated-button";
import { Button } from "../ui/button";
import type { AnalysisResult, GitHubUser } from "../../lib/types";

interface WorkspacePageProps {
  result: AnalysisResult | null;
  loading: boolean;
  stage: number;
  error: string | null;
  sampleLoading: boolean;
  user: GitHubUser | null;
  authLoading: boolean;
  authRequired: boolean;
  oauthEnabled: boolean;
  onAnalyze: (file: File, repos: string[]) => void;
  onSample: () => void;
  onConnect: () => void;
  onLogout: () => void;
  onStartOwn: () => void;
  onHome: () => void;
  overlayOpen: boolean;
  overlayError: string | null;
  canRetryAnalysis: boolean;
  onDismissAnalysis: () => void;
  onRetryAnalysis: () => void;
}

export default function WorkspacePage({
  result,
  loading,
  stage,
  error,
  sampleLoading,
  user,
  authLoading,
  authRequired,
  oauthEnabled,
  onAnalyze,
  onSample,
  onConnect,
  onLogout,
  onStartOwn,
  onHome,
  overlayOpen,
  overlayError,
  canRetryAnalysis,
  onDismissAnalysis,
  onRetryAnalysis,
}: WorkspacePageProps) {
  const sample = result?.is_sample ? result : null;

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-md">
        <div className="h-0.5 bg-signal" aria-hidden="true" />
        <div className="shell-wide flex h-[72px] items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo markClassName="h-[27px]" textClassName="text-[21px]" href="/" onClick={onHome} label="Back to jobyn.ai" />
            <span className="hidden h-4 w-px bg-ink/15 sm:block" aria-hidden="true" />
            <span className="hidden text-[13.5px] font-medium text-muted sm:block">
              Evidence check
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {sample ? (
              <AnimatedButton tone="signal" size="sm" onClick={onStartOwn}>
                <span className="hidden sm:inline">Check my résumé</span>
                <span className="sm:hidden">Check résumé</span>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </AnimatedButton>
            ) : null}

            <span className={sample ? "hidden sm:inline-flex" : "inline-flex"}>
              {authLoading ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-[13.5px] text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span className="hidden sm:inline">Checking</span>
                </span>
              ) : user ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-verified/30 bg-verified/[0.06] py-1.5 pl-1.5 pr-3">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt=""
                      width={24}
                      height={24}
                      className="h-6 w-6 rounded-full border border-line"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-paper">
                      {user.login.slice(0, 1)}
                    </span>
                  )}
                  <span className="text-[13.5px] font-medium text-verified">
                    @{user.login}
                  </span>
                </span>
              ) : null}
            </span>

            <Button
              variant="outline"
              size="sm"
              onClick={onHome}
              aria-label="Back to home"
              className="hidden sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {sample ? (
          <>
            <h1 className="sr-only">Sample evidence report</h1>
            <Results result={sample} />

            <section className="relative overflow-hidden bg-ink text-paper">
              <div className="pointer-events-none absolute inset-0 dark-grid opacity-50" aria-hidden="true" />
              <div className="shell-wide relative flex flex-col gap-6 py-12 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[13.5px] font-semibold text-signal">Your turn</p>
                  <h2 className="mt-2 text-[clamp(1.9rem,3.2vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.04em]">
                    Check your own résumé.
                  </h2>
                  <p className="mt-2 max-w-[520px] text-[15.5px] leading-relaxed text-paper/60">
                    One résumé, up to five public repositories. Read-only GitHub access, and
                    nothing is stored.
                  </p>
                </div>
                <AnimatedButton tone="signal" size="lg" onClick={onStartOwn} className="shrink-0">
                  Check my résumé
                  <ArrowUpRight
                    className="h-[18px] w-[18px] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </AnimatedButton>
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="workspace-top border-b border-line">
              <div className="shell-wide py-9 sm:py-12">
                <div className="mx-auto max-w-[980px]">
                  <p className="text-[13.5px] font-semibold text-signal-deep">Workspace</p>
                  <h1 className="editorial mt-3 text-[clamp(2.8rem,5.4vw,4.6rem)] leading-[0.9]">
                    Check your résumé.
                  </h1>
                  <p className="mt-3 max-w-[520px] text-[17px] leading-relaxed text-muted">
                    One résumé. Up to five public repositories. A source behind every claim.
                  </p>
                </div>
              </div>
            </section>

            <IntakeForm
              onSubmit={onAnalyze}
              onSample={onSample}
              loading={loading}
              sampleLoading={sampleLoading}
              error={error}
              user={user}
              authLoading={authLoading}
              authRequired={authRequired}
              oauthEnabled={oauthEnabled}
              onConnect={onConnect}
              onDisconnect={onLogout}
            />

            {result && !loading ? (
              <div id="report" className="scroll-mt-24">
                <Results result={result} />
              </div>
            ) : null}
          </>
        )}

        <footer className="border-t border-line bg-paper">
          <div className="shell-wide flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[14px] text-muted">© 2026 Designed and Developed by Pranav</p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onHome}
                className="text-[14px] text-muted transition-colors hover:text-ink"
              >
                Back to jobyn.ai
              </button>
              <a
                href="mailto:pranavp4.work@gmail.com"
                className="inline-flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
              >
                <Mail className="h-3 w-3" aria-hidden="true" />
                pranavp4.work@gmail.com
              </a>
              <a
                href="https://pranavp-portfolio.vercel.app/"
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
              >
                Portfolio
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href="https://www.linkedin.com/in/patil04"
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
              >
                LinkedIn
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </main>

      <Processing
        open={overlayOpen}
        loading={loading}
        stage={stage}
        error={overlayError}
        canRetry={canRetryAnalysis}
        onDismiss={onDismissAnalysis}
        onRetry={onRetryAnalysis}
      />
    </div>
  );
}
