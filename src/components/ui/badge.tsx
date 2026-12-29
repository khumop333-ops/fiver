import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium [font-variant-numeric:tabular-nums]",
  {
    variants: {
      variant: {
        default: "border-ink bg-ink text-white",
        teal: "border-teal/20 bg-teal-soft text-teal",
        amber: "border-amber/20 bg-amber-soft text-amber",
        crimson: "border-crimson/20 bg-crimson-soft text-crimson",
        outline: "border-line bg-white text-muted",
        surface: "border-line bg-surface text-ink",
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
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
