import type { Metadata } from "next";
import Link from "next/link";

import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <SignUpForm />
      <p className="mt-6 text-center text-[0.875rem] text-ink-muted">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="font-medium text-action underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
