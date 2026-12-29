import { useId } from "react";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { Checkbox as BaseCheckbox } from "@/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/ui/field";

export interface CheckboxProps extends Omit<
  React.ComponentProps<typeof BaseCheckbox>,
  "onChange" | "onCheckedChange" | "className"
> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** `true`, `false` or `"indeterminate"` (some selected). */
  checked?: boolean | "indeterminate";
  /** Gets true/false. */
  onChange?: (checked: boolean) => void;
  /** Class for the row (checkbox + label). */
  className?: string;
  /** Class for the box itself. */
  boxClassName?: string;
}

/** Checkbox with an optional label and description. `onChange` gets true/false. */
export function Checkbox({
  label,
  description,
  onChange,
  id,
  className,
  boxClassName,
  ...props
}: CheckboxProps) {
  const autoId = useId();
  const checkboxId = id ?? props.name ?? autoId;
  const box = (
    <BaseCheckbox
      id={checkboxId}
      className={boxClassName}
      onCheckedChange={(v) => onChange?.(v === true)}
      {...props}
    />
  );

  // Bare checkbox (tables, lists): no wrapper, so it fits wherever a native one did.
  if (!label && !description) return box;

  return (
    <Field orientation="horizontal" className={cn("w-fit", className)}>
      {box}
      <FieldContent>
        {label && (
          <FieldLabel htmlFor={checkboxId} className="font-normal">
            {label}
          </FieldLabel>
        )}
        {description && <FieldDescription>{description}</FieldDescription>}
      </FieldContent>
    </Field>
  );
}
