interface LogoProps {
  className?: string;
  markClassName?: string;
  textClassName?: string;
  href?: string;
  label?: string;
  reversed?: boolean;
  onClick?: () => void;
}

export function LogoMark({
  className = "",
  reversed = false,
}: {
  className?: string;
  reversed?: boolean;
}) {
  const body = reversed ? "#F3EEE3" : "#12211C";
  const check = reversed ? "#12211C" : "#F3EEE3";

  return (
    <svg
      viewBox="56 28 144 196"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path fill={body} d="M72 36 H184 A8 8 0 0 1 192 44 V178 H64 V44 A8 8 0 0 1 72 36 Z" />
      <path
        fill="#D98A2B"
        d="M64 178 H192 V196 L176 212 L160 196 L144 212 L128 196 L112 212 L96 196 L80 212 L64 196 Z"
      />
      <path
        d="M96 136 L120 160 L176 104"
        fill="none"
        stroke={check}
        strokeWidth="28"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export default function Logo({
  className = "",
  markClassName = "h-7",
  textClassName = "text-[21px]",
  href = "#top",
  label = "Jobyn home",
  reversed = false,
  onClick,
}: LogoProps) {
  return (
    <a
      href={href}
      onClick={(event) => {
        if (onClick) {
          event.preventDefault();
          onClick();
        }
      }}
      className={`group inline-flex items-center gap-3 ${className}`}
      aria-label={label}
    >
      <LogoMark
        reversed={reversed}
        className={`${markClassName} w-auto shrink-0 transition-transform duration-300 group-hover:-rotate-3`}
      />
      <span
        className={`font-brand font-medium leading-none tracking-[-0.04em] ${textClassName}`}
      >
        jobyn
      </span>
    </a>
  );
}
