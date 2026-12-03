import { Github, Loader2, LogOut } from "lucide-react";
import type { GitHubUser } from "../lib/types";

interface HeaderProps {
  onSample: () => void;
  sampleLoading: boolean;
  user: GitHubUser | null;
  authLoading: boolean;
  authRequired: boolean;
  oauthEnabled: boolean;
  onConnect: () => void;
  onLogout: () => void;
}

export default function Header({
  onSample,
  sampleLoading,
  user,
  authLoading,
  authRequired,
  oauthEnabled,
  onConnect,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#top" className="group flex shrink-0 items-baseline gap-2.5">
          <span className="font-display text-[22px] leading-none tracking-tight">jobyn</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">V2</span>
          <span className="mb-[3px] h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          <a href="#intake" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-ink">
            Analyse
          </a>
          <a href="#method" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-ink">
            Method
          </a>
        </nav>

        <div className="flex items-center gap-3 sm:gap-5">
          {oauthEnabled && (authRequired || user) ? (
            authLoading ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span className="hidden sm:inline">Checking GitHub</span>
              </span>
            ) : user ? (
              <div className="flex items-center gap-2.5">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt=""
                    width={26}
                    height={26}
                    className="h-[26px] w-[26px] rounded-full border border-line"
                  />
                ) : (
                  <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full border border-line font-mono text-[10px] uppercase">
                    {user.login.slice(0, 1)}
                  </span>
                )}
                <span className="hidden font-mono text-[10px] tracking-[0.08em] text-muted sm:inline">
                  @{user.login}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-contradicted"
                  aria-label="Disconnect GitHub"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden lg:inline">Disconnect</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onConnect}
                className="inline-flex items-center gap-1.5 border border-ink px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors hover:bg-ink hover:text-paper"
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Connect GitHub</span>
                <span className="sm:hidden">GitHub</span>
              </button>
            )
          ) : null}

          <button
            type="button"
            onClick={onSample}
            disabled={sampleLoading}
            className="inline-flex shrink-0 items-center gap-2 border-b border-ink/30 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
          >
            {sampleLoading ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : null}
            Sample
          </button>
        </div>
      </div>
    </header>
  );
}
