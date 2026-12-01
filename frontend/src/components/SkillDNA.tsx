import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import type { EvidenceLevel, SkillNode } from "../lib/types";
import { LEVELS } from "../lib/format";

const CATEGORY_ORDER = [
  "AI/ML",
  "Language",
  "Frontend",
  "Backend",
  "Data",
  "Infrastructure",
  "Architecture",
  "Engineering",
  "Messaging",
];

const NODE_SIZE: Record<EvidenceLevel, number> = {
  implemented: 18,
  used: 15,
  documented: 12,
  declared: 9,
  inferred: 9,
};

function nodeColor(skill: SkillNode): string {
  if (skill.demonstrated) return "#0B6B4F";
  if (skill.transferable) return "transparent";
  if (skill.claimed) return "#2547E8";
  return "#A9B5AC";
}

export default function SkillDNA({ skills }: { skills: SkillNode[] }) {
  const reduce = useReducedMotion();
  const groups = useMemo(() => {
    const map = new Map<string, SkillNode[]>();
    for (const skill of skills) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return [...map.entries()].sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a[0]);
      const bi = CATEGORY_ORDER.indexOf(b[0]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [skills]);

  const [selectedName, setSelectedName] = useState<string | null>(null);
  useEffect(() => {
    const preferred = skills.find((skill) => skill.demonstrated) ?? skills[0];
    setSelectedName(preferred?.name ?? null);
  }, [skills]);

  const selected = skills.find((skill) => skill.name === selectedName) ?? skills[0];
  const demonstrated = skills.filter((skill) => skill.demonstrated).length;
  const claimed = skills.filter((skill) => skill.claimed).length;

  if (!skills.length) {
    return (
      <div className="border-t border-line py-10 text-[13px] text-muted">
        No skills were identified from the resume and repositories.
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-5">
        <div>
          <p className="section-number">Skill DNA</p>
          <h2 className="display mt-3 text-4xl leading-none sm:text-5xl">Demonstrated, not declared.</h2>
        </div>
        <div className="flex gap-8">
          <div>
            <p className="font-display text-3xl leading-none">{demonstrated}</p>
            <p className="eyebrow mt-1">demonstrated</p>
          </div>
          <div>
            <p className="font-display text-3xl leading-none">{claimed}</p>
            <p className="eyebrow mt-1">claimed</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-7 gap-y-2 border-b border-line py-4">
        <LegendItem label="Demonstrated in source" color="#0B6B4F" />
        <LegendItem label="Claimed on resume" ring />
        <LegendItem label="Inferred / transferable" dashed />
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Node size = evidence strength
        </span>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          {groups.map(([category, items]) => (
            <div key={category} className="border-t border-line/80 py-5 first:border-t-0 first:pt-0">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="eyebrow">{category}</h3>
                <span className="font-mono text-[10px] text-muted">
                  {items.filter((item) => item.demonstrated).length}/{items.length}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-4">
                {items.map((skill) => {
                  const active = skill.name === selected?.name;
                  const size = NODE_SIZE[skill.evidence_level];
                  return (
                    <button
                      key={skill.name}
                      type="button"
                      onClick={() => setSelectedName(skill.name)}
                      aria-pressed={active}
                      aria-label={`${skill.name}, ${skill.evidence_level}, ${
                        skill.demonstrated ? "demonstrated" : "not demonstrated"
                      }`}
                      className="group flex w-[78px] flex-col items-center gap-2 text-center"
                    >
                      <span className="relative flex h-7 w-7 items-center justify-center">
                        {skill.claimed ? (
                          <span
                            className="absolute inset-0 rounded-full border border-accent/70"
                            aria-hidden="true"
                          />
                        ) : null}
                        <motion.span
                          animate={{ scale: active ? 1.18 : 1 }}
                          transition={{ duration: reduce ? 0 : 0.2 }}
                          className="rounded-full"
                          style={{
                            width: size,
                            height: size,
                            backgroundColor: nodeColor(skill),
                            border:
                              skill.demonstrated || skill.claimed
                                ? "none"
                                : "1px dashed #A9B5AC",
                            opacity: skill.evidence_level === "inferred" ? 0.8 : 1,
                          }}
                          aria-hidden="true"
                        />
                      </span>
                      <span
                        className={`w-full truncate text-[10.5px] leading-tight transition-colors ${
                          active ? "text-ink" : "text-muted group-hover:text-ink"
                        }`}
                        title={skill.name}
                      >
                        {skill.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="min-w-0 lg:col-span-5">
          <div className="panel p-5 lg:sticky lg:top-24">
            <AnimatePresence mode="wait">
              {selected ? (
                <motion.div
                  key={selected.name}
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.22 }}
                >
                  <p className="eyebrow">Selected skill</p>
                  <div className="mt-2 flex items-start justify-between gap-4">
                    <h3 className="display min-w-0 break-words text-3xl leading-tight">{selected.name}</h3>
                    <span className="chip mt-1 shrink-0 border-line text-muted">{selected.category}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span
                      className={`chip ${
                        selected.demonstrated
                          ? "border-verified/40 bg-verified/[0.06] text-verified"
                          : selected.claimed
                            ? "border-accent/40 bg-accent/[0.05] text-accent"
                            : "border-line text-muted"
                      }`}
                    >
                      {selected.demonstrated ? "Demonstrated" : selected.claimed ? "Claimed only" : "Detected"}
                    </span>
                    <span className="chip border-line text-muted">{LEVELS[selected.evidence_level].title}</span>
                    {selected.transferable ? (
                      <span className="chip border-dashed border-line text-muted">Inferred</span>
                    ) : null}
                  </div>

                  <div className="mt-5 flex items-center gap-2" aria-hidden="true">
                    {[5, 4, 3, 2, 1].map((rank) => (
                      <span
                        key={rank}
                        className={`h-1.5 w-6 ${
                          rank <= LEVELS[selected.evidence_level].rank ? "bg-verified" : "bg-line"
                        }`}
                      />
                    ))}
                    <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      Evidence level
                    </span>
                  </div>

                  <p className="mt-5 break-words text-[13px] leading-relaxed text-muted">{selected.rationale}</p>

                  <div className="mt-6">
                    <p className="eyebrow border-b border-line pb-2">Supporting source</p>
                    {selected.evidence.length ? (
                      <ul className="mt-1">
                        {selected.evidence.map((ref, index) => (
                          <li key={`${ref.path}-${index}`} className="border-b border-line/70 py-3">
                            <div className="flex min-w-0 items-start justify-between gap-3">
                              <p className="min-w-0 break-all font-mono text-[11px] text-ink">
                                {ref.path}
                                {ref.line_start ? (
                                  <span className="text-muted"> : {ref.line_start}</span>
                                ) : null}
                              </p>
                              {ref.url ? (
                                <a
                                  href={ref.url}
                                  target="_blank"
                                  rel="noreferrer noopener"
                                  className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted hover:text-accent"
                                >
                                  Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              ) : null}
                            </div>
                            <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words font-mono text-[10.5px] leading-relaxed text-muted [overflow-wrap:anywhere]">
                              {ref.snippet}
                            </p>
                            <p className="mt-1 break-words font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                              {ref.repo} · {ref.kind}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[12px] leading-relaxed text-muted">
                        No direct source evidence was found for this skill. It is shown as
                        claimed or inferred, not verified.
                      </p>
                    )}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function LegendItem({ label, color, ring, dashed }: { label: string; color?: string; ring?: boolean; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative flex h-4 w-4 items-center justify-center">
        {ring ? <span className="absolute inset-0 rounded-full border border-accent/70" /> : null}
        <span
          className="rounded-full"
          style={{
            width: 9,
            height: 9,
            backgroundColor: dashed ? "transparent" : color ?? "#0B6B4F",
            border: dashed ? "1px dashed #A9B5AC" : "none",
          }}
        />
      </span>
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>
    </span>
  );
}
