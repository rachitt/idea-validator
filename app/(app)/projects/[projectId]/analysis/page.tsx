import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/shell/page-header";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireProjectAccess } from "@/lib/auth/access";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { RECOMMENDATION_LABEL } from "@/lib/domain/labels";

export const metadata: Metadata = { title: "Analysis" };

export default async function AnalysisPage({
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

  const analysis = await prisma.analysis.findFirst({
    where: { projectId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader
        title="Analysis"
        description="The strongest case for this idea and the strongest case against it, side by side."
      />

      {!analysis ? (
        <EmptyState title="No analysis yet">
          Analysis runs after evidence has been collected. It keeps the
          supporting and skeptical arguments separate rather than averaging them
          into a verdict.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Organised by argument, not by agent (design.md, "Analysis Screen"). */}
          <Card>
            <CardHeader>
              <CardTitle>Why this may work</CardTitle>
            </CardHeader>
            <CardBody>
              <p className="font-serif text-[1.0625rem] leading-relaxed text-ink">
                {analysis.supportingArgument}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Why this may fail</CardTitle>
            </CardHeader>
            <CardBody>
              <p className="font-serif text-[1.0625rem] leading-relaxed text-ink">
                {analysis.skepticalArgument}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>What remains unknown</CardTitle>
            </CardHeader>
            <CardBody>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] text-ink">
                {asStringArray(analysis.unresolvedQuestions).map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Strategic options</CardTitle>
            </CardHeader>
            <CardBody>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] text-ink">
                {asStringArray(analysis.strategicOptions).map((option) => (
                  <li key={option}>{option}</li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border-subtle pt-3 text-[0.9375rem] text-ink">
                <span className="text-ink-faint">Recommended: </span>
                {RECOMMENDATION_LABEL[analysis.recommendation]}
                <span className="ml-2 font-mono text-[0.8125rem] text-ink-muted tabular">
                  confidence {analysis.confidence}%
                </span>
              </p>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}

/** Analysis list fields are stored as JSON; treat anything unexpected as empty. */
function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}
