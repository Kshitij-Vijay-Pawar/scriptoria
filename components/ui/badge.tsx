import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-border-subtle bg-surface text-ink-secondary",
        ink: "border-accent-ink/20 bg-accent-ink/10 text-accent-ink",
        seal: "border-accent-seal/25 bg-accent-seal/10 text-accent-seal",
        success: "border-status-success/25 bg-status-success/10 text-status-success",
        warning: "border-status-warning/25 bg-status-warning/10 text-status-warning",
        danger: "border-status-danger/25 bg-status-danger/10 text-status-danger",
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

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
