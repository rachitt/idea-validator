import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-control border px-2 py-0.5 text-[0.8125rem] leading-5 font-medium [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        support:
          "border-support-border bg-support-soft text-support",
        contradict:
          "border-contradict-border bg-contradict-soft text-contradict",
        caution: "border-caution-border bg-caution-soft text-caution",
        action: "border-action-border bg-action-soft text-action",
        neutral:
          "border-border-strong bg-surface-sunken text-ink-muted",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { icon?: ReactNode };

/**
 * Status is carried by an icon and a word, never by colour alone
 * (design.md, "Color semantics"; spec.md section 16).
 */
export function Badge({ className, tone, icon, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone }), className)} {...props}>
      {icon}
      {children}
    </span>
  );
}
