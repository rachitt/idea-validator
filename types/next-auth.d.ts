import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  /**
   * The jwt/session callbacks in lib/auth/index.ts copy the user id onto the
   * session. Without this augmentation `session.user.id` is not typed.
   */
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

export {};
