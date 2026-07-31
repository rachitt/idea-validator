import bcrypt from "bcryptjs";

import { prisma } from "@/lib/db/client";
import { slugify, uniqueSlug } from "@/lib/utils/slug";
import type { SignUpInput } from "@/lib/validation/auth";

const BCRYPT_COST = 12;

export type RegisterResult =
  | { ok: true; userId: string; workspaceId: string }
  | { ok: false; error: "email_taken" };

/**
 * Creates a user and their personal workspace.
 *
 * Both rows plus the owner membership are written in one transaction: a user
 * without a workspace would have nowhere to put projects, and spec.md section 5
 * requires every project to belong to a workspace the user can be authorized
 * against.
 */
export async function registerUser(
  input: SignUpInput,
): Promise<RegisterResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    return { ok: false, error: "email_taken" };
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const workspaceName = `${input.name}'s workspace`;
  const baseSlug = slugify(input.name) || "workspace";

  try {
    const { userId, workspaceId } = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
        },
        select: { id: true },
      });

      const conflicts = await tx.workspace.findMany({
        where: { slug: { startsWith: baseSlug } },
        select: { slug: true },
      });

      const workspace = await tx.workspace.create({
        data: {
          name: workspaceName,
          slug: uniqueSlug(baseSlug, new Set(conflicts.map((w) => w.slug))),
          ownerId: user.id,
          members: {
            create: {
              userId: user.id,
              role: "owner",
            },
          },
        },
        select: { id: true },
      });

      return { userId: user.id, workspaceId: workspace.id };
    });

    return { ok: true, userId, workspaceId };
  } catch (error) {
    // The unique index on users.email is the authority; the pre-check above is
    // only a fast path and two concurrent sign-ups can both pass it.
    if (isUniqueConstraintError(error, "email")) {
      return { ok: false, error: "email_taken" };
    }
    throw error;
  }
}

function isUniqueConstraintError(error: unknown, field: string): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown; meta?: { target?: unknown } };

  if (candidate.code !== "P2002") {
    return false;
  }

  const target = candidate.meta?.target;

  return Array.isArray(target)
    ? target.includes(field)
    : typeof target === "string" && target.includes(field);
}
