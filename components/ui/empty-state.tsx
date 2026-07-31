import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

type EmptyStateProps = {
  title: string;
  /** What to do next. design.md: "Empty states should teach the next action." */
  children: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  children,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-dashed border-border-strong bg-surface-sunken px-6 py-10 text-center",
        className,
      )}
    >
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-prose text-[0.9375rem] text-ink-muted">
        {children}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
