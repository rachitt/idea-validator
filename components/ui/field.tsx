"use client";

import { createContext, useContext, useId, type ComponentProps } from "react";

import { cn } from "@/lib/utils/cn";

type FieldContextValue = {
  inputId: string;
  errorId: string;
  hintId: string;
  hasError: boolean;
  hasHint: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

function useField(component: string): FieldContextValue {
  const context = useContext(FieldContext);

  if (!context) {
    throw new Error(`<${component}> must be used inside <Field>.`);
  }

  return context;
}

type FieldProps = {
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
};

/**
 * Groups a label, control, hint, and error so the wiring between them is done
 * once rather than at every call site. spec.md section 16 requires labelled
 * fields and errors programmatically associated with their control.
 */
export function Field({ error, hint, children, className }: FieldProps) {
  const id = useId();

  return (
    <FieldContext.Provider
      value={{
        inputId: `${id}-input`,
        errorId: `${id}-error`,
        hintId: `${id}-hint`,
        hasError: Boolean(error),
        hasHint: Boolean(hint),
      }}
    >
      <div className={cn("flex flex-col gap-1.5", className)}>
        {children}
        {hint ? (
          <p id={`${id}-hint`} className="text-[0.875rem] text-ink-muted">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p
            id={`${id}-error`}
            className="text-[0.875rem] font-medium text-contradict"
          >
            {error}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}

export function FieldLabel({
  className,
  children,
  optional,
  ...props
}: ComponentProps<"label"> & { optional?: boolean }) {
  const { inputId } = useField("FieldLabel");

  return (
    <label
      htmlFor={inputId}
      className={cn("text-[0.875rem] font-medium text-ink", className)}
      {...props}
    >
      {children}
      {optional ? (
        <span className="ml-1.5 font-normal text-ink-faint">Optional</span>
      ) : null}
    </label>
  );
}

const controlClasses =
  "w-full rounded-control border bg-surface px-3 py-2 text-[0.9375rem] text-ink placeholder:text-ink-faint disabled:opacity-60";

export function FieldInput({ className, ...props }: ComponentProps<"input">) {
  const field = useField("FieldInput");

  return (
    <input
      id={field.inputId}
      aria-invalid={field.hasError || undefined}
      aria-describedby={describedBy(field)}
      className={cn(
        controlClasses,
        field.hasError ? "border-contradict" : "border-border-strong",
        className,
      )}
      {...props}
    />
  );
}

export function FieldTextarea({
  className,
  ...props
}: ComponentProps<"textarea">) {
  const field = useField("FieldTextarea");

  return (
    <textarea
      id={field.inputId}
      aria-invalid={field.hasError || undefined}
      aria-describedby={describedBy(field)}
      className={cn(
        controlClasses,
        "min-h-24 resize-y leading-relaxed",
        field.hasError ? "border-contradict" : "border-border-strong",
        className,
      )}
      {...props}
    />
  );
}

function describedBy(field: FieldContextValue): string | undefined {
  const ids = [
    field.hasHint ? field.hintId : null,
    field.hasError ? field.errorId : null,
  ].filter(Boolean);

  return ids.length > 0 ? ids.join(" ") : undefined;
}
