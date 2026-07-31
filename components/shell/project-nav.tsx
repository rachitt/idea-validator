"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils/cn";

const SECTIONS = [
  { segment: "", label: "Overview" },
  { segment: "assumptions", label: "Assumptions" },
  { segment: "evidence", label: "Evidence" },
  { segment: "analysis", label: "Analysis" },
  { segment: "experiments", label: "Experiments" },
  { segment: "decision-log", label: "Decision Log" },
] as const;

/**
 * Vertical on desktop, a horizontal scroller on small screens
 * (design.md, "Information Architecture" and "Responsive Behavior").
 */
export function ProjectNav({ projectId }: { projectId: string }) {
  const pathname = usePathname();
  const base = `/projects/${projectId}`;

  return (
    <nav aria-label="Project sections">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {SECTIONS.map((section) => {
          const href = section.segment ? `${base}/${section.segment}` : base;
          const isCurrent = pathname === href;

          return (
            <li key={section.label}>
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "block rounded-control px-3 py-1.5 text-[0.9375rem] whitespace-nowrap transition-colors",
                  isCurrent
                    ? "bg-action-soft font-medium text-action"
                    : "text-ink-muted hover:bg-surface-sunken hover:text-ink",
                )}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
