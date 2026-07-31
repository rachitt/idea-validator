import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ConfidenceBand } from "@/components/domain/confidence-band";
import { AssumptionStatusBadge } from "@/components/domain/status-badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import {
  ASSUMPTION_CATEGORY_LABEL,
  RECOMMENDATION_LABEL,
  RECOMMENDATION_TONE,
  type Tone,
} from "@/lib/domain/labels";
import { getProject } from "@/lib/projects/service";
import { composeIdeaSummaryDraft } from "@/lib/projects/summary";

import { ConfirmSummaryForm } from "./confirm-summary-form";

export const metadata: Metadata = { title: "Overview" };

const FIELD_LABELS: Record<string, string> = {
  targetCustomer: "target customer",
  problem: "problem",
  proposedSolution: "proposed solution",
};

const BANNER_TONE: Record<Tone, string> = {
  support: "border-support-border bg-support-soft",
  contradict: "border-contradict-border bg-contradict-soft",
  caution: "border-caution-border bg-caution-soft",
  action: "border-action-border bg-action-soft",
  neutral: "border-border-strong bg-surface-sunken",
};

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  let project;

  try {
    project = await getProject(user.id, projectId);
  } catch (error) {
    if (isAccessError(error)) {
      notFound();
    }
    throw error;
  }

  const [riskiest, nextExperiment, evidenceBalance, recentDecisions] =
    await Promise.all([
      prisma.assumption.findFirst({
        where: { projectId, status: { in: ["unverified", "testing"] } },
        orderBy: { riskScore: "desc" },
        select: {
          id: true,
          statement: true,
          category: true,
          status: true,
          riskScore: true,
          rationale: true,
          _count: { select: { evidence: true } },
        },
      }),
      prisma.experiment.findFirst({
        where: { projectId, status: { in: ["draft", "ready", "running"] } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          hypothesis: true,
          participantProfile: true,
          successThreshold: true,
          timeboxDays: true,
          estimatedEffort: true,
        },
      }),
      prisma.evidence.groupBy({
        by: ["stance"],
        where: { projectId, verificationStatus: { not: "rejected" } },
        _count: true,
      }),
      prisma.decisionLogEntry.findMany({
        where: { projectId },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: { id: true, title: true, createdAt: true, suggestedBy: true },
      }),
    ]);

  const needsConfirmation = project.ideaSummaryConfirmedAt === null;
  const tone: Tone = project.recommendation
    ? RECOMMENDATION_TONE[project.recommendation]
    : "caution";

  const counts = Object.fromEntries(
    evidenceBalance.map((row) => [row.stance, row._count]),
  );

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Decision banner */}
      <div className={`rounded-card border px-5 py-4 ${BANNER_TONE[tone]}`}>
        <p className="font-mono text-[0.8125rem] tracking-wide text-ink-muted uppercase">
          Current recommendation
        </p>
        <p className="mt-1.5 font-serif text-xl leading-snug text-ink">
          {project.recommendation
            ? RECOMMENDATION_LABEL[project.recommendation]
            : "Evidence is insufficient"}
        </p>
        <p className="mt-2 max-w-2xl text-[0.9375rem] text-ink-muted">
          {project.recommendationRationale ??
            (needsConfirmation
              ? "Confirm the idea summary below to begin. Nothing is analyzed until you do."
              : "No evidence has been collected yet, so there is nothing to base a recommendation on.")}
        </p>
        <p className="mt-3 font-mono text-[0.8125rem] text-ink-faint">
          Updated {formatDateTime(project.updatedAt)}
        </p>
      </div>

      {needsConfirmation ? (
        <Card>
          <CardHeader>
            <CardTitle>Confirm your idea summary</CardTitle>
            <p className="text-[0.875rem] text-ink-muted">
              Drafted from what you entered. No claims have been added.
            </p>
          </CardHeader>
          <CardBody>
            <ConfirmSummaryForm
              projectId={project.id}
              draftSummary={
                project.ideaSummary ?? composeIdeaSummaryDraft(project)
              }
              missingFields={project.missingAnalysisFields.map(
                (field) => FIELD_LABELS[field] ?? field,
              )}
            />
          </CardBody>
        </Card>
      ) : null}

      {/* 2. Key metrics */}
      <Card>
        <CardHeader>
          <CardTitle>Opportunity and confidence</CardTitle>
          <p className="text-[0.875rem] text-ink-muted">
            These are two separate readings. A high opportunity score with low
            confidence means the idea looks attractive and remains unproven.
          </p>
        </CardHeader>
        <CardBody>
          <ConfidenceBand
            score={project.opportunityScore}
            confidence={project.evidenceConfidence}
          />
        </CardBody>
      </Card>

      {/* 3. Riskiest assumption */}
      <Card>
        <CardHeader>
          <CardTitle>Riskiest assumption</CardTitle>
        </CardHeader>
        <CardBody>
          {riskiest ? (
            <div className="flex flex-col gap-3">
              <p className="text-[1.0625rem] leading-snug text-ink">
                {riskiest.statement}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <AssumptionStatusBadge status={riskiest.status} />
                <span className="font-mono text-[0.8125rem] text-ink-muted tabular">
                  {ASSUMPTION_CATEGORY_LABEL[riskiest.category]} · risk{" "}
                  {riskiest.riskScore} · {riskiest._count.evidence} evidence
                </span>
              </div>
              {riskiest.rationale ? (
                <p className="text-[0.9375rem] text-ink-muted">
                  {riskiest.rationale}
                </p>
              ) : null}
            </div>
          ) : (
            <EmptyState title="No assumptions yet">
              Assumptions are extracted once you confirm the idea summary. Each
              one is ranked by how much damage it would do if it turned out to
              be false.
            </EmptyState>
          )}
        </CardBody>
      </Card>

      {/* 4. Next best experiment */}
      <Card>
        <CardHeader>
          <CardTitle>Next best experiment</CardTitle>
        </CardHeader>
        <CardBody>
          {nextExperiment ? (
            <div className="flex flex-col gap-3">
              <p className="text-[1.0625rem] leading-snug text-ink">
                {nextExperiment.title}
              </p>
              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                <Detail label="Hypothesis" value={nextExperiment.hypothesis} />
                <Detail
                  label="Target"
                  value={nextExperiment.participantProfile}
                />
                <Detail
                  label="Succeeds if"
                  value={nextExperiment.successThreshold}
                  mono
                />
                <Detail
                  label="Timebox"
                  value={`${nextExperiment.timeboxDays} days`}
                  mono
                />
              </dl>
            </div>
          ) : (
            <EmptyState title="No experiments yet">
              Start with the riskiest unverified assumption. The system can
              generate a test with measurable thresholds.
            </EmptyState>
          )}
        </CardBody>
      </Card>

      {/* 5. Evidence balance */}
      <Card>
        <CardHeader>
          <CardTitle>Evidence balance</CardTitle>
        </CardHeader>
        <CardBody>
          <dl className="grid grid-cols-3 gap-4">
            <Balance
              label="Supporting"
              count={counts.supporting ?? 0}
              className="text-support"
            />
            <Balance
              label="Contradicting"
              count={counts.contradicting ?? 0}
              className="text-contradict"
            />
            <Balance
              label="Context"
              count={counts.neutral ?? 0}
              className="text-ink-muted"
            />
          </dl>
          <p className="mt-4 text-[0.875rem] text-ink-muted">
            <Link
              href={`/projects/${project.id}/evidence`}
              className="text-action underline underline-offset-4"
            >
              Open the evidence library
            </Link>{" "}
            to review sources and reject anything that does not hold up.
          </p>
        </CardBody>
      </Card>

      {/* 6. Recent changes */}
      <Card>
        <CardHeader>
          <CardTitle>Recent changes</CardTitle>
        </CardHeader>
        <CardBody>
          {recentDecisions.length === 0 ? (
            <p className="text-[0.9375rem] text-ink-muted">
              Nothing has changed yet. Score and decision changes are recorded
              here with their cause.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentDecisions.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-2 last:border-b-0 last:pb-0"
                >
                  <span className="text-[0.9375rem] text-ink">
                    {entry.title}
                  </span>
                  <span className="font-mono text-[0.8125rem] text-ink-faint">
                    {entry.suggestedBy} · {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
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

function Balance({
  label,
  count,
  className,
}: {
  label: string;
  count: number;
  className: string;
}) {
  return (
    <div>
      <dt className="text-[0.8125rem] font-medium text-ink-faint">{label}</dt>
      <dd className={`font-mono text-2xl tabular ${className}`}>{count}</dd>
    </div>
  );
}

function formatDateTime(value: Date): string {
  return value.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
