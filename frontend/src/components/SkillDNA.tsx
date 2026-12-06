import type { SkillNode } from "../lib/types";
import { MeterBar } from "./charts";

export default function SkillDNA({ skills }: { skills: SkillNode[] }) {
  const demonstrated = skills.filter((skill) => skill.demonstrated);
  const claimedOnly = skills.filter((skill) => skill.claimed && !skill.demonstrated);
  const other = skills.filter((skill) => !skill.claimed && !skill.demonstrated);

  if (!skills.length) {
    return (
      <div className="border-t border-line py-10 text-[15.5px] text-muted">
        No skills were identified from the résumé and repositories.
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-5">
        <div>
          <p className="section-number">Skills</p>
          <h3 className="editorial mt-3 text-[clamp(2rem,3.2vw,2.8rem)] leading-none">
            What the code proves.
          </h3>
        </div>
        <p className="max-w-[320px] text-[15px] leading-relaxed text-muted">
          A skill is proven only when it appears in inspected source.
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <span className="h-2 w-2 rounded-full bg-verified" aria-hidden="true" />
              Proven by code
            </p>
            <span className="text-[14px] font-medium text-muted">
              {demonstrated.length} of {skills.length}
            </span>
          </div>
          <MeterBar
            className="mt-3 !h-2.5"
            value={demonstrated.length}
            total={skills.length}
            color="#2C6B4C"
          />
          <ul className="mt-5 divide-y divide-line/70">
            {demonstrated.map((skill) => (
              <li key={skill.name} className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[16.5px] font-medium text-ink">{skill.name}</span>
                <span className="shrink-0 text-[14px] text-muted">
                  {skill.category}
                  {skill.evidence.length ? ` · ${skill.evidence.length} src` : ""}
                </span>
              </li>
            ))}
            {!demonstrated.length ? (
              <li className="py-4 text-[15.5px] text-muted">No skills were proven by source.</li>
            ) : null}
          </ul>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <span className="h-2 w-2 rounded-full bg-partial" aria-hidden="true" />
              On the résumé, not in code
            </p>
            <span className="text-[14px] font-medium text-muted">{claimedOnly.length}</span>
          </div>
          <ul className="mt-5 divide-y divide-line/70 border-t border-line/70">
            {claimedOnly.map((skill) => (
              <li key={skill.name} className="flex items-center justify-between gap-4 py-3.5">
                <span className="text-[16.5px] font-medium text-ink">{skill.name}</span>
                <span className="shrink-0 text-[14px] text-muted">{skill.category}</span>
              </li>
            ))}
            {!claimedOnly.length ? (
              <li className="py-4 text-[15.5px] text-muted">
                Every claimed skill appears in source.
              </li>
            ) : null}
          </ul>
          <p className="mt-5 text-[14.5px] leading-relaxed text-muted">
            No source found. A gap is not an accusation — exact files are listed under each claim
            below.
          </p>
          {other.length ? (
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Also detected: {other.map((skill) => skill.name).join(", ")}.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
