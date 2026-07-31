import type { Metadata } from "next";
import { AlertTriangle, ArrowRight, Plus } from "lucide-react";
import Link from "next/link";

import { ConfidenceBand } from "@/components/domain/confidence-band";
import {
  EvidenceStanceBadge,
  ProjectStatusBadge,
} from "@/components/domain/status-badge";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/session";
import {
  getContinueValidating,
  getNeedsAttention,
  getRecentEvidence,
} from "@/lib/dashboard/queries";
import {
  EVIDENCE_STRENGTH_LABEL,
  EVIDENCE_TYPE_LABEL,
  RECOMMENDATION_LABEL,
} from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();

  const [projects, attention, evidence] = await Promise.all([
    getContinueValidating(user.id),
    getNeedsAttention(user.id),
    getRecentEvidence(user.id),
  ]);

  const firstName = user.name?.split(" ")[0] ?? "there";

  return (
    <>
      <PageHeader
        title={`Good to see you, ${firstName}`}
        description="What is uncertain, why it matters, and what to test next."
        actions={
          <Button asChild>
            <Link href="/projects/new">
              <Plus aria-hidden="true" className="size-4" />
              New project
            </Link>
          </Button>
        }
      />

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          action={
            <Button asChild>
              <Link href="/projects/new">Create a project</Link>
            </Button>
          }
        >
          Create a project to turn an idea into assumptions, evidence, and a
          validation plan.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-10">
          {attention.length > 0 ? (
            <section aria-labelledby="needs-attention">
              <h2
                id="needs-attention"
                className="mb-3 flex items-center gap-2 text-[0.9375rem] font-semibold text-ink"
              >
                <AlertTriangle
                  aria-hidden="true"
                  className="size-4 text-caution"
                />
                Needs attention
              </h2>
              <ul className="flex flex-col gap-2">
                {attention.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-card border bg-surface px-4 py-3 transition-colors hover:bg-surface-sunken ${
                        item.tone === "contradict"
                          ? "border-contradict-border"
                          : "border-caution-border"
                      }`}
                    >
                      <span className="font-medium text-ink">
                        {item.headline}
                      </span>
                      <span className="font-mono text-[0.8125rem] text-ink-faint">
                        {item.projectName}
                      </span>
                      <span className="w-full text-[0.875rem] text-ink-muted">
                        {item.detail}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="continue-validating">
            <h2
              id="continue-validating"
              className="mb-3 text-[0.9375rem] font-semibold text-ink"
            >
              Continue validating
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {projects.map((project) => (
                <Card key={project.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle>
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:underline underline-offset-4"
                        >
                          {project.name}
                        </Link>
                      </CardTitle>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    {project.recommendation ? (
                      <p className="font-serif text-[1.0625rem] leading-snug text-ink">
                        {RECOMMENDATION_LABEL[project.recommendation]}
                      </p>
                    ) : null}
                  </CardHeader>

                  <CardBody className="flex flex-col gap-4">
                    <ConfidenceBand
                      score={project.opportunityScore}
                      confidence={project.evidenceConfidence}
                    />

                    <dl className="flex flex-col gap-3 border-t border-border-subtle pt-3">
                      <div>
                        <dt className="text-[0.8125rem] font-medium text-ink-faint">
                          Riskiest assumption
                        </dt>
                        <dd className="text-[0.9375rem] text-ink">
                          {project.riskiestAssumption ? (
                            <>
                              {project.riskiestAssumption.statement}
                              <span className="ml-2 font-mono text-[0.8125rem] text-ink-muted tabular">
                                risk {project.riskiestAssumption.riskScore}
                              </span>
                            </>
                          ) : (
                            <span className="text-ink-muted">
                              None ranked yet.
                            </span>
                          )}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[0.8125rem] font-medium text-ink-faint">
                          Next experiment
                        </dt>
                        <dd className="text-[0.9375rem] text-ink">
                          {project.nextExperiment?.title ?? (
                            <span className="text-ink-muted">
                              None designed yet.
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </CardBody>

                  <div className="flex items-center justify-between border-t border-border-subtle bg-surface-sunken px-5 py-2.5">
                    <p className="font-mono text-[0.8125rem] text-ink-muted tabular">
                      {project._count.assumptions} assumptions ·{" "}
                      {project._count.evidence} evidence
                    </p>
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex items-center gap-1 text-[0.875rem] font-medium text-action hover:underline underline-offset-4"
                    >
                      Open
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          <section aria-labelledby="recent-evidence">
            <h2
              id="recent-evidence"
              className="mb-3 text-[0.9375rem] font-semibold text-ink"
            >
              Recent evidence
            </h2>
            {evidence.length === 0 ? (
              <EmptyState title="No evidence yet">
                Evidence appears here once research runs or you record a result
                by hand. Contradicting evidence is shown as prominently as
                supporting evidence.
              </EmptyState>
            ) : (
              <ul className="flex flex-col gap-2">
                {evidence.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-card border border-border-subtle bg-surface px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <EvidenceStanceBadge stance={item.stance} />
                      <span className="font-mono text-[0.8125rem] text-ink-muted">
                        {EVIDENCE_TYPE_LABEL[item.type]} ·{" "}
                        {EVIDENCE_STRENGTH_LABEL[item.strength]}
                      </span>
                      <Link
                        href={`/projects/${item.project.id}/evidence`}
                        className="ml-auto font-mono text-[0.8125rem] text-ink-faint hover:underline underline-offset-4"
                      >
                        {item.project.name}
                      </Link>
                    </div>
                    <p className="mt-2 text-[0.9375rem] text-ink">
                      {item.claim}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
