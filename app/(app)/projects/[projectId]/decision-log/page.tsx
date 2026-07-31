import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requireProjectAccess } from "@/lib/auth/access";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

export const metadata: Metadata = { title: "Decision log" };

export default async function DecisionLogPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  try {
    await requireProjectAccess(user.id, projectId, "project.view");
  } catch (error) {
    if (isAccessError(error)) {
      notFound();
    }
    throw error;
  }

  const entries = await prisma.decisionLogEntry.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      decisionType: true,
      title: true,
      description: true,
      rationale: true,
      suggestedBy: true,
      createdAt: true,
      correctsEntryId: true,
      confirmedBy: { select: { name: true, email: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Decision log"
        description="Append-only. Corrections are added as new entries that reference what they supersede."
      />

      {entries.length === 0 ? (
        <EmptyState title="Nothing recorded yet">
          Confirmations, score changes, completed experiments, and status
          changes are written here as they happen.
        </EmptyState>
      ) : (
        <ol className="relative flex flex-col gap-0 border-l border-border-subtle pl-6">
          {entries.map((entry) => (
            <li key={entry.id} className="relative pb-6 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[1.8125rem] size-2 rounded-full bg-border-strong ring-4 ring-canvas"
              />

              <div className="flex flex-wrap items-baseline gap-2">
                <p className="font-medium text-ink">{entry.title}</p>
                <Badge tone={entry.suggestedBy === "ai" ? "action" : "neutral"}>
                  {entry.suggestedBy === "ai"
                    ? "AI suggested"
                    : entry.suggestedBy === "user"
                      ? "You confirmed"
                      : "System"}
                </Badge>
                {entry.correctsEntryId ? (
                  <Badge tone="caution">Correction</Badge>
                ) : null}
              </div>

              <p className="mt-1 font-mono text-[0.8125rem] text-ink-faint">
                {entry.createdAt.toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
                {entry.confirmedBy
                  ? ` · ${entry.confirmedBy.name ?? entry.confirmedBy.email}`
                  : ""}
              </p>

              {entry.description ? (
                <p className="mt-2 text-[0.9375rem] text-ink-muted">
                  {entry.description}
                </p>
              ) : null}

              {entry.rationale ? (
                <p className="mt-1 text-[0.875rem] text-ink-muted">
                  {entry.rationale}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
