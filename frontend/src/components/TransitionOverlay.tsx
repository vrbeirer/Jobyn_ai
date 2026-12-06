import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LogoMark } from "./Logo";

export default function TransitionOverlay({ show }: { show: boolean }) {
  const reduce = useReducedMotion();

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="transition"
          initial={reduce ? { opacity: 0 } : { y: "100%" }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: "-100%" }}
          transition={{ duration: reduce ? 0.2 : 0.68, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-ink text-paper"
          role="status"
          aria-live="polite"
        >
          <div className="pointer-events-none absolute inset-0 dark-grid opacity-60" aria-hidden="true" />
          <div className="relative flex flex-col items-center px-6 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-paper/55">
              jobyn<span className="text-signal">.</span>ai
            </p>
            <LogoMark reversed className="mt-7 h-16 w-auto animate-float" />
            <p className="mt-8 max-w-[560px] text-balance text-[clamp(2rem,4vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.045em]">
              Preparing your private lab
            </p>
            <div className="mt-9 h-1 w-[240px] overflow-hidden rounded-full bg-paper/15">
              <div className="loading-bar h-full w-[38%] rounded-full bg-gradient-to-r from-signal/35 via-signal to-signal" />
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
