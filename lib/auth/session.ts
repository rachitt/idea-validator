import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/client";

import { AccessError } from "./errors";

export type SessionUser = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
};

export async function getSessionUserId(): Promise<string | undefined> {
  const session = await auth();
  return session?.user?.id;
}

/**
 * For API route handlers. Throws an AccessError the handler converts to a 401
 * rather than redirecting, since API callers are not browsers following
 * navigations.
 */
export async function requireSessionUserId(): Promise<string> {
  const userId = await getSessionUserId();

  if (!userId) {
    throw new AccessError("unauthenticated");
  }

  return userId;
}

/**
 * For server components and pages. Redirects to sign-in instead of throwing.
 *
 * Re-reads the user from the database rather than trusting the JWT: a deleted
 * account must not keep working until its token expires.
 */
export async function requireUser(): Promise<SessionUser> {
  const userId = await getSessionUserId();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, avatarUrl: true },
  });

  if (!user) {
    redirect("/sign-in");
  }

  return user;
}
