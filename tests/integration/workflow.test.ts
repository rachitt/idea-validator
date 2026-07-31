import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AiError, setAiProviderForTesting } from "@/lib/ai";
import { prisma } from "@/lib/db/client";
import { claimNextRun, cancelRun } from "@/lib/jobs/queue";
import { drainQueue } from "@/lib/jobs/worker";
import {
  enqueueIdeaAnalysis,
  executeIdeaAnalysis,
} from "@/workflows/idea-analysis";
import { parseStages } from "@/workflows/stages";

import {
  FakeProvider,
  validAssumptionsOutput,
  validIntakeOutput,
} from "../setup/fake-provider";
import { createProject, createTwoTenants, resetDatabase } from "../setup/fixtures";

let provider: FakeProvider;
let projectId: string;

beforeEach(async () => {
  await resetDatabase();
  provider = new FakeProvider();
  setAiProviderForTesting(provider);

  const { alice, aliceWorkspace } = await createTwoTenants();
  const project = await createProject(aliceWorkspace.id, alice.id);
  projectId = project.id;

  await prisma.project.update({
    where: { id: projectId },
    data: { ideaSummary: "A draft summary.", ideaSummaryConfirmedAt: new Date() },
  });
});

afterEach(() => setAiProviderForTesting(undefined));

function scriptSuccess() {
  provider.pushOutput(validIntakeOutput()).pushOutput(validAssumptionsOutput());
}

describe("idea analysis workflow", () => {
  it("runs every stage and ranks the assumptions it produced", async () => {
    scriptSuccess();

    const runId = await enqueueIdeaAnalysis(projectId);
    await executeIdeaAnalysis(runId);

    const run = await prisma.researchRun.findUniqueOrThrow({
      where: { id: runId },
    });

    expect(run.status).toBe("completed");
    expect(parseStages(run.stages).every((s) => s.status === "completed")).toBe(
      true,
    );

    const assumptions = await prisma.assumption.findMany({
      where: { projectId },
      orderBy: { riskScore: "desc" },
    });

    expect(assumptions).toHaveLength(10);
    // Ranked, not merely stored.
    expect(assumptions[0]!.riskScore).toBeGreaterThan(
      assumptions.at(-1)!.riskScore,
    );
    expect(assumptions.every((a) => a.source === "ai")).toBe(true);
    expect(assumptions.every((a) => a.riskFormulaVersion === "v1")).toBe(true);
  });

  it("returns the project to active and logs research completion", async () => {
    scriptSuccess();

    const runId = await enqueueIdeaAnalysis(projectId);

    expect(
      (await prisma.project.findUniqueOrThrow({ where: { id: projectId } }))
        .status,
    ).toBe("analyzing");

    await executeIdeaAnalysis(runId);

    const project = await prisma.project.findUniqueOrThrow({
      where: { id: projectId },
    });
    expect(project.status).toBe("active");

    const entry = await prisma.decisionLogEntry.findFirstOrThrow({
      where: { projectId, decisionType: "research_completed" },
    });
    expect(entry.suggestedBy).toBe("ai");
    expect(entry.description).toContain("Highest risk:");
  });

  it("does not overwrite an idea summary the founder already confirmed", async () => {
    await prisma.project.update({
      where: { id: projectId },
      data: { ideaSummary: "The founder's own wording." },
    });

    scriptSuccess();
    await executeIdeaAnalysis(await enqueueIdeaAnalysis(projectId));

    const project = await prisma.project.findUniqueOrThrow({
      where: { id: projectId },
    });

    expect(project.ideaSummary).toBe("The founder's own wording.");
  });

  it("reuses a pending run instead of queueing a second one", async () => {
    const first = await enqueueIdeaAnalysis(projectId);
    const second = await enqueueIdeaAnalysis(projectId);

    expect(second).toBe(first);
    expect(await prisma.researchRun.count({ where: { projectId } })).toBe(1);
  });
});

describe("partial failure and resume", () => {
  it("keeps completed stages when a later stage fails", async () => {
    provider
      .pushOutput(validIntakeOutput())
      .pushError(new AiError("overloaded"))
      .pushError(new AiError("overloaded"))
      .pushError(new AiError("overloaded"));

    const runId = await enqueueIdeaAnalysis(projectId);

    await expect(executeIdeaAnalysis(runId)).rejects.toMatchObject({
      code: "overloaded",
    });

    const run = await prisma.researchRun.findUniqueOrThrow({
      where: { id: runId },
    });
    const stages = parseStages(run.stages);

    // "partial", not "failed" — work was completed and preserved.
    expect(run.status).toBe("partial");
    expect(stages.find((s) => s.key === "normalize")?.status).toBe("completed");
    expect(stages.find((s) => s.key === "assumptions")?.status).toBe("failed");
    expect(stages.find((s) => s.key === "assumptions")?.errorCode).toBe(
      "overloaded",
    );
    // The stored message is the user-facing sentence, not a provider payload.
    // CLAUDE.md forbids surfacing raw provider errors.
    expect(run.errorMessage).toBe(
      "The AI provider is temporarily overloaded. This will retry.",
    );
    expect(run.errorMessage).not.toMatch(/status|stack|at .*\(|\{"/i);
  });

  it("resumes from the failed stage without redoing completed work", async () => {
    provider
      .pushOutput(validIntakeOutput())
      .pushError(new AiError("overloaded"))
      .pushError(new AiError("overloaded"))
      .pushError(new AiError("overloaded"));

    const runId = await enqueueIdeaAnalysis(projectId);
    await expect(executeIdeaAnalysis(runId)).rejects.toThrow();

    const callsAfterFirstAttempt = provider.callCount;

    provider.pushOutput(validAssumptionsOutput());
    await executeIdeaAnalysis(runId);

    // Exactly one more provider call: the intake stage was not re-run.
    expect(provider.callCount).toBe(callsAfterFirstAttempt + 1);

    const run = await prisma.researchRun.findUniqueOrThrow({
      where: { id: runId },
    });
    expect(run.status).toBe("completed");
    expect(await prisma.assumption.count({ where: { projectId } })).toBe(10);
  });

  it("is idempotent when the whole workflow is executed twice", async () => {
    scriptSuccess();
    const runId = await enqueueIdeaAnalysis(projectId);
    await executeIdeaAnalysis(runId);

    // No further provider responses queued: a second execution must be a no-op.
    await executeIdeaAnalysis(runId);

    expect(await prisma.assumption.count({ where: { projectId } })).toBe(10);
    expect(provider.callCount).toBe(2);
  });

  it("replaces AI assumptions on re-run but leaves founder-written ones alone", async () => {
    scriptSuccess();
    await executeIdeaAnalysis(await enqueueIdeaAnalysis(projectId));

    await prisma.assumption.create({
      data: {
        projectId,
        statement: "A claim the founder wrote by hand about their own market.",
        category: "customer",
        source: "founder",
      },
    });

    scriptSuccess();
    await executeIdeaAnalysis(await enqueueIdeaAnalysis(projectId));

    const bySource = await prisma.assumption.groupBy({
      by: ["source"],
      where: { projectId },
      _count: true,
    });

    expect(bySource.find((row) => row.source === "founder")?._count).toBe(1);
    expect(bySource.find((row) => row.source === "ai")?._count).toBe(10);
  });

  it("keeps AI assumptions that already have evidence attached", async () => {
    scriptSuccess();
    await executeIdeaAnalysis(await enqueueIdeaAnalysis(projectId));

    const kept = await prisma.assumption.findFirstOrThrow({
      where: { projectId },
    });
    await prisma.evidence.create({
      data: {
        projectId,
        assumptionId: kept.id,
        type: "customer_interview",
        stance: "supporting",
        claim: "An interviewee described this workflow unprompted.",
      },
    });

    scriptSuccess();
    await executeIdeaAnalysis(await enqueueIdeaAnalysis(projectId));

    // Deleting it would have orphaned the evidence.
    expect(
      await prisma.assumption.count({ where: { id: kept.id } }),
    ).toBe(1);
  });
});

describe("cancellation", () => {
  it("stops a run mid-flight and leaves it cancelled", async () => {
    provider.pushOutput(validIntakeOutput());

    const runId = await enqueueIdeaAnalysis(projectId);
    await cancelRun(runId);
    await executeIdeaAnalysis(runId);

    const run = await prisma.researchRun.findUniqueOrThrow({
      where: { id: runId },
    });

    expect(run.status).toBe("cancelled");
    // Cancelled before the first stage ran, so nothing was spent.
    expect(provider.callCount).toBe(0);
  });
});

describe("queue claiming", () => {
  it("hands a queued run to exactly one claimant", async () => {
    await enqueueIdeaAnalysis(projectId);

    const [first, second] = await Promise.all([
      claimNextRun(),
      claimNextRun(),
    ]);

    const claimed = [first, second].filter(Boolean);
    expect(claimed).toHaveLength(1);
  });

  it("increments the attempt count on each claim", async () => {
    const runId = await enqueueIdeaAnalysis(projectId);

    const claim = await claimNextRun();

    expect(claim?.id).toBe(runId);
    expect(claim?.attemptCount).toBe(1);
  });

  it("does not claim a cancelled run", async () => {
    const runId = await enqueueIdeaAnalysis(projectId);
    await cancelRun(runId);

    expect(await claimNextRun()).toBeNull();
  });

  it("drains successfully and reports what it did", async () => {
    scriptSuccess();
    await enqueueIdeaAnalysis(projectId);

    const result = await drainQueue({ maxRuns: 5 });

    expect(result).toMatchObject({ processed: 1, succeeded: 1, failed: 0 });
    expect(await prisma.assumption.count({ where: { projectId } })).toBe(10);
  });

  it("dead-letters a run whose failure will not fix itself", async () => {
    for (let i = 0; i < 3; i += 1) {
      provider.pushError(new AiError("refused"));
    }

    await enqueueIdeaAnalysis(projectId);

    const result = await drainQueue({ maxRuns: 5 });

    expect(result).toMatchObject({ processed: 1, failed: 1, deadLettered: 1 });

    const run = await prisma.researchRun.findFirstOrThrow({
      where: { projectId },
    });
    // Left visible with its error rather than silently retried forever.
    expect(run.status).toBe("failed");
    expect(run.errorCode).toBe("refused");
  });

  it("requeues a transient failure for another attempt", async () => {
    for (let i = 0; i < 3; i += 1) {
      provider.pushError(new AiError("overloaded"));
    }

    await enqueueIdeaAnalysis(projectId);
    const result = await drainQueue({ maxRuns: 1 });

    expect(result).toMatchObject({ failed: 1, deadLettered: 0 });

    const run = await prisma.researchRun.findFirstOrThrow({
      where: { projectId },
    });
    expect(run.status).toBe("queued");
  });
});
