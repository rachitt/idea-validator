import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db/client";
import {
  ProjectNotReadyError,
  archiveProject,
  confirmIdeaSummary,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "@/lib/projects/service";
import {
  addMember,
  createTwoTenants,
  createUser,
  createWorkspace,
  resetDatabase,
} from "../setup/fixtures";

beforeEach(resetDatabase);

const COMPLETE_IDEA = {
  targetCustomer: "Web-design agencies with 2-10 staff",
  problem: "Owners spend hours a week finding prospects by hand.",
  proposedSolution: "Scores local business sites and drafts an audit.",
};

describe("createProject", () => {
  it("starts every project as a draft", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);

    const project = await createProject(user.id, {
      workspaceId: workspace.id,
      name: "Prospect intelligence",
    });

    expect(project.status).toBe("draft");
    expect(project.ideaSummaryConfirmedAt).toBeNull();
  });

  it("gives projects with the same name distinct slugs", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);

    const first = await createProject(user.id, {
      workspaceId: workspace.id,
      name: "Prospect intelligence",
    });
    const second = await createProject(user.id, {
      workspaceId: workspace.id,
      name: "Prospect intelligence",
    });

    expect(first.slug).toBe("prospect-intelligence");
    expect(second.slug).toBe("prospect-intelligence-2");
  });

  it("refuses to create a project in a workspace the user cannot write to", async () => {
    const { mallory, aliceWorkspace } = await createTwoTenants();

    await expect(
      createProject(mallory.id, {
        workspaceId: aliceWorkspace.id,
        name: "Sneaky project",
      }),
    ).rejects.toMatchObject({ failure: "not_found" });

    expect(
      await prisma.project.count({ where: { workspaceId: aliceWorkspace.id } }),
    ).toBe(1);
  });

  it("refuses to create a project when the member lacks the capability", async () => {
    const { aliceWorkspace } = await createTwoTenants();
    const editor = await createUser("Eddie Editor");
    await addMember(aliceWorkspace.id, editor.id, "editor");

    await expect(
      createProject(editor.id, {
        workspaceId: aliceWorkspace.id,
        name: "Editor project",
      }),
    ).rejects.toMatchObject({ failure: "forbidden" });
  });
});

describe("listProjects", () => {
  it("never returns another workspace's projects, even when asked for them", async () => {
    const { mallory, aliceWorkspace } = await createTwoTenants();

    const projects = await listProjects(mallory.id, {
      workspaceId: aliceWorkspace.id,
      includeArchived: true,
    });

    expect(projects).toEqual([]);
  });

  it("hides archived projects unless asked", async () => {
    const { alice, aliceProject } = await createTwoTenants();

    await archiveProject(alice.id, aliceProject.id);

    expect(await listProjects(alice.id, { includeArchived: false })).toEqual([]);
    expect(
      await listProjects(alice.id, { includeArchived: true }),
    ).toHaveLength(1);
  });
});

describe("confirmIdeaSummary", () => {
  it("refuses to confirm until the required fields are filled", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);
    const project = await createProject(user.id, {
      workspaceId: workspace.id,
      name: "Half-finished idea",
    });

    const error = await confirmIdeaSummary(
      user.id,
      project.id,
      "A summary",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ProjectNotReadyError);
    expect((error as ProjectNotReadyError).missingFields).toEqual([
      "targetCustomer",
      "problem",
      "proposedSolution",
    ]);

    // spec.md 6.1: no analysis may start before confirmation.
    const unchanged = await getProject(user.id, project.id);
    expect(unchanged.status).toBe("draft");
    expect(unchanged.ideaSummaryConfirmedAt).toBeNull();
  });

  it("moves a complete draft to active and records the decision", async () => {
    const user = await createUser();
    const workspace = await createWorkspace(user.id);
    const project = await createProject(user.id, {
      workspaceId: workspace.id,
      name: "Prospect intelligence",
      ...COMPLETE_IDEA,
    });

    const confirmed = await confirmIdeaSummary(
      user.id,
      project.id,
      "A prospect-intelligence platform for small web-design agencies.",
    );

    expect(confirmed.status).toBe("active");
    expect(confirmed.ideaSummaryConfirmedAt).not.toBeNull();

    const log = await prisma.decisionLogEntry.findMany({
      where: { projectId: project.id },
    });

    expect(log).toHaveLength(1);
    expect(log[0]?.decisionType).toBe("idea_summary_confirmed");
    expect(log[0]?.confirmedById).toBe(user.id);
  });
});

describe("updateProject", () => {
  it("logs a status change with both the old and new value", async () => {
    const { alice, aliceProject } = await createTwoTenants();

    await updateProject(alice.id, aliceProject.id, { status: "paused" });

    const entry = await prisma.decisionLogEntry.findFirst({
      where: { projectId: aliceProject.id, decisionType: "project_status_changed" },
    });

    expect(entry?.previousState).toEqual({ status: "draft" });
    expect(entry?.newState).toEqual({ status: "paused" });
  });

  it("does not log when nothing about the status changed", async () => {
    const { alice, aliceProject } = await createTwoTenants();

    await updateProject(alice.id, aliceProject.id, { name: "Renamed" });

    expect(
      await prisma.decisionLogEntry.count({
        where: { projectId: aliceProject.id },
      }),
    ).toBe(0);
  });

  it("refuses edits from a viewer", async () => {
    const { aliceWorkspace, aliceProject } = await createTwoTenants();
    const viewer = await createUser("Vera Viewer");
    await addMember(aliceWorkspace.id, viewer.id, "viewer");

    await expect(
      updateProject(viewer.id, aliceProject.id, { name: "Hijacked" }),
    ).rejects.toMatchObject({ failure: "forbidden" });
  });
});

describe("archiveProject and deleteProject", () => {
  it("archives reversibly, leaving the row in place", async () => {
    const { alice, aliceProject } = await createTwoTenants();

    const archived = await archiveProject(alice.id, aliceProject.id);

    expect(archived.status).toBe("archived");
    expect(archived.archivedAt).not.toBeNull();
    expect(await prisma.project.count({ where: { id: aliceProject.id } })).toBe(
      1,
    );
  });

  it("cascades a permanent delete to the project's children", async () => {
    const { alice, aliceProject } = await createTwoTenants();

    await prisma.assumption.create({
      data: {
        projectId: aliceProject.id,
        statement: "Agencies will pay monthly.",
        category: "pricing",
      },
    });

    await deleteProject(alice.id, aliceProject.id);

    expect(await prisma.project.count({ where: { id: aliceProject.id } })).toBe(
      0,
    );
    expect(
      await prisma.assumption.count({ where: { projectId: aliceProject.id } }),
    ).toBe(0);
  });

  it("does not let an outsider delete a project", async () => {
    const { mallory, aliceProject } = await createTwoTenants();

    await expect(
      deleteProject(mallory.id, aliceProject.id),
    ).rejects.toMatchObject({ failure: "not_found" });

    expect(await prisma.project.count({ where: { id: aliceProject.id } })).toBe(
      1,
    );
  });
});
