import type { ReactNode } from "react";

type PageHeaderProps = {
  /** design.md level 1: the page title and, where there is one, the decision. */
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl leading-tight font-semibold text-ink">{title}</h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[0.9375rem] text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
