import { AlertTriangle, ExternalLink } from "lucide-react";
import type { AnalysisResult } from "../lib/types";
import { formatBytes, formatDate } from "../lib/format";
import SkillDNA from "./SkillDNA";
import ClaimEvidence from "./ClaimEvidence";

export default function Results({ result }: { result: AnalysisResult }) {
  const demonstrated = result.skills.filter((skill) => skill.demonstrated).length;
  const files = result.repositories.reduce((sum, repo) => sum + repo.files_inspected, 0);
  const bytes = result.repositories.reduce((sum, repo) => sum + repo.bytes_inspected, 0);
  const trained = result.engine.classifier_training === "ready";

  const stats = [
    { label: "Demonstrated skills", value: demonstrated },
    { label: "Claims assessed", value: result.claims.length },
    { label: result.repositories.length === 1 ? "Repository" : "Repositories", value: result.repositories.length },
    { label: "Files inspected", value: files },
  ];

  return (
    <section id="results" className="border-t border-line">
      <div className="mx-auto max-w-[1180px] px-5 py-14 sm:px-8 lg:py-16">
        {result.is_sample ? (
          <div className="mb-8 border-l-2 border-accent bg-accent/[0.05] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">Sample analysis</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Computed by the same engine from a bundled demo repository. It is not a real
              candidate and contains no personal data.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Analysis ledger</p>
            <h2 className="display mt-3 max-w-2xl text-4xl leading-[1.02] text-balance sm:text-5xl">
              The evidence, laid out.
            </h2>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">Resume</p>
            <p className="mt-1 max-w-[260px] truncate font-mono text-[11px] text-ink">{result.resume.filename}</p>
            <p className="mt-1 font-mono text-[10px] text-muted">{formatDate(result.generated_at)}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-y border-line py-6 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label}>
              <p className="font-display text-4xl leading-none">{stat.value}</p>
              <p className="eyebrow mt-2">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-x-8 gap-y-4 border-b border-line pb-6 sm:grid-cols-2 lg:grid-cols-4">
          <Provenance label="Classifier" value={result.engine.classifier} note={trained ? "trained ONNX" : "training pending"} />
          <Provenance label="Retrieval" value={result.engine.retrieval} note="TF-IDF cosine" />
          <Provenance
            label="Explanation layer"
            value={result.engine.llm === "disabled" ? "Off" : result.engine.llm}
            note={result.engine.llm === "disabled" ? "deterministic explanations" : "OpenRouter"}
          />
          <Provenance label="Repository bytes" value={formatBytes(bytes)} note={`${result.resume.characters.toLocaleString()} resume chars`} />
        </div>

        {result.warnings.length ? (
          <div className="mt-6 border-l-2 border-partial/60 bg-partial/[0.04] px-4 py-3">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-partial">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Notes
            </p>
            <ul className="mt-2 space-y-1.5">
              {result.warnings.map((warning) => (
                <li key={warning} className="text-[12px] leading-relaxed text-muted">
                  {warning}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {result.repositories.length ? (
          <div className="mt-8">
            <p className="eyebrow border-b border-line pb-2">Repositories inspected</p>
            <ul>
              {result.repositories.map((repo) => (
                <li
                  key={repo.url}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line/70 py-3"
                >
                  <a
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-w-0 items-center gap-1.5 break-all font-mono text-[11.5px] text-ink hover:text-accent"
                  >
                    {repo.owner}/{repo.name}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                    {repo.files_inspected} files · {formatBytes(repo.bytes_inspected)}
                    {repo.skipped_files ? ` · ${repo.skipped_files} skipped` : ""}
                    {repo.error ? ` · ${repo.error}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-14">
          <SkillDNA skills={result.skills} />
        </div>

        <div className="mt-16">
          <ClaimEvidence claims={result.claims} />
        </div>

        <p className="mt-12 border-t border-line pt-5 text-[11px] leading-relaxed text-muted">
          These are evidence assessments about the supplied materials, not hiring decisions,
          proficiency ratings or accusations. Inspect the linked source before drawing any
          conclusion about a person.
        </p>
      </div>
    </section>
  );
}

function Provenance({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-1 break-words font-mono text-[11px] text-ink">{value}</p>
      <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">{note}</p>
    </div>
  );
}
