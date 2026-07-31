"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils/cn";

/** Primary navigation, in the order design.md lists it. */
const SECTIONS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/projects", label: "Projects" },
  { href: "/experiments", label: "Experiments" },
  { href: "/evidence", label: "Evidence Library" },
  { href: "/templates", label: "Templates" },
  { href: "/settings", label: "Settings" },
] as const;

export function GlobalNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="-mb-px overflow-x-auto">
      <ul className="flex items-stretch gap-1">
        {SECTIONS.map((section) => {
          const isCurrent =
            pathname === section.href || pathname.startsWith(`${section.href}/`);

          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center border-b-2 px-3 text-[0.9375rem] whitespace-nowrap transition-colors",
                  isCurrent
                    ? "border-action font-medium text-ink"
                    : "border-transparent text-ink-muted hover:border-border-strong hover:text-ink",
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
