import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  FileText,
  Github,
  Loader2,
  Lock,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { formatBytes, isGithubUrl } from "../lib/format";
import type { GitHubUser } from "../lib/types";
import AnimatedButton from "./ui/animated-button";
import { Button } from "./ui/button";

interface IntakeFormProps {
  onSubmit: (file: File, repos: string[]) => void;
  onSample: () => void;
  loading: boolean;
  sampleLoading: boolean;
  error: string | null;
  user: GitHubUser | null;
  authLoading: boolean;
  authRequired: boolean;
  oauthEnabled: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

const MAX_BYTES = 4_000_000;
const MAX_REPOS = 5;
const ALLOWED = [".pdf", ".txt", ".md"];

export default function IntakeForm({
  onSubmit,
  onSample,
  loading,
  sampleLoading,
  error,
  user,
  authLoading,
  authRequired,
  oauthEnabled,
  onConnect,
  onDisconnect,
}: IntakeFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [repos, setRepos] = useState<string[]>([""]);
  const [touched, setTouched] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validRepos = repos.map((repo) => repo.trim()).filter(Boolean);
  const repoInvalid = repos.map((repo) => repo.trim().length > 0 && !isGithubUrl(repo));
  const canSubmit =
    !!file &&
    validRepos.length > 0 &&
    validRepos.every(isGithubUrl) &&
    !loading &&
    !authLoading &&
    (!authRequired || !!user);

  function pickFile(candidate: File | undefined) {
    if (!candidate) return;
    const lower = candidate.name.toLowerCase();
    if (!ALLOWED.some((ext) => lower.endsWith(ext))) {
      setFileError("Use a PDF, plain-text or Markdown résumé.");
      setFile(null);
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setFileError("That file is larger than the 4 MB limit.");
      setFile(null);
      return;
    }
    setFileError(null);
    setFile(candidate);
  }

  function removeFile() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit || !file) return;
    onSubmit(file, validRepos);
  }

  const githubTitle = authLoading
    ? "Checking GitHub…"
    : user
      ? `Connected as @${user.login}`
      : authRequired
        ? "Connect GitHub"
        : "GitHub connection";
  const githubHint = user
    ? "Read-only · public repositories only"
    : authRequired
      ? "Required to confirm repository ownership"
      : "Optional · public repositories only";

  return (
    <section id="intake" className="scroll-mt-24">
      <div className="shell-wide pb-16 pt-10 sm:pt-12 lg:pb-24">
        <form onSubmit={handleSubmit} className="mx-auto max-w-[980px]" noValidate>
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface/70 px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-paper">
                <Github className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold leading-tight">{githubTitle}</p>
                <p className="mt-0.5 text-[13px] text-muted">{githubHint}</p>
              </div>
            </div>

            <div className="shrink-0">
              {authLoading ? (
                <span className="inline-flex items-center gap-2 text-[13px] text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Checking
                </span>
              ) : user ? (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="btn-quiet"
                >
                  Disconnect
                </button>
              ) : oauthEnabled ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onConnect}
                  className="w-full sm:w-auto"
                >
                  <Github className="h-4 w-4" aria-hidden="true" />
                  Connect
                </Button>
              ) : (
                <span className="text-[13px] text-muted">Sign-in unavailable</span>
              )}
            </div>
          </div>

          <div className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-baseline gap-3">
                <span className="text-[13px] font-semibold text-signal-deep">01</span>
                <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Résumé</h2>
              </div>
              <span className="text-[13px] text-muted">PDF · TXT · MD</span>
            </div>

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDrag(false);
                pickFile(event.dataTransfer.files?.[0]);
              }}
              className={`mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-colors ${
                drag ? "border-signal-deep bg-signal/15" : "border-line bg-surface/40 hover:border-ink/30"
              }`}
            >
              {file ? (
                <>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-signal/30 text-signal-deep">
                    <FileText className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-4 max-w-full truncate text-[18px] font-semibold">{file.name}</p>
                  <p className="mt-1 text-[14px] text-muted">{formatBytes(file.size)}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => inputRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      Replace
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={removeFile}>
                      <X className="h-4 w-4" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-signal/25 text-signal-deep">
                    <Upload className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-[19px] font-semibold">Drop your résumé here</p>
                  <p className="mt-1 text-[14px] text-muted">or choose a file · 4 MB max</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => inputRef.current?.click()}
                    className="mt-5"
                  >
                    Choose file
                  </Button>
                </>
              )}
              <label htmlFor="resume" className="sr-only">
                Résumé file
              </label>
              <input
                id="resume"
                ref={inputRef}
                type="file"
                accept=".pdf,.txt,.md,text/plain,application/pdf"
                className="sr-only"
                onChange={(event) => pickFile(event.target.files?.[0])}
              />
            </div>

            {fileError ? (
              <p className="mt-3 flex items-center gap-2 text-[15px] text-contradicted">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {fileError}
              </p>
            ) : null}
          </div>

          <div className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-baseline gap-3">
                <span className="text-[13px] font-semibold text-signal-deep">02</span>
                <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Repositories</h2>
              </div>
              <span className="text-[13px] text-muted">
                {validRepos.length}/{MAX_REPOS}
              </span>
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              Public repos you own. Add the ones that back your claims.
            </p>

            <div className="mt-4 space-y-2.5">
              {repos.map((repo, index) => (
                <div key={index}>
                  <div className="flex items-center gap-2.5">
                    <Github className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <input
                      value={repo}
                      onChange={(event) => {
                        const next = [...repos];
                        next[index] = event.target.value;
                        setRepos(next);
                      }}
                      onBlur={() => setTouched(true)}
                      placeholder="https://github.com/owner/repository"
                      aria-label={`Repository URL ${index + 1}`}
                      aria-invalid={touched && repoInvalid[index]}
                      className="field font-mono text-[14.5px]"
                      spellCheck={false}
                      inputMode="url"
                    />
                    {repos.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setRepos(repos.filter((_, i) => i !== index))}
                        aria-label={`Remove repository ${index + 1}`}
                        className="rounded-md p-2 text-muted transition-colors hover:bg-paper2 hover:text-contradicted"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  {touched && repoInvalid[index] ? (
                    <p className="ml-6 mt-1.5 text-[14px] text-contradicted">
                      Enter a public GitHub URL, e.g. https://github.com/owner/repo
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              {repos.length < MAX_REPOS ? (
                <button type="button" onClick={() => setRepos([...repos, ""])} className="btn-quiet">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add repository
                </button>
              ) : (
                <span />
              )}
              <span className="text-[13px] text-muted">Public only</span>
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-5 border-l-2 border-contradicted bg-contradicted/[0.05] px-4 py-3 text-[15.5px] leading-relaxed text-contradicted"
            >
              {error}
            </div>
          ) : null}

          <div className="mt-12 border-t border-line pt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-[14px] leading-relaxed text-muted">
                <Lock className="h-4 w-4 shrink-0 text-signal-deep" aria-hidden="true" />
                {authRequired && !user
                  ? "Connect GitHub above to confirm repository ownership."
                  : "Read-only access. Résumé processed in memory."}
              </p>
              <AnimatedButton
                type="submit"
                size="lg"
                disabled={!canSubmit}
                className="w-full sm:w-auto sm:min-w-[230px]"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Analysing
                  </>
                ) : (
                  <>
                    Run the check
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </AnimatedButton>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <button
                type="button"
                onClick={onSample}
                disabled={sampleLoading}
                className="btn-quiet underline-offset-4 hover:underline"
              >
                {sampleLoading ? "Loading sample…" : "Just looking? Open a sample report"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
