import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { setAiProviderForTesting } from "@/lib/ai";
import {
  EvidenceLossNotConfirmedError,
  createAssumption,
  deleteAssumption,
  listAssumptions,
  updateAssumption,
} from "@/lib/assumptions/service";
import { prisma } from "@/lib/db/client";
import { ProjectNotReadyError } from "@/lib/projects/service";
import { cancel, retryRun, startAnalysis } from "@/lib/runs/service";

import { FakeProvider } from "../setup/fake-provider";
import {
  addMember,
  createProject,
  createTwoTenants,
  createUser,
  resetDatabase,
} from "../setup/fixtures";

let alice: { id: string };
let mallory: { id: string };
let workspaceId: string;
let projectId: string;

beforeEach(async () => {
  await resetDatabase();
  setAiProviderForTesting(new FakeProvider());

  const tenants = await createTwoTenants();
  alice = tenants.alice;
  mallory = tenants.mallory;
  workspaceId = tenants.aliceWorkspace.id;
  projectId = tenants.aliceProject.id;
});

afterEach(() => setAiProviderForTesting(undefined));

const NEW_ASSUMPTION = {
  statement: "Agency owners approve recurring software spend without a committee.",
  category: "buyer" as const,
  importanceScore: 80,
  uncertaintyScore: 70,
  dependencyScore: 40,
};

describe("assumption authorization", () => {
  it("does not let another tenant list assumptions", async () => {
    await expect(
      listAssumptions(mallory.id, projectId),
    ).rejects.toMatchObject({ failure: "not_found" });
  });

  it("does not let another tenant create an assumption", async () => {
    await expect(
      createAssumption(mallory.id, projectId, NEW_ASSUMPTION),
    ).rejects.toMatchObject({ failure: "not_found" });

    expect(await prisma.assumption.count({ where: { projectId } })).toBe(0);
  });

  it("does not let a viewer create, edit, or delete", async () => {
    const viewer = await createUser("Vera Viewer");
    await addMember(workspaceId, viewer.id, "viewer");

    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    await expect(
      createAssumption(viewer.id, projectId, NEW_ASSUMPTION),
    ).rejects.toMatchObject({ failure: "forbidden" });

    await expect(
      updateAssumption(viewer.id, created.id, { status: "supported" }),
    ).rejects.toMatchObject({ failure: "forbidden" });

    await expect(
      deleteAssumption(viewer.id, created.id, false),
    ).rejects.toMatchObject({ failure: "forbidden" });

    // Viewers can still read.
    await expect(listAssumptions(viewer.id, projectId)).resolves.toHaveLength(1);
  });

  it("does not let another tenant edit an assumption by id", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    await expect(
      updateAssumption(mallory.id, created.id, { statement: "Hijacked wording" }),
    ).rejects.toMatchObject({ failure: "not_found" });

    const unchanged = await prisma.assumption.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(unchanged.statement).toBe(NEW_ASSUMPTION.statement);
  });
});

describe("assumption scoring on write", () => {
  it("scores a founder-written assumption immediately", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    expect(created.source).toBe("founder");
    expect(created.riskScore).toBeGreaterThan(0);
    expect(created.riskFormulaVersion).toBe("v1");
  });

  it("recomputes risk when a scoring input changes", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    const raised = await updateAssumption(alice.id, created.id, {
      uncertaintyScore: 100,
    });
    expect(raised.riskScore).toBeGreaterThan(created.riskScore);

    const lowered = await updateAssumption(alice.id, created.id, {
      uncertaintyScore: 5,
    });
    expect(lowered.riskScore).toBeLessThan(created.riskScore);
  });

  it("lowers risk once evidence is attached and the assumption is touched", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    await prisma.evidence.create({
      data: {
        projectId,
        assumptionId: created.id,
        type: "payment",
        stance: "supporting",
        strength: "very_strong",
        relevanceScore: 1,
        verificationStatus: "verified",
        claim: "Two agencies paid for an early version.",
      },
    });

    const rescored = await updateAssumption(alice.id, created.id, {
      status: "partially_supported",
    });

    expect(rescored.riskScore).toBeLessThan(created.riskScore);
  });

  it("keeps a hand-written rationale when the statement is reworded", async () => {
    const created = await createAssumption(alice.id, projectId, {
      ...NEW_ASSUMPTION,
      rationale: "My own note about why this matters.",
    });

    const updated = await updateAssumption(alice.id, created.id, {
      statement:
        "Agency owners can approve recurring software spend on their own authority.",
      rationale: "My own note about why this matters.",
    });

    expect(updated.rationale).toBe("My own note about why this matters.");
  });
});

describe("assumption deletion", () => {
  it("deletes freely when nothing is linked", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    await deleteAssumption(alice.id, created.id, false);

    expect(await prisma.assumption.count({ where: { projectId } })).toBe(0);
  });

  it("refuses to delete linked evidence without confirmation", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);
    await prisma.evidence.create({
      data: {
        projectId,
        assumptionId: created.id,
        type: "customer_interview",
        stance: "supporting",
        claim: "An owner described approving spend alone.",
      },
    });

    // spec.md 6.3 requires confirmation, and the guard is server-side so it
    // holds for direct API callers, not just the UI dialog.
    const error = await deleteAssumption(alice.id, created.id, false).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(EvidenceLossNotConfirmedError);
    expect((error as EvidenceLossNotConfirmedError).evidenceCount).toBe(1);
    expect(await prisma.assumption.count({ where: { id: created.id } })).toBe(1);

    await deleteAssumption(alice.id, created.id, true);
    expect(await prisma.assumption.count({ where: { id: created.id } })).toBe(0);
  });

  it("logs the deletion in the decision log", async () => {
    const created = await createAssumption(alice.id, projectId, NEW_ASSUMPTION);
    await deleteAssumption(alice.id, created.id, false);

    const entry = await prisma.decisionLogEntry.findFirstOrThrow({
      where: { projectId, title: "Assumption deleted" },
    });

    expect(entry.confirmedById).toBe(alice.id);
    expect(entry.description).toBe(NEW_ASSUMPTION.statement);
  });
});

describe("starting analysis", () => {
  async function makeAnalysisReady() {
    await prisma.project.update({
      where: { id: projectId },
      data: { ideaSummaryConfirmedAt: new Date(), ideaSummary: "A summary." },
    });
  }

  it("refuses before the idea summary is confirmed", async () => {
    await expect(startAnalysis(alice.id, projectId)).rejects.toBeInstanceOf(
      ProjectNotReadyError,
    );

    expect(await prisma.researchRun.count({ where: { projectId } })).toBe(0);
  });

  it("refuses when required fields are missing", async () => {
    await prisma.project.update({
      where: { id: projectId },
      data: { problem: null, ideaSummaryConfirmedAt: new Date() },
    });

    const error = await startAnalysis(alice.id, projectId).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProjectNotReadyError);
    expect((error as ProjectNotReadyError).missingFields).toContain("problem");
  });

  it("queues a run once the project is ready", async () => {
    await makeAnalysisReady();

    const run = await startAnalysis(alice.id, projectId);

    expect(run.status).toBe("queued");
    expect(run.stages).toHaveLength(3);
    expect(run.stages.every((stage) => stage.status === "waiting")).toBe(true);
  });

  it("does not let a viewer start, cancel, or retry a run", async () => {
    await makeAnalysisReady();
    const viewer = await createUser("Vera Viewer");
    await addMember(workspaceId, viewer.id, "viewer");

    await expect(startAnalysis(viewer.id, projectId)).rejects.toMatchObject({
      failure: "forbidden",
    });

    const run = await startAnalysis(alice.id, projectId);

    await expect(cancel(viewer.id, run.id)).rejects.toMatchObject({
      failure: "forbidden",
    });
    await expect(retryRun(viewer.id, run.id)).rejects.toMatchObject({
      failure: "forbidden",
    });
  });

  it("does not let another tenant see or control a run", async () => {
    await makeAnalysisReady();
    const run = await startAnalysis(alice.id, projectId);

    await expect(cancel(mallory.id, run.id)).rejects.toMatchObject({
      failure: "not_found",
    });
  });

  it("refuses to analyze an archived project", async () => {
    await makeAnalysisReady();
    await prisma.project.update({
      where: { id: projectId },
      data: { archivedAt: new Date(), status: "archived" },
    });

    await expect(startAnalysis(alice.id, projectId)).rejects.toMatchObject({
      failure: "forbidden",
    });
  });

  it("only retries a run that actually stopped", async () => {
    await makeAnalysisReady();
    const run = await startAnalysis(alice.id, projectId);

    await expect(retryRun(alice.id, run.id)).rejects.toMatchObject({
      failure: "forbidden",
    });

    await cancel(alice.id, run.id);

    const retried = await retryRun(alice.id, run.id);
    expect(retried.status).toBe("queued");
    expect(retried.attemptCount).toBe(0);
  });
});

describe("project-scoped isolation of new tables", () => {
  it("keeps runs and assumptions inside their own project", async () => {
    const other = await createProject(workspaceId, alice.id);

    await createAssumption(alice.id, projectId, NEW_ASSUMPTION);

    expect(await listAssumptions(alice.id, other.id)).toHaveLength(0);
    expect(await listAssumptions(alice.id, projectId)).toHaveLength(1);
  });
});
