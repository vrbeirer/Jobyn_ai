import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[15.5px] font-semibold tracking-[-0.005em] transition-all duration-200 disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-deep focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:translate-y-px [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-ink text-paper hover:bg-ink2",
        signal: "bg-signal text-ink shadow-button hover:bg-[#c9e84a]",
        amber: "bg-accent text-ink hover:bg-[#e39a45]",
        outline:
          "border border-ink/20 bg-transparent text-ink hover:border-ink/50 hover:bg-ink/[0.04]",
        paper:
          "border border-paper/25 bg-transparent text-paper hover:border-paper/60 hover:bg-paper/[0.08]",
        ghost: "text-ink hover:bg-ink/[0.06]",
        quiet:
          "text-muted hover:text-ink text-[13.5px] font-medium",
        link: "text-ink underline decoration-signal-deep decoration-2 underline-offset-4 hover:text-signal-deep",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-10 px-4 text-[14px]",
        lg: "h-[54px] px-7 text-[16.5px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
