import { prisma } from "@/lib/db/client";
import type { WorkspaceRole } from "@/lib/generated/prisma/enums";

/**
 * Fixtures are synthetic. spec.md section 17 forbids real customer data in test
 * fixtures, and these deliberately read as obvious placeholders.
 */

let counter = 0;

function unique(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export async function resetDatabase(): Promise<void> {
  // One statement, so foreign keys never block the order of deletion.
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      decision_log_entries, score_snapshots, experiment_results, experiments,
      analyses, agent_runs, research_runs, evidence, assumptions, exports,
      projects, workspace_members, workspaces, sessions, accounts,
      verification_tokens, users
    RESTART IDENTITY CASCADE
  `);
}

export async function createUser(name = "Test Founder") {
  const slug = unique("user");

  return prisma.user.create({
    data: {
      name,
      email: `${slug}@example.test`,
      passwordHash: "not-a-real-hash",
    },
    select: { id: true, email: true, name: true },
  });
}

export async function createWorkspace(ownerId: string) {
  const slug = unique("workspace");

  return prisma.workspace.create({
    data: {
      name: `Workspace ${slug}`,
      slug,
      ownerId,
      members: { create: { userId: ownerId, role: "owner" } },
    },
    select: { id: true, name: true, slug: true },
  });
}

export async function addMember(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  return prisma.workspaceMember.create({
    data: { workspaceId, userId, role },
  });
}

export async function createProject(
  workspaceId: string,
  createdById: string,
  overrides: Partial<{
    name: string;
    targetCustomer: string;
    problem: string;
    proposedSolution: string;
  }> = {},
) {
  const slug = unique("project");

  return prisma.project.create({
    data: {
      workspaceId,
      createdById,
      name: overrides.name ?? `Project ${slug}`,
      slug,
      targetCustomer: overrides.targetCustomer ?? "Web-design agencies",
      problem: overrides.problem ?? "Finding qualified prospects takes hours.",
      proposedSolution:
        overrides.proposedSolution ?? "Scores local sites and drafts an audit.",
    },
    select: { id: true, name: true, workspaceId: true, status: true },
  });
}

/**
 * Two users in two separate workspaces — the shape most tenancy bugs need in
 * order to show up.
 */
export async function createTwoTenants() {
  const [alice, mallory] = await Promise.all([
    createUser("Alice Owner"),
    createUser("Mallory Outsider"),
  ]);

  const [aliceWorkspace, malloryWorkspace] = await Promise.all([
    createWorkspace(alice.id),
    createWorkspace(mallory.id),
  ]);

  const aliceProject = await createProject(aliceWorkspace.id, alice.id);

  return { alice, mallory, aliceWorkspace, malloryWorkspace, aliceProject };
}
