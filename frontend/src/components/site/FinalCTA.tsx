import { ArrowUpRight } from "lucide-react";
import AnimatedButton from "../ui/animated-button";

export default function FinalCTA({ onStart }: { onStart: () => void }) {
  return (
    <section className="relative overflow-hidden bg-signal text-ink">
      <svg
        className="pointer-events-none absolute -bottom-24 -right-16 h-[520px] w-[520px] opacity-[0.08]"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4 12.5 9.5 18 20 6.5"
          stroke="#12211C"
          strokeWidth="1.6"
          strokeLinecap="square"
        />
      </svg>

      <div className="shell-wide relative py-20 sm:py-24 lg:py-28">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/20 pb-4 text-[13.5px] font-medium text-ink/70">
          <span>Start here</span>
          <span>Free to look · About a minute to run</span>
        </div>

        <h2 className="mt-10 max-w-[900px] text-balance text-[clamp(2.9rem,7.2vw,6.4rem)] font-medium leading-[0.94] tracking-[-0.055em]">
          Make your résumé
          <br />
          provable.
        </h2>

        <div className="mt-10 flex flex-col gap-6 border-t border-ink/20 pt-7 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-[480px] text-[17px] leading-relaxed text-ink/75">
            One résumé. Up to five public repos. A source behind every claim.
          </p>

          <AnimatedButton tone="ink" size="lg" onClick={onStart} className="w-full sm:w-auto">
            Check my résumé
            <ArrowUpRight
              className="h-[18px] w-[18px] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </AnimatedButton>
        </div>
      </div>
    </section>
  );
}
