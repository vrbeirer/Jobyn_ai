import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowLeft, Check, Loader2, RefreshCw } from "lucide-react";
import AnimatedButton from "./ui/animated-button";
import { Button } from "./ui/button";

const stages = [
  "Reading résumé",
  "Reading repositories",
  "Matching evidence",
  "Writing report",
];

interface ProcessingProps {
  open: boolean;
  loading: boolean;
  stage: number;
  error: string | null;
  canRetry: boolean;
  onDismiss: () => void;
  onRetry: () => void;
}

export default function Processing({
  open,
  loading,
  stage,
  error,
  canRetry,
  onDismiss,
  onRetry,
}: ProcessingProps) {
  const reduce = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const progress = error ? Math.min(92, 14 + stage * 26) : Math.min(100, 14 + stage * 26);

  useEffect(() => {
    if (!open) {
      document.body.style.overflow = "";
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cardRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, loading, onDismiss]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="analysis-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.12 : 0.28, ease: "easeOut" }}
          className="fixed inset-0 z-[85] flex items-center justify-center overflow-y-auto bg-paper/70 p-3 backdrop-blur-md sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="analysis-title"
          aria-busy={loading}
        >
          <motion.div
            ref={cardRef}
            tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.99, y: 8 }}
            transition={{ duration: reduce ? 0.12 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[920px] rounded-[26px] border border-line bg-paper p-6 shadow-[0_36px_90px_-32px_rgba(18,33,28,0.45)] outline-none sm:p-10"
          >
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="inline-block bg-signal px-2 py-0.5 text-[12.5px] font-bold uppercase tracking-[0.08em] text-ink">
                  {error ? "Paused" : "Working"}
                </p>
                <h2
                  id="analysis-title"
                  className="display mt-3 text-[clamp(2rem,5vw,3rem)] leading-[0.98] tracking-[-0.04em]"
                >
                  {error ? "We couldn't finish that." : "Reading the evidence."}
                </h2>
              </div>
              {!error ? (
                <span
                  className="shrink-0 pb-1 text-[15px] font-medium tabular-nums text-muted"
                  aria-live="polite"
                >
                  {progress}%
                </span>
              ) : null}
            </div>

            {error ? (
              <div className="mt-6">
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-contradicted/25 bg-contradicted/[0.05] px-4 py-3.5"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-contradicted"
                    aria-hidden="true"
                  />
                  <p className="text-[15.5px] leading-relaxed text-contradicted">{error}</p>
                </div>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                  {canRetry ? (
                    <AnimatedButton type="button" size="lg" onClick={onRetry} className="sm:min-w-[170px]">
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      Try again
                    </AnimatedButton>
                  ) : null}
                  <Button type="button" variant="outline" size="lg" onClick={onDismiss}>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to the form
                  </Button>
                </div>
                <p className="mt-5 text-[13px] leading-relaxed text-muted">
                  Your file stays in this tab. Nothing was stored.
                </p>
              </div>
            ) : (
              <>
                <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-paper2">
                  <div
                    className="h-full rounded-full bg-signal transition-all duration-700 ease-out"
                    style={{ width: `${progress}%` }}
                    role="progressbar"
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Analysis progress"
                  />
                </div>

                <ol className="mt-8 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
                  {stages.map((title, index) => {
                    const done = index < stage || stage >= 4;
                    const active = index === stage && stage < 4;
                    return (
                      <li key={title} className="flex items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12.5px] font-semibold ${
                            active
                              ? "border-signal-deep/40 bg-signal/30 text-signal-deep"
                              : done
                                ? "border-verified/30 bg-verified/[0.08] text-verified"
                                : "border-line text-muted"
                          }`}
                        >
                          {done ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : active ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            `0${index + 1}`
                          )}
                        </span>
                        <span
                          className={`text-[14.5px] font-medium leading-snug ${
                            done || active ? "text-ink" : "text-muted/70"
                          }`}
                        >
                          {title}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                <p className="mt-7 text-[13px] leading-relaxed text-muted">
                  Every claim is checked against the code it points to. Keep this window open.
                </p>
              </>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
