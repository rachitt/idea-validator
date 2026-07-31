import { beforeEach, describe, expect, it } from "vitest";

import {
  listWorkspacesForUser,
  requireProjectAccess,
  requireWorkspaceAccess,
} from "@/lib/auth/access";
import { AccessError } from "@/lib/auth/errors";
import { prisma } from "@/lib/db/client";
import {
  addMember,
  createProject,
  createTwoTenants,
  createUser,
  resetDatabase,
} from "../setup/fixtures";

beforeEach(resetDatabase);

/**
 * spec.md section 12 and the product-level acceptance criteria both treat
 * cross-workspace exposure as a hard failure, so these are the tests that
 * matter most in this file.
 */
describe("tenant isolation", () => {
  it("does not let a stranger read another workspace's project", async () => {
    const { mallory, aliceProject } = await createTwoTenants();

    await expect(
      requireProjectAccess(mallory.id, aliceProject.id, "project.view"),
    ).rejects.toMatchObject({ failure: "not_found" });
  });

  it("reports an inaccessible project as missing, not forbidden", async () => {
    const { mallory, aliceProject } = await createTwoTenants();

    // Reporting "forbidden" would confirm the project exists, which is itself
    // a leak of another tenant's data.
    const error = await requireProjectAccess(
      mallory.id,
      aliceProject.id,
      "project.view",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AccessError);
    expect((error as AccessError).failure).toBe("not_found");
  });

  it("does not let a stranger read another workspace", async () => {
    const { mallory, aliceWorkspace } = await createTwoTenants();

    await expect(
      requireWorkspaceAccess(mallory.id, aliceWorkspace.id, "project.view"),
    ).rejects.toMatchObject({ failure: "not_found" });
  });

  it("lists only the workspaces a user belongs to", async () => {
    const { mallory, malloryWorkspace } = await createTwoTenants();

    const workspaces = await listWorkspacesForUser(mallory.id);

    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]?.id).toBe(malloryWorkspace.id);
  });

  it("rejects an unauthenticated caller before touching the database", async () => {
    await expect(
      requireProjectAccess(undefined, "any-id", "project.view"),
    ).rejects.toMatchObject({ failure: "unauthenticated" });
  });

  it("treats a project that does not exist the same as one you cannot see", async () => {
    const user = await createUser();

    await expect(
      requireProjectAccess(user.id, "does-not-exist", "project.view"),
    ).rejects.toMatchObject({ failure: "not_found" });
  });
});

describe("capability enforcement", () => {
  it("lets a viewer read but not edit", async () => {
    const { alice, aliceWorkspace, aliceProject } = await createTwoTenants();
    const viewer = await createUser("Vera Viewer");
    await addMember(aliceWorkspace.id, viewer.id, "viewer");

    const access = await requireProjectAccess(
      viewer.id,
      aliceProject.id,
      "project.view",
    );
    expect(access.role).toBe("viewer");
    expect(access.workspaceId).toBe(aliceWorkspace.id);

    await expect(
      requireProjectAccess(viewer.id, aliceProject.id, "project.edit"),
    ).rejects.toMatchObject({ failure: "forbidden" });

    // The owner is unaffected by the viewer's restriction.
    await expect(
      requireProjectAccess(alice.id, aliceProject.id, "project.edit"),
    ).resolves.toMatchObject({ role: "owner" });
  });

  it("lets an editor edit but not delete", async () => {
    const { aliceWorkspace, aliceProject } = await createTwoTenants();
    const editor = await createUser("Eddie Editor");
    await addMember(aliceWorkspace.id, editor.id, "editor");

    await expect(
      requireProjectAccess(editor.id, aliceProject.id, "project.edit"),
    ).resolves.toMatchObject({ role: "editor" });

    await expect(
      requireProjectAccess(editor.id, aliceProject.id, "project.delete"),
    ).rejects.toMatchObject({ failure: "forbidden" });
  });

  it("scopes a role to one workspace at a time", async () => {
    const owner = await createUser("Olive Owner");
    const [first, second] = await Promise.all([
      prisma.workspace.create({
        data: {
          name: "First",
          slug: "first",
          ownerId: owner.id,
          members: { create: { userId: owner.id, role: "owner" } },
        },
        select: { id: true },
      }),
      prisma.workspace.create({
        data: {
          name: "Second",
          slug: "second",
          ownerId: owner.id,
          members: { create: { userId: owner.id, role: "viewer" } },
        },
        select: { id: true },
      }),
    ]);

    const firstProject = await createProject(first.id, owner.id);
    const secondProject = await createProject(second.id, owner.id);

    await expect(
      requireProjectAccess(owner.id, firstProject.id, "project.delete"),
    ).resolves.toMatchObject({ role: "owner" });

    // Same person, different workspace, lower role.
    await expect(
      requireProjectAccess(owner.id, secondProject.id, "project.delete"),
    ).rejects.toMatchObject({ failure: "forbidden" });
  });
});
