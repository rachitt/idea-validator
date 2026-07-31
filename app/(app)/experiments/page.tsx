import type { Metadata } from "next";
import Link from "next/link";

import { ExperimentStatusBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";

export const metadata: Metadata = { title: "Experiments" };

export default async function AllExperimentsPage() {
  const user = await requireUser();

  const experiments = await prisma.experiment.findMany({
    where: { project: { workspace: { members: { some: { userId: user.id } } } } },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    select: {
      id: true,
      title: true,
      status: true,
      dueDate: true,
      timeboxDays: true,
      successThreshold: true,
      project: { select: { id: true, name: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Experiments"
        description="Every test across your projects, so nothing quietly runs past its timebox."
      />

      {experiments.length === 0 ? (
        <EmptyState title="No experiments yet">
          Experiments are created inside a project, against the assumption they
          are meant to test. Open a project to design your first one.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {experiments.map((experiment) => (
            <li
              key={experiment.id}
              className="rounded-card border border-border-subtle bg-surface px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <ExperimentStatusBadge status={experiment.status} />
                <Link
                  href={`/projects/${experiment.project.id}/experiments`}
                  className="font-medium text-ink hover:underline underline-offset-4"
                >
                  {experiment.title}
                </Link>
                <span className="ml-auto font-mono text-[0.8125rem] text-ink-faint">
                  {experiment.project.name}
                </span>
              </div>
              <p className="mt-1.5 font-mono text-[0.8125rem] text-ink-muted tabular">
                Succeeds if {experiment.successThreshold} ·{" "}
                {experiment.timeboxDays} day timebox
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
