import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpRight } from "lucide-react";

interface HeroProps {
  onSample: () => void;
  sampleLoading: boolean;
}

const chain = [
  { key: "Claim", value: "“Implemented multi-provider LLM failover.”", note: "What the resume asserts" },
  { key: "Repository", value: "owner / project", note: "Where the work should live" },
  { key: "Source", value: "src/llm/router.py : 42", note: "The file that can confirm it" },
  { key: "Assessment", value: "Supported by evidence", note: "With the exact excerpt attached" },
];

export default function Hero({ onSample, sampleLoading }: HeroProps) {
  const reduce = useReducedMotion();

  return (
    <section id="top" className="mx-auto max-w-[1180px] px-5 pb-20 pt-14 sm:px-8 sm:pt-20 lg:pb-28 lg:pt-24">
      <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <p className="eyebrow">Technical skill intelligence</p>
          <h1 className="display mt-5 text-[clamp(2.9rem,7.2vw,5.6rem)] leading-[0.94] text-balance">
            <span className="marker">Evidence</span>,
            <br />
            <span className="text-muted">not adjectives.</span>
          </h1>
          <p className="mt-7 max-w-xl text-pretty text-[15px] leading-relaxed text-muted sm:text-base">
            Jobyn reads what a resume claims, inspects the public repositories behind it,
            and traces each technical assertion to the code that supports it — or says
            plainly when the evidence is not there.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a href="#intake" className="btn-primary group">
              Analyse a resume
              <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
            <button type="button" onClick={onSample} disabled={sampleLoading} className="btn-ghost">
              {sampleLoading ? "Loading sample…" : "View a sample analysis"}
            </button>
          </div>

          <div className="mt-10 flex flex-wrap gap-x-7 gap-y-2 border-t border-line pt-5">
            {["No account required", "No database", "Files discarded after analysis"].map((item) => (
              <span key={item} className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative border-l border-line pl-6 sm:pl-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="eyebrow">Illustrative provenance trail</p>
              <span className="font-mono text-[10px] text-muted">claim → file</span>
            </div>
            <ol className="space-y-0">
              {chain.map((item, index) => (
                <motion.li
                  key={item.key}
                  initial={reduce ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.12 + index * 0.09, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative pb-7 last:pb-0"
                >
                  <span
                    className="absolute -left-[31px] top-1.5 h-2 w-2 rounded-full border border-ink bg-paper sm:-left-[39px]"
                    aria-hidden="true"
                  />
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{item.key}</p>
                  <p className={`mt-1.5 ${index === 3 ? "font-display text-xl" : "mono text-ink"}`}>
                    {item.value}
                  </p>
                  <p className="mt-1 text-[12px] text-muted/80">{item.note}</p>
                </motion.li>
              ))}
            </ol>
            <div className="mt-8 flex items-center gap-2 text-muted">
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                Every verdict keeps its receipt
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
