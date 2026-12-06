import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ChevronDown, ExternalLink } from "lucide-react";
import type { ClaimAssessment, ClaimLabel } from "../lib/types";
import { BASIS, LABELS } from "../lib/format";

type Filter = ClaimLabel | "all";

export type { Filter };

const FILTERS: { key: Filter; title: string }[] = [
  { key: "all", title: "All" },
  { key: "supported", title: "Supported" },
  { key: "partial", title: "Partial" },
  { key: "insufficient", title: "Insufficient" },
  { key: "contradicted", title: "Contradicted" },
];

export default function ClaimEvidence({
  claims,
  filter: controlledFilter,
  onFilterChange,
}: {
  claims: ClaimAssessment[];
  filter?: Filter;
  onFilterChange?: (filter: Filter) => void;
}) {
  const reduce = useReducedMotion();
  const [internalFilter, setInternalFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const filter = controlledFilter ?? internalFilter;

  function setFilter(next: Filter) {
    onFilterChange?.(next);
    if (controlledFilter === undefined) setInternalFilter(next);
  }

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: claims.length,
      supported: 0,
      partial: 0,
      insufficient: 0,
      contradicted: 0,
    };
    for (const claim of claims) base[claim.classification] += 1;
    return base;
  }, [claims]);

  const visible = useMemo(
    () => claims.filter((claim) => filter === "all" || claim.classification === filter),
    [claims, filter],
  );

  return (
    <div id="claims" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-5">
        <div>
          <p className="section-number">Claims</p>
          <h3 className="editorial mt-3 text-[clamp(2rem,3.2vw,2.8rem)] leading-none">
            Claim by claim.
          </h3>
        </div>
        <p className="max-w-[300px] text-[14.5px] leading-relaxed text-muted">
          Open a claim to see the source receipt.
        </p>
      </div>

      <div
        className="mt-5 flex flex-wrap gap-1 rounded-xl border border-line bg-paper/50 p-1.5"
        role="tablist"
        aria-label="Filter claims by verdict"
      >
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[14.5px] font-medium transition-colors ${
                active ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"
              }`}
            >
              {item.title}
              <span className="text-muted">{counts[item.key]}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="py-12 text-center text-[15.5px] text-muted">No claims in this category.</p>
      ) : (
        <div className="mt-3">
          {visible.map((claim, index) => {
            const originalIndex = claims.indexOf(claim);
            const open = expanded === originalIndex;
            const label = LABELS[claim.classification];
            const confidence = claim.confidence ?? null;
            return (
              <article key={`${claim.claim}-${originalIndex}`} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : originalIndex)}
                  aria-expanded={open}
                  aria-controls={`claim-panel-${originalIndex}`}
                  className="grid w-full grid-cols-[28px_1fr_24px] items-start gap-3 py-5 text-left transition-colors hover:bg-paper/40"
                >
                  <span className="mt-0.5 text-[13px] font-medium text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="text-pretty text-[16.5px] leading-snug text-ink">{claim.claim}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      <span className={`chip ${label.tone}`}>{label.title}</span>
                      <span className="max-w-[260px] truncate font-mono text-[13.5px] text-muted">
                        {claim.file_path ?? "no matching file"}
                      </span>
                    </div>
                  </div>
                  <motion.span
                    animate={{ rotate: open ? 180 : 0 }}
                    transition={{ duration: reduce ? 0 : 0.2 }}
                    className="mt-0.5 text-muted"
                    aria-hidden="true"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </motion.span>
                </button>

                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      id={`claim-panel-${originalIndex}`}
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="pb-7 pl-10 pr-1 sm:pr-6">
                        <p className="text-[15.5px] leading-relaxed text-muted">{claim.explanation}</p>

                        {claim.evidence.length ? (
                          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                            {claim.evidence.slice(0, 2).map((ref, refIndex) => (
                              <div
                                key={`${ref.path}-${refIndex}`}
                                className="min-w-0 rounded-lg border border-line bg-paper/40 px-3.5 py-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="min-w-0 truncate font-mono text-[13.5px] text-ink">
                                    {ref.path}
                                    {ref.line_start ? <span className="text-muted"> : {ref.line_start}</span> : null}
                                  </p>
                                  {ref.url ? (
                                    <a
                                      href={ref.url}
                                      target="_blank"
                                      rel="noreferrer noopener"
                                      className="shrink-0 text-muted transition-colors hover:text-signal-deep"
                                      aria-label={`Open ${ref.path} on GitHub`}
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    </a>
                                  ) : null}
                                </div>
                                <p className="mt-1.5 line-clamp-2 break-words font-mono text-[13px] leading-relaxed text-muted">
                                  {ref.snippet}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">
                            No repository excerpt addressed this claim. That is a gap in the supplied
                            evidence, not proof of dishonesty.
                          </p>
                        )}

                        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line/70 pt-3.5">
                          <span className="flex items-center gap-2 text-[14px] text-muted">
                            Confidence
                            <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-paper2">
                              <span
                                className="absolute inset-y-0 left-0 rounded-full bg-ink"
                                style={{ width: `${Math.round((confidence ?? 0) * 100)}%` }}
                              />
                            </span>
                            <span className="text-ink">
                              {confidence !== null ? `${Math.round(confidence * 100)}%` : "n/a"}
                            </span>
                          </span>
                          <span className="text-[14px] text-muted">
                            {BASIS[claim.basis].title}
                          </span>
                        </div>

                        {(claim.classification === "insufficient" ||
                          claim.classification === "contradicted") && (
                          <p className="mt-4 flex items-start gap-2.5 border-l-2 border-partial/50 bg-partial/[0.04] px-3.5 py-2.5 text-[14px] leading-relaxed text-muted">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-partial" aria-hidden="true" />
                            Missing evidence is not proof of dishonesty.
                          </p>
                        )}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
