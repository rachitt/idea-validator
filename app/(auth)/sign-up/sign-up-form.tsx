"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { signUpAction, type AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, FieldInput, FieldLabel } from "@/components/ui/field";

const INITIAL: AuthFormState = {};

export function SignUpForm() {
  const [state, formAction] = useActionState(signUpAction, INITIAL);

  return (
    <Card>
      <CardBody className="pt-5">
        <form action={formAction} className="flex flex-col gap-4" noValidate>
          {state.message ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-control border border-contradict-border bg-contradict-soft px-3 py-2 text-[0.875rem] text-contradict"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {state.message}
            </p>
          ) : null}

          <Field error={state.fieldErrors?.name?.[0]}>
            <FieldLabel>Name</FieldLabel>
            <FieldInput name="name" autoComplete="name" required />
          </Field>

          <Field error={state.fieldErrors?.email?.[0]}>
            <FieldLabel>Email</FieldLabel>
            <FieldInput
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </Field>

          <Field
            error={state.fieldErrors?.password?.[0]}
            hint="At least 12 characters."
          >
            <FieldLabel>Password</FieldLabel>
            <FieldInput
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </Field>

          <SubmitButton />
        </form>
      </CardBody>
    </Card>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="mt-1 w-full">
      {pending ? "Creating account…" : "Create account"}
    </Button>
  );
}
