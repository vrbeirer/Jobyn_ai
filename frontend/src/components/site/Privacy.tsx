import { Check, EyeOff, Lock, Minus, ShieldCheck, UserX } from "lucide-react";
import { Badge } from "../ui/badge";
import Reveal from "./Reveal";

const permissions = [
  ["Read your GitHub profile", "Allowed", true],
  ["Read public repositories", "Allowed", true],
  ["Read private repositories", "Not requested", false],
  ["Write or change anything", "Not requested", false],
] as const;

const principles = [
  {
    icon: Lock,
    title: "Read-only, always",
    body: "It cannot push, edit or delete anything.",
  },
  {
    icon: EyeOff,
    title: "Public repositories only",
    body: "Private repositories are never requested.",
  },
  {
    icon: UserX,
    title: "Your résumé is not a profile",
    body: "Processed in memory, never stored.",
  },
];

export default function Privacy() {
  return (
    <section id="privacy" className="scroll-mt-24 border-y border-line bg-paper py-20 sm:py-24 lg:py-28">
      <div className="shell-wide grid gap-12 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-16">
        <Reveal>
          <div>
            <p className="text-[13.5px] font-semibold text-signal-deep">Privacy</p>
            <h2 className="mt-3 text-balance text-[clamp(2.5rem,4.9vw,4.2rem)] font-medium leading-[1.02] tracking-[-0.045em]">
              Safe by construction.
            </h2>
            <p className="mt-5 max-w-[560px] text-pretty text-[17.5px] leading-relaxed text-muted">
              It reads code to check claims — nothing more. Revoke access anytime.
            </p>

            <ul className="mt-9 space-y-6">
              {principles.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex gap-4">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface">
                      <Icon className="h-[18px] w-[18px] text-signal-deep" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-[17px] font-semibold leading-snug">{item.title}</h3>
                      <p className="mt-1 max-w-[520px] text-[15.5px] leading-relaxed text-muted">
                        {item.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-verified" aria-hidden="true" />
                <h3 className="text-[17px] font-semibold">GitHub access</h3>
              </div>
              <Badge variant="supported">Read-only</Badge>
            </div>

            <ul className="mt-5 divide-y divide-line/80 border-y border-line/80">
              {permissions.map(([label, state, allowed]) => (
                <li key={label} className="flex items-center justify-between gap-4 py-3.5">
                  <span className="text-[15.5px] text-ink">{label}</span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[14px] font-medium ${
                      allowed ? "text-verified" : "text-muted"
                    }`}
                  >
                    {allowed ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {state}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 rounded-xl bg-paper/60 px-4 py-3.5">
              <p className="text-[13px] leading-relaxed text-muted">
                OAuth scope: <span className="font-mono text-[12.5px] text-ink">read:user</span>
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
