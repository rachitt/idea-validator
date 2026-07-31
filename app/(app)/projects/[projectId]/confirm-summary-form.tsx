"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  confirmIdeaSummaryAction,
  type ConfirmSummaryState,
} from "@/app/(app)/projects/[projectId]/actions";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldTextarea } from "@/components/ui/field";

const INITIAL: ConfirmSummaryState = {};

type ConfirmSummaryFormProps = {
  projectId: string;
  draftSummary: string;
  missingFields: string[];
};

/**
 * The gate in spec.md 6.1: nothing is analyzed until the user has read the
 * summary, edited it if it is wrong, and confirmed it.
 */
export function ConfirmSummaryForm({
  projectId,
  draftSummary,
  missingFields,
}: ConfirmSummaryFormProps) {
  const [state, formAction] = useActionState(
    confirmIdeaSummaryAction,
    INITIAL,
  );
  const blocked = missingFields.length > 0;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="projectId" value={projectId} />

      <Field hint="Edit anything that is wrong. This becomes the basis for every assumption the system extracts.">
        <FieldLabel>Idea summary</FieldLabel>
        <FieldTextarea
          name="ideaSummary"
          defaultValue={draftSummary}
          rows={4}
          disabled={blocked}
        />
      </Field>

      {blocked ? (
        <p className="rounded-control border border-caution-border bg-caution-soft px-3 py-2 text-[0.875rem] text-caution">
          Add the {missingFields.join(", ")} before confirming. Analysis needs
          all three to produce assumptions worth testing.
        </p>
      ) : null}

      {state.error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control border border-contradict-border bg-contradict-soft px-3 py-2 text-[0.875rem] text-contradict"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      ) : null}

      <SubmitButton disabled={blocked} />
    </form>
  );
}

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={disabled || pending} className="self-start">
      {pending ? "Confirming…" : "Confirm summary"}
    </Button>
  );
}
