import { motion, useReducedMotion } from "framer-motion";

const stages = [
  ["Reading the resume", "Extracting sections and statement-like technical claims."],
  ["Inspecting repositories", "Fetching README, dependency manifests and source files within limits."],
  ["Matching evidence", "Retrieving the excerpts most relevant to each claim."],
  ["Classifying and explaining", "Running the local classifier and, when configured, OpenRouter explanations."],
];

export default function Processing({ stage }: { stage: number }) {
  const reduce = useReducedMotion();

  return (
    <section className="border-t border-line" aria-live="polite" aria-busy="true">
      <div className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="section-number">Processing</p>
            <h2 className="display mt-4 text-4xl leading-[1.02] sm:text-5xl">
              Reading the
              <br />
              evidence.
            </h2>
            <p className="mt-5 max-w-sm text-[13.5px] leading-relaxed text-muted">
              The engine works through the resume and repositories in sequence. Free-tier
              backends can cold start, so the first run may take a little longer.
            </p>
          </div>

          <div className="lg:col-span-8">
            <div className="relative h-[2px] w-full overflow-hidden bg-line">
              <motion.div
                className="absolute inset-y-0 left-0 bg-accent"
                initial={{ width: "8%" }}
                animate={{ width: `${Math.min(96, 18 + stage * 24)}%` }}
                transition={{ duration: reduce ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
              />
              {!reduce ? (
                <span className="absolute inset-y-0 w-1/4 animate-sweep bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
              ) : null}
            </div>

            <ol className="mt-8">
              {stages.map(([title, body], index) => {
                const state = index < stage ? "done" : index === stage ? "active" : "waiting";
                return (
                  <li
                    key={title}
                    className="grid grid-cols-[34px_1fr] gap-4 border-b border-line/70 py-5 last:border-b-0"
                  >
                    <span
                      className={`mt-1 font-mono text-[10px] ${
                        state === "active" ? "text-accent" : state === "done" ? "text-verified" : "text-muted"
                      }`}
                    >
                      {state === "done" ? "✓" : `0${index + 1}`}
                    </span>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <p
                        className={`font-display text-xl leading-tight ${
                          state === "waiting" ? "text-muted/60" : "text-ink"
                        }`}
                      >
                        {title}
                      </p>
                      <p className="max-w-md text-[12px] leading-relaxed text-muted">{body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Working · do not close this tab
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
