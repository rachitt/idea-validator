import type { Metadata } from "next";
import Link from "next/link";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <>
      <SignInForm />
      <p className="mt-6 text-center text-[0.875rem] text-ink-muted">
        No account yet?{" "}
        <Link
          href="/sign-up"
          className="font-medium text-action underline underline-offset-4"
        >
          Create one
        </Link>
      </p>
    </>
  );
}
