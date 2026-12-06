import { ArrowUpRight, Lock, ShieldCheck } from "lucide-react";
import AnimatedButton from "../ui/animated-button";
import ReportPreview from "./ReportPreview";

export default function Hero({ onStart }: { onStart: () => void }) {
  return (
    <section id="top" className="relative overflow-hidden bg-ink text-paper">
      <div className="pointer-events-none absolute inset-0 dark-grid" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-signal/[0.07] blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-ink to-transparent"
        aria-hidden="true"
      />

      <div className="shell-wide relative pb-16 pt-[126px] sm:pt-[148px] lg:pb-24">
        <div className="mx-auto flex max-w-[1100px] flex-col items-center text-center">
          <h1
            aria-label="jobyn.ai"
            className="animate-rise font-brand text-[clamp(4.2rem,14.6vw,13.5rem)] font-medium leading-[0.8] tracking-[-0.065em] text-paper"
            style={{ animationDelay: "0.12s", paddingBottom: "0.08em" }}
          >
            jobyn<span className="text-signal">.</span>ai
          </h1>

          <h2
            className="animate-fade-up mt-10 max-w-[820px] text-pretty text-[clamp(2.15rem,4.4vw,3.6rem)] font-medium leading-[1.04] tracking-[-0.045em] text-paper sm:mt-14"
            style={{ animationDelay: "0.3s" }}
          >
            Your résumé says it.
            <br />
            Your code <span className="text-signal">proves</span> it.
          </h2>

          <div
            className="animate-fade-up mt-9 flex w-full flex-col items-center justify-center gap-3 sm:mt-11 sm:w-auto sm:flex-row"
            style={{ animationDelay: "0.5s" }}
          >
            <AnimatedButton
              tone="signal"
              size="lg"
              onClick={onStart}
              className="w-full min-w-[240px] sm:w-auto"
            >
              Check my résumé
              <ArrowUpRight
                className="h-[18px] w-[18px] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </AnimatedButton>
          </div>

          <p
            className="animate-fade-up mt-7 flex flex-col items-center justify-center gap-y-1.5 text-[13.5px] text-paper/60 sm:flex-row sm:flex-wrap sm:gap-x-2.5 sm:gap-y-2"
            style={{ animationDelay: "0.6s" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Read-only GitHub
            </span>
            <span className="hidden text-paper/20 sm:inline" aria-hidden="true">
              ·
            </span>
            <span>Public repositories only</span>
            <span className="hidden text-paper/20 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Nothing stored
            </span>
          </p>
        </div>

        <div className="animate-fade-up" style={{ animationDelay: "0.7s" }}>
          <ReportPreview />
        </div>
      </div>
    </section>
  );
}
