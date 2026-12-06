import { ArrowUpRight, BarChart3, FileCode2, ListChecks } from "lucide-react";
import Reveal from "./Reveal";

const claims = [
  ["Supported", "text-verified border-verified/35 bg-verified/[0.07]", "Built a multi-provider LLM router with automatic failover."],
  ["Partial", "text-partial border-partial/35 bg-partial/[0.07]", "Deployed the gateway on Kubernetes with autoscaling."],
  ["Contradicted", "text-contradicted border-contradicted/35 bg-contradicted/[0.07]", "Built a custom cross-encoder reranker."],
] as const;

const bars = [
  ["AI / ML", 4, 7],
  ["Backend", 1, 1],
  ["Engineering", 1, 1],
] as const;

export default function Features({ onSample }: { onSample: () => void }) {
  return (
    <section id="report" className="scroll-mt-24 bg-paper py-20 sm:py-24 lg:py-28">
      <div className="shell-wide">
        <Reveal>
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-end">
            <div>
              <p className="text-[13.5px] font-semibold text-signal-deep">The report</p>
              <h2 className="mt-3 max-w-[760px] text-balance text-[clamp(2.5rem,4.9vw,4.2rem)] font-medium leading-[1.02] tracking-[-0.045em]">
                Not a score. A receipt.
              </h2>
            </div>
            <div>
              <p className="text-pretty text-[17px] leading-relaxed text-muted">
                Every claim gets a verdict and the exact source behind it.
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
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          <Reveal delay={0}>
            <article className="flex h-full flex-col rounded-2xl border border-line bg-surface p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-paper/60">
                <ListChecks className="h-5 w-5 text-signal-deep" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-[21px] font-semibold leading-snug tracking-[-0.02em]">
                Claim-by-claim verdicts
              </h3>
              <p className="mt-2.5 text-[16px] leading-relaxed text-muted">
                Each technical claim is marked supported, partial or contradicted.
              </p>
              <div className="mt-6 space-y-2 rounded-xl border border-line bg-paper/50 p-3">
                {claims.map(([verdict, tone, claim]) => (
                  <div key={claim} className="rounded-lg border border-line bg-surface px-3 py-2.5">
                    <span className={`chip ${tone}`}>{verdict}</span>
                    <p className="mt-1.5 text-[13.5px] font-medium leading-snug text-ink">{claim}</p>
                  </div>
                ))}
              </div>
            </article>
          </Reveal>

          <Reveal delay={80}>
            <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-surface p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-paper/60">
                <FileCode2 className="h-5 w-5 text-signal-deep" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-[21px] font-semibold leading-snug tracking-[-0.02em]">
                A source for every verdict
              </h3>
              <p className="mt-2.5 text-[16px] leading-relaxed text-muted">
                Open the repository file and line behind every verdict.
              </p>
              <div className="mt-6 min-w-0 overflow-hidden rounded-xl bg-ink">
                <div className="flex items-center gap-2 border-b border-paper/10 px-3.5 py-2.5">
                  <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
                  <span className="truncate font-mono text-[12px] text-paper/55">
                    src/retrieval/reranker.py
                  </span>
                  <span className="ml-auto font-mono text-[12px] text-signal">: 41</span>
                </div>
                <pre className="w-full overflow-x-auto px-3.5 py-3.5 font-mono text-[12px] leading-[1.8] text-paper/80">
                  <code>
                    <span className="text-paper/55">41</span>  <span className="text-[#D8F35B]">def</span> rerank(query, docs):{"\n"}
                    <span className="text-paper/55">42</span>      pairs = [(query, d.text){"\n"}
                    <span className="text-paper/55">43</span>               <span className="text-[#D8F35B]">for</span> d <span className="text-[#D8F35B]">in</span> docs]{"\n"}
                    <span className="text-paper/55">44</span>      scores = model.predict(pairs){"\n"}
                    <span className="text-paper/55">45</span>      <span className="text-[#D8F35B]">return</span> sort_by_score(docs, scores)
                  </code>
                </pre>
              </div>
            </article>
          </Reveal>

          <Reveal delay={160}>
            <article className="flex h-full flex-col rounded-2xl border border-line bg-surface p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-paper/60">
                <BarChart3 className="h-5 w-5 text-signal-deep" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-[21px] font-semibold leading-snug tracking-[-0.02em]">
                Skill coverage, not a score
              </h3>
              <p className="mt-2.5 text-[16px] leading-relaxed text-muted">
                See which skills appear in code — and which are résumé-only.
              </p>
              <div className="mt-6 rounded-xl border border-line bg-paper/50 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[13.5px] font-semibold text-muted">Demonstrated</span>
                  <span className="text-[17px] font-bold">6 / 13</span>
                </div>
                <div className="mt-4 space-y-3.5">
                  {bars.map(([label, value, total]) => (
                    <div key={label}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[13.5px] font-medium">{label}</span>
                        <span className="text-[12.5px] font-medium text-muted">
                          {value}/{total}
                        </span>
                      </div>
                      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-paper2" aria-hidden="true">
                        <span
                          className="block h-full rounded-full bg-verified"
                          style={{ width: `${(value / total) * 100}%` }}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
