import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export const VERDICT_COLORS: Record<string, string> = {
  supported: "#2C6B4C",
  partial: "#8A5A0F",
  insufficient: "#6B685D",
  contradicted: "#A23A29",
};

const EASE = [0.22, 1, 0.36, 1] as const;

export function Donut({
  value,
  total,
  color,
  sub,
  size = 124,
}: {
  value: number;
  total: number;
  color: string;
  sub?: string;
  size?: number;
}) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const pct = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
  const ticks = size >= 170 ? 76 : 60;
  const center = size / 2;
  const outer = center - 3;
  const inner = outer - Math.max(8, size * 0.07);
  const lit = Math.round(pct * ticks);
  const big = size >= 170;

  return (
    <div
      className="group relative shrink-0 select-none"
      style={{ width: size, height: size }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={`${value} of ${total}${sub ? ` ${sub}` : ""}`}
      role="img"
      aria-label={`${Math.round(pct * 100)} percent${sub ? `, ${value} of ${total} ${sub}` : ""}`}
    >
      <span
        className="pointer-events-none absolute inset-[14%] rounded-full opacity-0 blur-2xl transition-opacity duration-500"
        style={{ backgroundColor: color, opacity: hovered ? 0.14 : 0 }}
        aria-hidden="true"
      />
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className={`relative transition-transform duration-500 ease-smooth ${
          hovered ? "scale-[1.035]" : "scale-100"
        }`}
      >
        <circle
          cx={center}
          cy={center}
          r={inner - Math.max(8, size * 0.045)}
          fill="none"
          stroke="#E4DCCB"
          strokeWidth="1"
        />
        {Array.from({ length: ticks }, (_, index) => {
          const angle = (index / ticks) * Math.PI * 2 - Math.PI / 2;
          const active = index < lit;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          return (
            <motion.line
              key={index}
              x1={center + cos * inner}
              y1={center + sin * inner}
              x2={center + cos * outer}
              y2={center + sin * outer}
              stroke={active ? color : "#E4DCCB"}
              strokeWidth={active ? (hovered ? 3.2 : big ? 2.8 : 2.4) : 1.6}
              strokeLinecap="round"
              className="transition-[stroke-width] duration-300"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: active ? 1 : 0.55 }}
              transition={{
                duration: 0.3,
                delay: reduce ? 0 : (index / ticks) * 0.7,
                ease: EASE,
              }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="display leading-none tracking-[-0.03em]"
          style={{ fontSize: size * (big ? 0.21 : 0.24) }}
        >
          {hovered ? (
            <>
              {value}
              <span className="text-muted" style={{ fontSize: size * 0.105 }}>
                /{total}
              </span>
            </>
          ) : (
            <>
              {Math.round(pct * 100)}
              <span className="text-muted" style={{ fontSize: size * 0.105 }}>
                %
              </span>
            </>
          )}
        </span>
        {sub ? (
          <span
            className="mt-2 font-medium text-muted"
            style={{ fontSize: Math.max(12.5, size * 0.065) }}
          >
            {sub}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export interface VerdictSegment {
  label: string;
  title: string;
  value: number;
  color: string;
}

export function VerdictBar({
  segments,
  active = "all",
  onSelect,
}: {
  segments: VerdictSegment[];
  active?: string;
  onSelect?: (label: string) => void;
}) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const selected = active !== "all" ? segments.find((segment) => segment.label === active) : null;
  const highlight = hovered ?? selected?.label ?? null;
  const focused = segments.find((segment) => segment.label === highlight) ?? null;

  return (
    <div className="mt-6">
      <motion.div
        className="flex h-9 w-full items-center gap-1.5"
        onMouseLeave={() => setHovered(null)}
        role="group"
        aria-label="Verdict split. Select a verdict to filter claims."
        initial={reduce ? false : { opacity: 0, scaleX: 0.96 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.7, ease: EASE }}
        style={{ transformOrigin: "left center" }}
      >
        {total === 0 ? (
          <span className="h-3 w-full rounded-full bg-paper2" aria-hidden="true" />
        ) : (
          segments.map((segment) =>
            segment.value > 0 ? (
              <button
                key={segment.label}
                type="button"
                onClick={() => onSelect?.(segment.label)}
                onMouseEnter={() => setHovered(segment.label)}
                onFocus={() => setHovered(segment.label)}
                onBlur={() => setHovered(null)}
                aria-pressed={active === segment.label}
                aria-label={`${segment.title}: ${segment.value} of ${total} claims`}
                title={`${segment.title}: ${segment.value} of ${total}`}
                className="relative rounded-full outline-offset-4 transition-[height,opacity] duration-300 ease-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal-deep"
                style={{
                  flexGrow: segment.value,
                  flexBasis: 0,
                  backgroundColor: segment.color,
                  height: highlight === segment.label ? 32 : 16,
                  opacity: highlight && highlight !== segment.label ? 0.35 : 1,
                }}
              />
            ) : null,
          )
        )}
      </motion.div>

      <p className="mt-2 min-h-[18px] text-[13px] font-medium text-muted" aria-live="polite">
        {focused
          ? `${focused.title} · ${focused.value} of ${total} claims`
          : "Hover or tap a verdict to filter claims."}
      </p>

      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
        {segments.map((segment) => {
          const isFocused = highlight === segment.label;
          const disabled = segment.value === 0;
          return (
            <li key={segment.label}>
              <button
                type="button"
                onClick={() => onSelect?.(segment.label)}
                onMouseEnter={() => setHovered(segment.label)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(segment.label)}
                onBlur={() => setHovered(null)}
                disabled={disabled}
                aria-pressed={active === segment.label}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors ${
                  isFocused ? "bg-paper" : "hover:bg-paper/60"
                } ${disabled ? "cursor-default opacity-50" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2 text-[14.5px] text-muted">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: segment.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{segment.title}</span>
                </span>
                <span className="text-[14px] font-semibold text-ink">{segment.value}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function StackedBar({
  segments,
  className = "",
}: {
  segments: { label: string; value: number; color: string }[];
  className?: string;
}) {
  const reduce = useReducedMotion();
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const description = segments.map((segment) => `${segment.value} ${segment.label}`).join(", ");

  return (
    <div
      className={`flex h-2.5 w-full overflow-hidden rounded-full bg-paper2 ${className}`}
      role="img"
      aria-label={description || "No claims assessed"}
    >
      {total === 0
        ? null
        : segments
            .filter((segment) => segment.value > 0)
            .map((segment) => (
              <motion.span
                key={segment.label}
                className="h-full first:rounded-l-full last:rounded-r-full"
                style={{ backgroundColor: segment.color }}
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${(segment.value / total) * 100}%` }}
                transition={{ duration: 0.8, ease: EASE }}
              />
            ))}
    </div>
  );
}

export function MeterBar({
  value,
  total,
  color,
  className = "",
}: {
  value: number;
  total: number;
  color: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const pct = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;

  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-paper2 ${className}`} aria-hidden="true">
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={reduce ? false : { width: 0 }}
        animate={{ width: `${pct * 100}%` }}
        transition={{ duration: 0.75, ease: EASE }}
      />
    </div>
  );
}

export function LevelMeter({ rank, tone = "bg-verified" }: { rank: number; tone?: string }) {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          className={`h-[3px] w-3 rounded-full ${step <= rank ? tone : "bg-line"}`}
        />
      ))}
    </span>
  );
}
