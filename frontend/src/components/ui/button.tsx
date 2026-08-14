import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/**
 * shadcn-style button: variants via cva, styling owned in-repo.
 * Colours come from the brand ramp so a button reads the same on the light
 * document surface and the dark marketing surface.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold " +
    "transition-all duration-150 disabled:pointer-events-none disabled:opacity-40 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 " +
    "[&_svg]:size-4 [&_svg]:shrink-0 active:translate-y-px",
  {
    variants: {
      variant: {
        primary:
          "bg-brand-500 text-brand-950 shadow-sm hover:bg-brand-400 " +
          "hover:shadow-[0_6px_20px_rgb(23_163_148/0.35)]",
        solid:
          "bg-[var(--seal)] text-[var(--seal-ink)] hover:opacity-90",
        outline:
          "border border-[var(--rule)] bg-transparent text-[var(--ink)] hover:bg-[var(--paper-sunk)]",
        ghost: "bg-transparent text-[var(--ink-70)] hover:bg-[var(--paper-sunk)]",
        onDark:
          "border border-white/25 bg-white/5 text-[var(--on-seal)] backdrop-blur-sm hover:bg-white/10",
      },
      size: {
        sm: "h-8 px-3 text-[0.8rem]",
        md: "h-10 px-4 text-[0.9rem]",
        lg: "h-12 px-6 text-[1rem]",
        block: "h-11 w-full px-4 text-[0.9rem]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
