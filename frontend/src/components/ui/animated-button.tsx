import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";

type Tone = "signal" | "ink";
type Size = "sm" | "default" | "lg";

const tones: Record<Tone, string> = {
  signal: "bg-signal text-ink shadow-button hover:bg-[#c9e84a]",
  ink: "bg-ink text-paper hover:bg-ink2",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-[14px]",
  default: "h-12 px-5 text-[15.5px]",
  lg: "h-[54px] px-7 text-[16.5px]",
};

interface AnimatedButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd" | "onAnimationIteration"
  > {
  tone?: Tone;
  size?: Size;
}

/**
 * Primary action button with the VengeanceUI animated-button treatment:
 * a masked highlight sweeps across the label and a thin light travels the
 * border. Adapted to the jobyn.ai palette, sizes and reduced-motion rules.
 */
const AnimatedButton = React.forwardRef<HTMLButtonElement, AnimatedButtonProps>(
  ({ children, className, tone = "signal", size = "default", type = "button", ...props }, ref) => {
    const reduce = useReducedMotion();

    return (
      <motion.button
        ref={ref}
        type={type}
        whileHover={reduce ? undefined : { scale: 1.01 }}
        whileTap={reduce ? undefined : { scale: 0.97 }}
        transition={{ type: "spring", stiffness: 500, damping: 30, mass: 0.5 }}
        className={cn(
          "group relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl font-semibold tracking-[-0.005em] transition-colors duration-200 disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-deep focus-visible:ring-offset-2 focus-visible:ring-offset-paper [&_svg]:shrink-0",
          tones[tone],
          sizes[size],
          className,
        )}
        {...props}
      >
        <motion.span
          className="relative z-10 inline-flex items-center justify-center gap-2"
          style={
            reduce
              ? undefined
              : {
                  WebkitMaskImage:
                    "linear-gradient(-75deg, #fff calc(var(--mask-x) + 18%), transparent calc(var(--mask-x) + 28%), #fff calc(var(--mask-x) + 100%))",
                  maskImage:
                    "linear-gradient(-75deg, #fff calc(var(--mask-x) + 18%), transparent calc(var(--mask-x) + 28%), #fff calc(var(--mask-x) + 100%))",
                }
          }
          initial={reduce ? undefined : ({ ["--mask-x" as string]: "100%" } as never)}
          animate={reduce ? undefined : ({ ["--mask-x" as string]: "-100%" } as never)}
          transition={{ repeat: Infinity, duration: 1.5, ease: "linear", repeatDelay: 1.8 }}
        >
          {children}
        </motion.span>

        {reduce ? null : (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] p-px"
            style={{
              background:
                "linear-gradient(-75deg, transparent 30%, rgba(255,255,255,0.72) 50%, transparent 70%)",
              backgroundSize: "200% 100%",
              mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
              WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
              maskComposite: "exclude",
              WebkitMaskComposite: "xor",
            }}
            initial={{ backgroundPosition: "100% 0", opacity: 0 }}
            animate={{ backgroundPosition: ["100% 0", "0% 0"], opacity: [0, 1, 0] }}
            transition={{ duration: 1.5, ease: "linear", repeat: Infinity, repeatDelay: 1.8 }}
          />
        )}
      </motion.button>
    );
  },
);

AnimatedButton.displayName = "AnimatedButton";

export default AnimatedButton;
