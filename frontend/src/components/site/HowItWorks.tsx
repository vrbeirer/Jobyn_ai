import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Button } from "../ui/button";
import Reveal from "./Reveal";

const steps = [
  {
    number: "01",
    title: "Upload your résumé",
    body: "The same document you send employers.",
  },
  {
    number: "02",
    title: "Point to your repositories",
    body: "Up to five public repositories you own.",
  },
  {
    number: "03",
    title: "Read the receipts",
    body: "A verdict and a source for every claim.",
  },
];

export default function HowItWorks({ onStart }: { onStart: () => void }) {
  return (
    <section id="how" className="relative scroll-mt-24 overflow-hidden bg-ink py-20 text-paper sm:py-24 lg:py-28">
      <div className="pointer-events-none absolute inset-0 dark-grid opacity-50" aria-hidden="true" />
      <div className="shell-wide relative">
        <Reveal>
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div>
              <p className="text-[13.5px] font-semibold text-signal">How it works</p>
              <h2 className="mt-3 max-w-[720px] text-balance text-[clamp(2.5rem,4.9vw,4.2rem)] font-medium leading-[1.02] tracking-[-0.045em]">
                Résumé in. Receipts out.
              </h2>
            </div>
            <div>
              <p className="text-pretty text-[17px] leading-relaxed text-paper/60">
                Bring the work you already have. See what it can prove.
              </p>
              <Button variant="signal" size="default" onClick={onStart} className="group mt-5">
                Start the check
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Button>
            </div>
          </div>
        </Reveal>

        <div className="relative mt-14">
          <div
            className="pointer-events-none absolute left-0 right-0 top-[22px] hidden h-px bg-paper/15 lg:block"
            aria-hidden="true"
          />
          <ol className="relative grid gap-10 lg:grid-cols-3 lg:gap-8">
            {steps.map((step, index) => (
              <li key={step.number} data-step className="relative">
                <Reveal delay={index * 90}>
                  <span className="relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-signal/40 bg-ink text-[13px] font-semibold text-signal">
                    {step.number}
                  </span>
                  <h3 className="mt-5 text-[21px] font-semibold leading-snug tracking-[-0.02em] text-paper">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-[340px] text-[16.5px] leading-relaxed text-paper/60">
                    {step.body}
                  </p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-14 flex items-start gap-2.5 border-t border-paper/10 pt-6 text-[14px] leading-relaxed text-paper/60">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-signal" aria-hidden="true" />
          Read-only. Nothing is executed.
        </p>
      </div>
    </section>
  );
}
