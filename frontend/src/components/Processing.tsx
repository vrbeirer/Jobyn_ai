import { Check, Loader2 } from "lucide-react";

const stages = ["Reading résumé", "Reading repositories", "Matching evidence", "Writing report"];

export default function Processing({ stage }: { stage: number }) {
  const progress = Math.min(92, 14 + stage * 26);

  return (
    <section className="border-t border-line bg-surface/40" aria-live="polite" aria-busy="true">
      <div className="shell py-12 lg:py-16">
        <div className="mx-auto max-w-[900px]">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="section-number">Working</p>
              <h2 className="display mt-3 text-[30px] leading-none sm:text-[38px]">
                Reading the evidence.
              </h2>
            </div>
            <span className="text-[14px] font-medium text-muted">{progress}%</span>
          </div>

          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-paper2">
            <div
              className="h-full rounded-full bg-signal transition-all duration-700 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <ol className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {stages.map((title, index) => {
              const state = index < stage ? "done" : index === stage ? "active" : "waiting";
              return (
                <li key={title} className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12.5px] font-semibold ${
                      state === "active"
                        ? "border-signal-deep/40 bg-signal/30 text-signal-deep"
                        : state === "done"
                          ? "border-verified/30 bg-verified/[0.08] text-verified"
                          : "border-line text-muted"
                    }`}
                  >
                    {state === "done" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : state === "active" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      `0${index + 1}`
                    )}
                  </span>
                  <span
                    className={`text-[14.5px] font-medium leading-snug ${
                      state === "waiting" ? "text-muted/70" : "text-ink"
                    }`}
                  >
                    {title}
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="mt-7 text-[13px] text-muted">
            Keep this tab open. The free-tier service may take a moment.
          </p>
        </div>
      </div>
    </section>
  );
}
