import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExperimentStatusBadge } from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireProjectAccess } from "@/lib/auth/access";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { EVIDENCE_STRENGTH_LABEL } from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Experiments" };

export default async function ProjectExperimentsPage({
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

  const experiments = await prisma.experiment.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      assumption: { select: { id: true, statement: true } },
      _count: { select: { results: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Experiments"
        description="Tests with thresholds decided in advance, so the result cannot be argued after the fact."
      />

      {experiments.length === 0 ? (
        <EmptyState title="No experiments yet">
          Start with the riskiest unverified assumption. The system can generate
          a test with measurable thresholds.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {experiments.map((experiment) => (
            <Card key={experiment.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{experiment.title}</CardTitle>
                  <ExperimentStatusBadge status={experiment.status} />
                </div>
                {experiment.assumption ? (
                  <p className="text-[0.875rem] text-ink-muted">
                    Tests: {experiment.assumption.statement}
                  </p>
                ) : null}
              </CardHeader>

              <CardBody>
                <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  <Detail label="Hypothesis" value={experiment.hypothesis} />
                  <Detail
                    label="Participant"
                    value={experiment.participantProfile}
                  />
                  <Detail
                    label="Succeeds if"
                    value={experiment.successThreshold}
                    mono
                  />
                  <Detail
                    label="Fails if"
                    value={experiment.failureThreshold}
                    mono
                  />
                  <Detail
                    label="Timebox"
                    value={`${experiment.timeboxDays} days`}
                    mono
                  />
                  <Detail
                    label="Expected evidence"
                    value={
                      EVIDENCE_STRENGTH_LABEL[experiment.expectedEvidenceStrength]
                    }
                  />
                </dl>
              </CardBody>

              <div className="border-t border-border-subtle bg-surface-sunken px-5 py-2.5">
                <p className="font-mono text-[0.8125rem] text-ink-muted tabular">
                  {experiment._count.results} results recorded
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-[0.8125rem] font-medium text-ink-faint">{label}</dt>
      <dd
        className={`text-[0.9375rem] text-ink ${mono ? "font-mono tabular" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}
