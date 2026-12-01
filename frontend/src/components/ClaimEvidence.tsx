import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ChevronDown, ExternalLink, ShieldCheck } from "lucide-react";
import type { ClaimAssessment, ClaimLabel } from "../lib/types";
import { BASIS, LABELS } from "../lib/format";

type Filter = ClaimLabel | "all";

const FILTERS: { key: Filter; title: string }[] = [
  { key: "all", title: "All" },
  { key: "supported", title: "Supported" },
  { key: "partial", title: "Partial" },
  { key: "insufficient", title: "Insufficient" },
  { key: "contradicted", title: "Contradicted" },
];

function methodLabel(method: string): string {
  if (method.includes("heuristic")) return "Heuristic baseline · uncalibrated";
  if (method.includes("onnx")) return "Fine-tuned ONNX classifier";
  return method;
}

export default function ClaimEvidence({ claims }: { claims: ClaimAssessment[] }) {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<number | null>(0);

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
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-5">
        <div>
          <p className="section-number">Claim to evidence</p>
          <h2 className="display mt-3 text-4xl leading-none sm:text-5xl">Every claim keeps its receipt.</h2>
        </div>
        <p className="max-w-xs text-[12px] leading-relaxed text-muted">
          Labels come from the local classifier. The LLM, when enabled, only writes the
          explanation — it never assigns the classification.
        </p>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-line py-3" role="tablist" aria-label="Filter claims">
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.key)}
              className={`border-b-2 pb-1 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                active
                  ? "border-accent text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {item.title}
              <span className="ml-1.5 text-muted/70">{counts[item.key]}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-[13px] text-muted">No claims in this category.</p>
      ) : (
        <div>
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
                  className="grid w-full grid-cols-[28px_1fr] gap-4 py-5 text-left transition-colors hover:bg-ink/[0.015] sm:grid-cols-[36px_1fr_auto]"
                >
                  <span className="mt-1 font-mono text-[10px] text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="break-words text-pretty text-[14px] leading-relaxed text-ink">{claim.claim}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span className={`chip ${label.tone}`}>{label.title}</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                        {claim.file_path ?? "no matching file"}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted/70">
                        {BASIS[claim.basis].title}
                      </span>
                    </div>
                  </div>
                  <div className="col-start-2 flex items-center justify-between gap-4 sm:col-start-3 sm:justify-end">
                    {confidence !== null ? (
                      <span className="text-right">
                        <span className="block font-mono text-[11px] text-ink">
                          {(confidence * 100).toFixed(0)}%
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                          confidence
                        </span>
                      </span>
                    ) : null}
                    <motion.span
                      animate={{ rotate: open ? 180 : 0 }}
                      transition={{ duration: reduce ? 0 : 0.2 }}
                      className="text-muted"
                      aria-hidden="true"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </motion.span>
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      id={`claim-panel-${originalIndex}`}
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="grid min-w-0 gap-8 pb-8 pl-0 sm:grid-cols-12 sm:pl-12">
                        <div className="min-w-0 sm:col-span-7">
                          <p className="eyebrow border-b border-line pb-2">Why this assessment</p>
                          <p className="mt-3 break-words text-[13px] leading-relaxed text-muted">{claim.explanation}</p>

                          <div className="mt-5">
                            <p className="eyebrow border-b border-line pb-2">Retrieved evidence</p>
                            {claim.evidence.length ? (
                              <ul className="mt-1">
                                {claim.evidence.map((ref, refIndex) => (
                                  <li key={`${ref.path}-${refIndex}`} className="border-b border-line/70 py-3">
                                    <div className="flex min-w-0 items-start justify-between gap-3">
                                      <p className="min-w-0 break-all font-mono text-[11px] text-ink">
                                        {ref.path}
                                        {ref.line_start ? <span className="text-muted"> : {ref.line_start}</span> : null}
                                      </p>
                                      {ref.url ? (
                                        <a
                                          href={ref.url}
                                          target="_blank"
                                          rel="noreferrer noopener"
                                          className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted hover:text-accent"
                                        >
                                          Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                        </a>
                                      ) : null}
                                    </div>
                                    <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words font-mono text-[10.5px] leading-relaxed text-muted [overflow-wrap:anywhere]">
                                      {ref.snippet}
                                    </p>
                                    <p className="mt-1 break-words font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                                      {ref.repo} · {ref.kind}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                                No repository excerpt addressed this claim. That is a gap in the
                                supplied evidence, not proof that the claim is false.
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="min-w-0 sm:col-span-5">
                          <div className="break-words border-l border-line pl-5">
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                              <p className="eyebrow">{BASIS[claim.basis].title}</p>
                            </div>
                            <p className="mt-2 break-words text-[11.5px] leading-relaxed text-muted">
                              {BASIS[claim.basis].hint}
                            </p>

                            <div className="mt-5">
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                                  Model confidence
                                </span>
                                <span className="font-mono text-[11px] text-ink">
                                  {confidence !== null ? `${(confidence * 100).toFixed(0)}%` : "n/a"}
                                </span>
                              </div>
                              <div className="mt-2 h-1 w-full bg-line">
                                <motion.div
                                  className="h-full bg-ink"
                                  initial={reduce ? false : { width: 0 }}
                                  animate={{ width: `${Math.round((confidence ?? 0) * 100)}%` }}
                                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                                />
                              </div>
                              <p className="mt-2 font-mono text-[9.5px] leading-relaxed text-muted">
                                {methodLabel(claim.method)}
                              </p>
                            </div>

                            <div className="mt-5 border-t border-line pt-4">
                              <p className="eyebrow">Scope</p>
                              <p className="mt-2 break-words text-[11.5px] leading-relaxed text-muted">{claim.limitations}</p>
                            </div>

                            {(claim.classification === "insufficient" || claim.classification === "contradicted") && (
                              <p className="mt-4 flex gap-2 break-words border-l-2 border-partial/50 bg-partial/[0.04] px-3 py-2 text-[11px] leading-relaxed text-muted">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-partial" aria-hidden="true" />
                                Missing or conflicting evidence is not proof of dishonesty. Treat this as
                                a request for more context.
                              </p>
                            )}
                          </div>
                        </div>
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
