"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldInput,
  FieldLabel,
  FieldTextarea,
} from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";

/**
 * Client-side shape. Only the working title is required to save, matching
 * spec.md 6.1 ("save project as draft" precedes "validate minimum content").
 * The three fields analysis needs are enforced separately, when the user
 * chooses to create rather than save a draft.
 */
const intakeSchema = z.object({
  workspaceId: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(1, "Give the idea a working title.")
    .max(120, "Keep the title to 120 characters or fewer."),
  proposedSolution: z.string().trim().max(4000).optional(),
  targetCustomer: z.string().trim().max(200).optional(),
  buyer: z.string().trim().max(200).optional(),
  problem: z.string().trim().max(4000).optional(),
  currentAlternative: z.string().trim().max(4000).optional(),
  pricingHypothesis: z.string().trim().max(200).optional(),
  distributionHypothesis: z.string().trim().max(4000).optional(),
  currentEvidenceSummary: z.string().trim().max(4000).optional(),
  founderAdvantage: z.string().trim().max(4000).optional(),
});

type IntakeValues = z.infer<typeof intakeSchema>;

const STEPS = [
  {
    title: "Core idea",
    description: "The shortest honest description of what you would build.",
    fields: ["name", "proposedSolution"],
  },
  {
    title: "Customer and problem",
    description:
      "Who has the problem, who signs off on a purchase, and what they do about it today.",
    fields: ["targetCustomer", "buyer", "problem", "currentAlternative"],
  },
  {
    title: "Business model",
    description: "How you expect to charge and how you expect to reach buyers.",
    fields: ["pricingHypothesis", "distributionHypothesis"],
  },
  {
    title: "Existing evidence",
    description:
      "Anything you already know. Be specific about what you observed rather than what you concluded.",
    fields: ["currentEvidenceSummary", "founderAdvantage"],
  },
] as const satisfies readonly {
  title: string;
  description: string;
  fields: readonly FieldPath<IntakeValues>[];
}[];

/** The three fields spec.md 6.1 requires before analysis may start. */
const ANALYSIS_FIELDS = {
  targetCustomer: "Target customer",
  problem: "Problem",
  proposedSolution: "Proposed solution",
} as const;

type IntakeFormProps = {
  workspaces: { id: string; name: string }[];
};

export function IntakeForm({ workspaces }: IntakeFormProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema),
    mode: "onBlur",
    defaultValues: {
      workspaceId: workspaces[0]?.id ?? "",
      name: "",
      proposedSolution: "",
      targetCustomer: "",
      buyer: "",
      problem: "",
      currentAlternative: "",
      pricingHypothesis: "",
      distributionHypothesis: "",
      currentEvidenceSummary: "",
      founderAdvantage: "",
    },
  });

  const step = STEPS[stepIndex];
  const isLastStep = stepIndex === STEPS.length - 1;
  // useWatch rather than form.watch(): the latter returns a fresh function on
  // every render, which makes React Compiler skip memoizing this component.
  const values = useWatch({ control: form.control });

  const missingForAnalysis = (
    Object.keys(ANALYSIS_FIELDS) as (keyof typeof ANALYSIS_FIELDS)[]
  ).filter((field) => !values[field]?.trim());

  async function goToNextStep() {
    const valid = await form.trigger(step.fields);

    if (valid) {
      setStepIndex((current) => Math.min(current + 1, STEPS.length - 1));
    }
  }

  async function submit(intent: "draft" | "create") {
    setSubmitError(null);

    if (!(await form.trigger())) {
      return;
    }

    // Creating asks for a project that can actually be analyzed; saving a draft
    // does not. Errors land on the specific fields so they are announced by the
    // same mechanism as every other validation message.
    if (intent === "create" && missingForAnalysis.length > 0) {
      for (const field of missingForAnalysis) {
        form.setError(field, {
          message: `${ANALYSIS_FIELDS[field]} is needed before analysis can start.`,
        });
      }

      const firstMissingStep = STEPS.findIndex((candidate) =>
        candidate.fields.some((field) =>
          missingForAnalysis.includes(field as keyof typeof ANALYSIS_FIELDS),
        ),
      );

      if (firstMissingStep >= 0) {
        setStepIndex(firstMissingStep);
      }

      return;
    }

    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form.getValues()),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);

      if (body?.fieldErrors) {
        for (const [field, messages] of Object.entries(
          body.fieldErrors as Record<string, string[]>,
        )) {
          form.setError(field as FieldPath<IntakeValues>, {
            message: messages[0],
          });
        }
      }

      setSubmitError(
        body?.message ??
          "The project could not be saved. Nothing was lost — try again.",
      );
      return;
    }

    const { project } = await response.json();
    router.push(`/projects/${project.id}`);
  }

  const isSubmitting = form.formState.isSubmitting;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit("create");
      }}
      noValidate
    >
      <ol className="mb-5 flex flex-wrap gap-x-5 gap-y-1.5">
        {STEPS.map((candidate, index) => {
          const isCurrent = index === stepIndex;
          const isDone = index < stepIndex;

          return (
            <li key={candidate.title} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-5 place-items-center rounded-full font-mono text-[0.6875rem]",
                  isCurrent && "bg-action text-white dark:text-ink-inverse",
                  isDone && "bg-support-soft text-support",
                  !isCurrent && !isDone && "bg-surface-sunken text-ink-faint",
                )}
              >
                {isDone ? <Check className="size-3" /> : index + 1}
              </span>
              <span
                className={cn(
                  "text-[0.875rem]",
                  isCurrent ? "font-medium text-ink" : "text-ink-muted",
                )}
              >
                {candidate.title}
              </span>
            </li>
          );
        })}
      </ol>

      <Card>
        <CardHeader>
          <CardTitle>{step.title}</CardTitle>
          <p className="text-[0.875rem] text-ink-muted">{step.description}</p>
        </CardHeader>

        <CardBody className="flex flex-col gap-5">
          {workspaces.length > 1 && stepIndex === 0 ? (
            <Field>
              <FieldLabel>Workspace</FieldLabel>
              <select
                {...form.register("workspaceId")}
                className="w-full rounded-control border border-border-strong bg-surface px-3 py-2 text-[0.9375rem] text-ink"
              >
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}

          {stepIndex === 0 ? (
            <>
              <Field error={form.formState.errors.name?.message}>
                <FieldLabel>Working title</FieldLabel>
                <FieldInput
                  {...form.register("name")}
                  placeholder="Prospect intelligence for web-design agencies"
                />
              </Field>

              <Field
                error={form.formState.errors.proposedSolution?.message}
                hint="What would the product actually do? Skip the positioning."
              >
                <FieldLabel>Proposed solution</FieldLabel>
                <FieldTextarea
                  {...form.register("proposedSolution")}
                  placeholder="Scans local business websites, scores them for common weaknesses, and generates a client-ready audit."
                />
              </Field>
            </>
          ) : null}

          {stepIndex === 1 ? (
            <>
              <Field
                error={form.formState.errors.targetCustomer?.message}
                hint="Narrower is more testable. 'Web-design agencies with 2–10 staff' beats 'agencies'."
              >
                <FieldLabel>Target customer</FieldLabel>
                <FieldInput
                  {...form.register("targetCustomer")}
                  placeholder="Web-design agencies with 2–10 staff"
                />
              </Field>

              <Field
                error={form.formState.errors.buyer?.message}
                hint="The person who approves spending, if that is not the user."
              >
                <FieldLabel optional>Buyer</FieldLabel>
                <FieldInput
                  {...form.register("buyer")}
                  placeholder="Agency owner or principal"
                />
              </Field>

              <Field
                error={form.formState.errors.problem?.message}
                hint="Describe the situation you have observed, not the benefit of solving it."
              >
                <FieldLabel>Problem</FieldLabel>
                <FieldTextarea
                  {...form.register("problem")}
                  placeholder="Owners spend several hours a week manually looking for local businesses worth pitching."
                />
              </Field>

              <Field
                error={form.formState.errors.currentAlternative?.message}
                hint="Including doing nothing, which is the most common alternative."
              >
                <FieldLabel optional>Current alternative</FieldLabel>
                <FieldTextarea
                  {...form.register("currentAlternative")}
                  placeholder="Google Maps searches, spreadsheets, and referrals."
                />
              </Field>
            </>
          ) : null}

          {stepIndex === 2 ? (
            <>
              <Field
                error={form.formState.errors.pricingHypothesis?.message}
                hint="A number you would be willing to test, not a range."
              >
                <FieldLabel optional>Expected price</FieldLabel>
                <FieldInput
                  {...form.register("pricingHypothesis")}
                  placeholder="$99 per month"
                />
              </Field>

              <Field
                error={form.formState.errors.distributionHypothesis?.message}
                hint="How the first ten customers would hear about this."
              >
                <FieldLabel optional>Distribution</FieldLabel>
                <FieldTextarea
                  {...form.register("distributionHypothesis")}
                  placeholder="Cold outreach to agencies found through directories, plus partnerships with hosting resellers."
                />
              </Field>
            </>
          ) : null}

          {stepIndex === 3 ? (
            <>
              <Field
                error={form.formState.errors.currentEvidenceSummary?.message}
                hint="What did people do, not what they said they liked."
              >
                <FieldLabel optional>Current evidence</FieldLabel>
                <FieldTextarea
                  {...form.register("currentEvidenceSummary")}
                  placeholder="Three agency owners described this workflow unprompted. None have paid for anything yet."
                />
              </Field>

              <Field
                error={form.formState.errors.founderAdvantage?.message}
                hint="Access, expertise, or distribution you already have."
              >
                <FieldLabel optional>Founder advantage</FieldLabel>
                <FieldTextarea
                  {...form.register("founderAdvantage")}
                  placeholder="Ran an agency for six years and still have contact with about forty owners."
                />
              </Field>
            </>
          ) : null}

          {isLastStep && missingForAnalysis.length > 0 ? (
            <p className="rounded-control border border-caution-border bg-caution-soft px-3 py-2 text-[0.875rem] text-caution">
              {missingForAnalysis.map((f) => ANALYSIS_FIELDS[f]).join(", ")}{" "}
              {missingForAnalysis.length === 1 ? "is" : "are"} still empty.
              You can save this as a draft now and finish later — analysis
              cannot start until it is complete.
            </p>
          ) : null}

          {submitError ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-control border border-contradict-border bg-contradict-soft px-3 py-2 text-[0.875rem] text-contradict"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {submitError}
            </p>
          ) : null}
        </CardBody>

        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle bg-surface-sunken px-5 py-3">
          {stepIndex > 0 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStepIndex((current) => current - 1)}
            >
              Back
            </Button>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => void submit("draft")}
            >
              Save draft
            </Button>

            {isLastStep ? (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating…" : "Create project"}
              </Button>
            ) : (
              <Button type="button" onClick={() => void goToNextStep()}>
                Continue
              </Button>
            )}
          </div>
        </div>
      </Card>
    </form>
  );
}
