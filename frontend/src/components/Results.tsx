import { useReducedMotion } from "framer-motion";
import { useState } from "react";
import { AlertTriangle, ExternalLink } from "lucide-react";
import type { AnalysisResult } from "../lib/types";
import { formatBytes, formatDate } from "../lib/format";
import SkillDNA from "./SkillDNA";
import ClaimEvidence, { type Filter as ClaimFilter } from "./ClaimEvidence";
import { Donut, VerdictBar } from "./charts";

export default function Results({ result }: { result: AnalysisResult }) {
  const reduce = useReducedMotion();
  const [claimFilter, setClaimFilter] = useState<ClaimFilter>("all");
  const demonstrated = result.skills.filter((skill) => skill.demonstrated).length;
  const claimedOnly = result.skills.filter((skill) => skill.claimed && !skill.demonstrated).length;
  const files = result.repositories.reduce((sum, repo) => sum + repo.files_inspected, 0);

  const counts = {
    supported: result.claims.filter((claim) => claim.classification === "supported").length,
    partial: result.claims.filter((claim) => claim.classification === "partial").length,
    insufficient: result.claims.filter((claim) => claim.classification === "insufficient").length,
    contradicted: result.claims.filter((claim) => claim.classification === "contradicted").length,
  };
  const covered = counts.supported + counts.partial;
  const totalClaims = result.claims.length;
  const warnings = result.warnings.filter((warning) => !warning.startsWith("Sample analysis:"));

  function filterClaims(label: string) {
    const next = label as ClaimFilter;
    const clearing = claimFilter === next;
    setClaimFilter(clearing ? "all" : next);
    if (clearing) return;
    window.setTimeout(() => {
      document.getElementById("claims")?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    }, 80);
  }

  return (
    <section id="results" className="scroll-mt-20 border-t border-line bg-surface/50">
      <div className="shell py-16 lg:py-24">
        {result.is_sample ? (
          <div className="mb-9 flex flex-wrap items-center gap-3 rounded-xl border border-signal-deep/25 bg-signal/20 px-4 py-3">
            <span className="chip border-signal-deep/30 bg-surface/60 text-signal-deep">Sample</span>
            <p className="text-[15.5px] leading-relaxed text-muted">
              Bundled demo repository. No personal data.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="section-number">Results</p>
            <h2 className="editorial mt-4 text-[clamp(2.6rem,4.6vw,3.8rem)] leading-[0.95]">
              Your evidence report.
            </h2>
          </div>
          <div className="min-w-0 sm:text-right">
            <p className="text-[14px] font-medium text-muted">Résumé</p>
            <p className="mt-1 max-w-[280px] truncate font-mono text-[14px] text-ink">{result.resume.filename}</p>
            <p className="mt-1 text-[14px] text-muted">{formatDate(result.generated_at)}</p>
          </div>
        </div>

        <div className="mt-12 border-y border-line">
          <div className="grid divide-y divide-line lg:grid-cols-[1fr_1.18fr_1fr] lg:divide-x lg:divide-y-0">
            <div className="flex flex-col items-center justify-center gap-6 px-2 py-10 text-center sm:py-12 lg:px-8">
              <Donut value={covered} total={totalClaims} color="#2C6B4C" sub="claims" size={220} />
              <div>
                <p className="text-[13.5px] font-semibold text-muted">Claims with evidence</p>
                <p className="display mt-1 text-[36px] leading-none tracking-[-0.03em]">
                  {covered}
                  <span className="text-[22px] text-muted">/{totalClaims}</span>
                </p>
                <p className="mt-2 text-[14px] text-muted">
                  {counts.supported} supported · {counts.partial} partial
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-center px-2 py-10 sm:py-12 lg:px-10">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13.5px] font-semibold text-muted">Verdict split</p>
                <span className="text-[13px] text-muted">{totalClaims} claims</span>
              </div>
              <VerdictBar
                active={claimFilter}
                onSelect={filterClaims}
                segments={[
                  { label: "supported", title: "Supported", value: counts.supported, color: "#2C6B4C" },
                  { label: "partial", title: "Partial", value: counts.partial, color: "#8A5A0F" },
                  { label: "insufficient", title: "Insufficient", value: counts.insufficient, color: "#6B685D" },
                  { label: "contradicted", title: "Contradicted", value: counts.contradicted, color: "#A23A29" },
                ]}
              />
            </div>

            <div className="flex flex-col items-center justify-center gap-6 px-2 py-10 text-center sm:py-12 lg:px-8">
              <Donut
                value={demonstrated}
                total={result.skills.length}
                color="#6F8A00"
                sub="skills"
                size={220}
              />
              <div>
                <p className="text-[13.5px] font-semibold text-muted">Skills demonstrated</p>
                <p className="display mt-1 text-[36px] leading-none tracking-[-0.03em]">
                  {demonstrated}
                  <span className="text-[22px] text-muted">/{result.skills.length}</span>
                </p>
                <p className="mt-2 text-[14px] text-muted">
                  {claimedOnly > 0
                    ? `${claimedOnly} not found in code.`
                    : "Every detected skill appears in source."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {warnings.length ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-partial/25 bg-partial/[0.05] px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-partial" aria-hidden="true" />
            <p className="text-[14.5px] leading-relaxed text-muted">{warnings.join(" ")}</p>
          </div>
        ) : null}

        <div className="mt-16">
          <SkillDNA skills={result.skills} />
        </div>

        <div className="mt-16">
          <ClaimEvidence claims={result.claims} filter={claimFilter} onFilterChange={setClaimFilter} />
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-t border-line pt-6">
          <div className="flex flex-wrap items-center gap-2.5">
            {result.repositories.map((repo) => (
              <a
                key={repo.url}
                href={repo.url}
                target="_blank"
                rel="noreferrer noopener"
                className="chip border-line bg-surface text-muted transition-colors hover:border-ink/30 hover:text-ink"
                title={`${repo.files_inspected} files · ${formatBytes(repo.bytes_inspected)} inspected`}
              >
                {repo.owner}/{repo.name}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
            <span className="text-[13.5px] text-muted">
              {files} files inspected
            </span>
          </div>
        </div>

        <p className="mt-4 max-w-3xl text-[14px] leading-relaxed text-muted">
          Assessments of the supplied materials, not hiring decisions. Open the linked source
          before drawing conclusions.
        </p>
      </div>
    </section>
  );
}
