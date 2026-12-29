import type * as React from "react";
import { cn } from "@/lib/utils";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/ui/field";

/** Shared props for every form control: label, hint and error text. */
export interface FormItemProps {
  label?: React.ReactNode;
  /** Help text under the control. Hidden while there is an error. */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
}

interface Props extends FormItemProps {
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}

/** Wraps a control with its label, hint and error. Renders only the control when none are set. */
export function FormItem({
  label,
  hint,
  error,
  required,
  htmlFor,
  className,
  children,
}: Props) {
  if (!label && !hint && !error) return <>{children}</>;

  return (
    <Field
      data-invalid={!!error || undefined}
      className={cn("gap-2", className)}
    >
      {label && (
        <FieldLabel htmlFor={htmlFor}>
          {label}
          {required && <span className="text-destructive">*</span>}
        </FieldLabel>
      )}
      {children}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        hint && <FieldDescription>{hint}</FieldDescription>
      )}
    </Field>
  );
}
