import { useRef, useState } from "react";
import { AlertTriangle, Check, FileText, Github, Loader2, Plus, Upload, X } from "lucide-react";
import { formatBytes, isGithubUrl } from "../lib/format";
import type { GitHubUser } from "../lib/types";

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
}: IntakeFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [repos, setRepos] = useState<string[]>([""]);
  const [touched, setTouched] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validRepos = repos.map((r) => r.trim()).filter(Boolean);
  const repoInvalid = repos.map((r) => r.trim().length > 0 && !isGithubUrl(r));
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
      setFileError("Use a PDF, plain-text or Markdown resume.");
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

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit || !file) return;
    onSubmit(file, validRepos);
  }

  return (
    <section id="intake" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="section-number">Intake</p>
            <h2 className="display mt-4 text-4xl leading-[1.02] text-balance sm:text-5xl">
              Bring the claim.
              <br />
              Bring the code.
            </h2>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-muted">
              Upload a resume and up to five public GitHub repositories you own. Jobyn reads both,
              then connects each technical claim to the files that can support it.
            </p>
            <div className="mt-7 space-y-2 border-t border-line pt-5">
              {[
                "PDF, TXT or Markdown · up to 4 MB",
                "Public repositories you own or collaborate on",
                "Content treated as untrusted data",
              ].map((line) => (
                <p key={line} className="font-mono text-[10px] uppercase tracking-[0.13em] text-muted">
                  {line}
                </p>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="panel p-5 sm:p-7 lg:col-span-8" noValidate>
            {authRequired && !user ? (
              <div className="mb-7 flex flex-col gap-4 border border-line bg-ink/[0.025] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Github className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <p className="eyebrow">GitHub verification</p>
                    <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-muted">
                      Connect the GitHub account that owns or collaborates on these repositories.
                      Jobyn checks push access before reading any code.
                    </p>
                  </div>
                </div>
                {oauthEnabled ? (
                  <button
                    type="button"
                    onClick={onConnect}
                    disabled={authLoading}
                    className="btn-primary shrink-0 !px-4 !py-2.5"
                  >
                    {authLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Github className="h-4 w-4" aria-hidden="true" />
                    )}
                    Connect GitHub
                  </button>
                ) : (
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-contradicted">
                    Sign-in not configured
                  </span>
                )}
              </div>
            ) : user ? (
              <div className="mb-7 flex items-center gap-2 border-b border-line pb-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                <Check className="h-3.5 w-3.5 text-verified" aria-hidden="true" />
                Connected as @{user.login} · repository access verified
              </div>
            ) : null}

            <div className="border-b border-line pb-7">
              <label htmlFor="resume" className="eyebrow">
                Resume
              </label>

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
                className={`mt-4 flex flex-col items-start justify-between gap-4 rounded-lg border border-dashed px-5 py-6 transition-colors sm:flex-row sm:items-center ${
                  drag ? "border-accent bg-accent/[0.04]" : "border-line hover:border-ink/40"
                }`}
              >
                <div className="flex items-start gap-4">
                  <span className="mt-0.5 flex h-9 w-9 items-center justify-center border border-line">
                    <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[14px] font-medium">
                      {file ? file.name : "Drop a resume here, or choose a file"}
                    </p>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      {file ? formatBytes(file.size) : "PDF · TXT · MD"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {file ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted hover:text-contradicted"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                    </button>
                  ) : null}
                  <button type="button" onClick={() => inputRef.current?.click()} className="btn-ghost !px-4 !py-2">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Choose file
                  </button>
                </div>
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
                <p className="mt-3 flex items-center gap-2 text-[12px] text-contradicted">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> {fileError}
                </p>
              ) : null}
            </div>

            <div className="border-b border-line py-7">
              <div className="flex items-baseline justify-between gap-4">
                <span className="eyebrow">Public repositories</span>
                <span className="font-mono text-[10px] text-muted">
                  {validRepos.length}/{MAX_REPOS}
                </span>
              </div>
              <div className="mt-4 space-y-4">
                {repos.map((repo, index) => (
                  <div key={index}>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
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
                        className="field"
                        spellCheck={false}
                      />
                      {repos.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setRepos(repos.filter((_, i) => i !== index))}
                          aria-label={`Remove repository ${index + 1}`}
                          className="p-1 text-muted transition-colors hover:text-contradicted"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                    {touched && repoInvalid[index] ? (
                      <p className="ml-7 mt-1.5 text-[11.5px] text-contradicted">
                        Enter a public GitHub repository URL, e.g. https://github.com/owner/repo
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
              {repos.length < MAX_REPOS ? (
                <button
                  type="button"
                  onClick={() => setRepos([...repos, ""])}
                  className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add repository
                </button>
              ) : null}
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-6 border-l-2 border-contradicted bg-contradicted/[0.05] px-4 py-3 text-[13px] leading-relaxed text-contradicted"
              >
                {error}
              </div>
            ) : null}

            <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-sm text-[11.5px] leading-relaxed text-muted">
                {authRequired && !user
                  ? "Connect GitHub above to verify repository ownership before running an analysis."
                  : "Resume text is processed in memory for this request. Repository content is never executed."}
              </p>
              <button type="submit" disabled={!canSubmit} className="btn-primary min-w-[190px]">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Analysing
                  </>
                ) : (
                  "Run evidence analysis"
                )}
              </button>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <button
                type="button"
                onClick={onSample}
                disabled={sampleLoading}
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
              >
                {sampleLoading ? "Loading sample…" : "No files handy? Open the bundled sample →"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
