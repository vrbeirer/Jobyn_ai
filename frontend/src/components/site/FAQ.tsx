import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import Reveal from "./Reveal";

const faqs = [
  {
    question: "Who is jobyn.ai for?",
    answer: "Engineers who want their résumé backed by real work.",
  },
  {
    question: "Does it score or rank me?",
    answer: "No. There is no score, ranking or candidate profile.",
  },
  {
    question: "What does it read?",
    answer: "Your résumé and up to five public repositories you choose. Code is never executed.",
  },
  {
    question: "Do I need GitHub?",
    answer: "Yes. Read-only access confirms the repositories are yours.",
  },
  {
    question: "What happens to my résumé?",
    answer: "It is processed in memory for the request, then discarded.",
  },
];

export default function FAQ({ onSample }: { onSample: () => void }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="faq" className="scroll-mt-24 bg-paper py-20 sm:py-24 lg:py-28">
      <div className="shell-wide grid gap-10 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-20">
        <Reveal>
          <div className="lg:sticky lg:top-28">
            <p className="text-[13.5px] font-semibold text-signal-deep">FAQ</p>
            <h2 className="mt-3 text-[clamp(2.4rem,4.2vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              Questions,
              <br />
              answered.
            </h2>
            <p className="mt-5 max-w-[300px] text-[16px] leading-relaxed text-muted">
              Still unsure? Open the sample report.
            </p>
            <button
              type="button"
              onClick={onSample}
              className="group mt-4 inline-flex items-center gap-2 text-[15px] font-semibold text-ink transition-colors hover:text-signal-deep"
            >
              Open a sample report
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <ul className="border-t border-line">
            {faqs.map((item, index) => {
              const isOpen = open === index;
              return (
                <li
                  key={item.question}
                  className={`border-b border-line transition-colors ${
                    isOpen ? "bg-surface/60" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${index}`}
                    className="flex w-full items-center gap-4 px-1 py-5 text-left sm:px-4"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isOpen
                          ? "border-signal-deep/30 bg-signal/40 text-signal-deep"
                          : "border-line text-muted"
                      }`}
                    >
                      <Plus
                        className={`h-4 w-4 transition-transform duration-300 ${
                          isOpen ? "rotate-45" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="flex-1 text-[17.5px] font-semibold leading-snug tracking-[-0.01em]">
                      {item.question}
                    </span>
                  </button>
                  <div
                    id={`faq-answer-${index}`}
                    className={`grid transition-[grid-template-rows] duration-300 ease-smooth ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 pl-12 pr-6 text-[16px] leading-relaxed text-muted">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
