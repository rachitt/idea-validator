import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { prisma } from "@/lib/db/client";
import { signInSchema } from "@/lib/validation/auth";

/**
 * Auth.js v5.
 *
 * The Credentials provider requires the JWT session strategy — Auth.js will not
 * issue database sessions for it. The Prisma adapter is still wired up so that
 * adding an OAuth provider later needs no schema work: the accounts, sessions,
 * and verification_tokens tables already exist.
 */
const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
            passwordHash: true,
          },
        });

        // Accounts created through OAuth have no password hash. Compare against
        // a dummy hash anyway so the response time does not reveal whether an
        // account exists.
        const hash =
          user?.passwordHash ??
          "$2b$12$0000000000000000000000000000000000000000000000000000";
        const passwordMatches = await bcrypt.compare(
          parsed.data.password,
          hash,
        );

        if (!user?.passwordHash || !passwordMatches) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.avatarUrl,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});

export { handlers, auth, signIn, signOut };
