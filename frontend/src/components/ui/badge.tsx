import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold leading-none",
  {
    variants: {
      variant: {
        default: "border-line bg-surface text-muted",
        ink: "border-ink/20 bg-ink text-paper",
        signal: "border-signal-deep/30 bg-signal/35 text-signal-deep",
        amber: "border-accent/35 bg-accent/10 text-accent-deep",
        supported: "border-verified/30 bg-verified/[0.07] text-verified",
        partial: "border-partial/30 bg-partial/[0.07] text-partial",
        insufficient: "border-insufficient/30 bg-insufficient/[0.07] text-insufficient",
        contradicted: "border-contradicted/30 bg-contradicted/[0.07] text-contradicted",
        outline: "border-ink/20 text-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
