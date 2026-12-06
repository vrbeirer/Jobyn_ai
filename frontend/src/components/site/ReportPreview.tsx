import { ChevronDown, FileCode2, ShieldCheck } from "lucide-react";
import { LogoMark } from "../Logo";

const claims = [
  {
    verdict: "Supported",
    tone: "text-verified border-verified/35 bg-verified/[0.08]",
    claim: "Built a multi-provider LLM router with automatic failover.",
    file: "src/llm/router.py:14",
    active: true,
  },
  {
    verdict: "Contradicted",
    tone: "text-contradicted border-contradicted/35 bg-contradicted/[0.08]",
    claim: "Built a retrieval pipeline with a custom cross-encoder reranker.",
    file: "README.md",
  },
  {
    verdict: "Partial",
    tone: "text-partial border-partial/35 bg-partial/[0.08]",
    claim: "Deployed the gateway on Kubernetes with horizontal autoscaling.",
    file: "deploy/k8s.yaml:32",
  },
];

const skills = [
  ["AI / ML", 4, 7],
  ["Backend", 1, 1],
  ["Engineering", 1, 1],
] as const;

export default function ReportPreview() {
  return (
    <figure
      className="relative mx-auto mt-14 w-full max-w-[1120px] overflow-hidden rounded-2xl border border-white/10 bg-surface text-left text-ink shadow-preview sm:mt-16"
      aria-label="Preview of a jobyn.ai evidence report"
    >
      <div className="flex h-12 items-center justify-between gap-3 border-b border-line bg-paper/70 px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <LogoMark className="h-5 w-auto" />
          <span className="text-[14px] font-bold tracking-[-0.02em]">jobyn.ai</span>
          <span className="hidden h-3.5 w-px bg-ink/15 sm:block" aria-hidden="true" />
          <span className="hidden text-[13.5px] text-muted sm:block">Evidence report</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden font-mono text-[12.5px] text-muted md:block">sample-resume.pdf</span>
          <span className="rounded-full border border-signal-deep/25 bg-signal/30 px-2.5 py-1 text-[13px] font-semibold text-signal-deep">
            Sample
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.06fr_0.94fr]">
        <div className="min-w-0 p-4 sm:p-6 lg:border-r lg:border-line">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h3 className="text-[15px] font-bold">Claims</h3>
            <span className="text-[13px] text-muted">6 assessed</span>
          </div>

          <ul className="mt-3 space-y-2">
            {claims.map((item, index) => (
              <li
                key={item.claim}
                className={`rounded-xl border px-3.5 py-3 ${
                  item.active
                    ? "border-signal-deep/20 bg-signal/[0.12]"
                    : "border-line bg-paper/40"
                } ${index > 0 ? "hidden sm:block" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`chip ${item.tone}`}>{item.verdict}</span>
                  <span className="ml-auto truncate font-mono text-[12px] text-muted">
                    {item.file}
                  </span>
                  <ChevronDown className="hidden h-4 w-4 shrink-0 text-muted sm:block" aria-hidden="true" />
                </div>
                <p className="mt-2 text-[14.5px] font-medium leading-snug text-ink sm:text-[15px]">
                  {item.claim}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center gap-2 px-1 text-[13px] text-muted">
            <ShieldCheck className="h-4 w-4 text-verified" aria-hidden="true" />
            Linked to public source, not to a score.
          </div>
        </div>

        <div className="min-w-0 border-t border-line p-4 sm:p-6 lg:border-t-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-signal-deep" aria-hidden="true" />
              <h3 className="text-[15px] font-bold">Evidence</h3>
            </div>
            <span className="truncate font-mono text-[12px] text-muted">src/llm/router.py : 14–19</span>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl bg-ink">
            <div className="flex items-center gap-2 border-b border-paper/10 px-4 py-2.5">
              <span className="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
              <span className="font-mono text-[12.5px] text-paper/55">router.py</span>
              <span className="ml-auto text-[12.5px] font-medium text-signal">84% match</span>
            </div>
            <pre className="overflow-x-auto px-4 py-4 font-mono text-[12.5px] leading-[1.75] text-paper/85 sm:text-[13px]">
              <code>
                <span className="text-paper/55">14</span>{"  "}
                <span className="text-[#D8F35B]">def</span> generate(prompt):{"\n"}
                <span className="text-paper/55">15</span>{"      "}
                <span className="text-[#D8F35B]">for</span> p{" "}
                <span className="text-[#D8F35B]">in</span> PROVIDERS:{"\n"}
                <span className="text-paper/55">16</span>{"          "}
                <span className="text-[#D8F35B]">try</span>:{"\n"}
                <span className="text-paper/55">17</span>{"              "}
                <span className="text-[#E6B980]">return</span> p.generate(prompt){"\n"}
                <span className="text-paper/55">18</span>{"          "}
                <span className="text-[#D8F35B]">except</span> ProviderError:{"\n"}
                <span className="text-paper/55">19</span>{"              "}
                <span className="text-[#D8F35B]">continue</span>
              </code>
            </pre>
          </div>

          <div className="mt-4 rounded-xl border border-line bg-paper/40 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-muted">Skills demonstrated</span>
              <span className="text-[14px] font-bold">6 / 13</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {skills.map(([label, value, total]) => (
                <div key={label} className="grid grid-cols-[92px_1fr_28px] items-center gap-2.5">
                  <span className="truncate text-[13px] text-muted">{label}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-paper2" aria-hidden="true">
                    <span
                      className="block h-full rounded-full bg-verified"
                      style={{ width: `${(value / total) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-[13px] font-medium text-muted">
                    {value}/{total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 border-t border-line bg-paper/60 px-4 py-3 text-[13px] text-muted sm:px-5">
        <span>2 supported · 3 partial · 1 contradicted</span>
        <span className="hidden sm:inline">6 claims · 13 skills · 2 repositories</span>
        <span className="font-semibold text-verified">Read-only GitHub</span>
      </div>
    </figure>
  );
}
