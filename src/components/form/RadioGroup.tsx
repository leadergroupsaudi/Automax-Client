import { useId } from "react";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { RadioGroup as BaseRadioGroup, RadioGroupItem } from "@/ui/radio-group";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/ui/field";
import { FormItem, type FormItemProps } from "./FormItem";

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps extends FormItemProps {
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  /** Gets the selected value. */
  onChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
  /** "vertical" (default) or "horizontal" (options in a row). */
  orientation?: "vertical" | "horizontal";
  className?: string;
  wrapperClassName?: string;
}

/** Group of radio options with label, hint and error. `onChange` gets the value. */
export function RadioGroup({
  options,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  orientation = "vertical",
  className,
  wrapperClassName,
  label,
  hint,
  error,
  required,
}: RadioGroupProps) {
  const baseId = useId();

  return (
    <FormItem
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={wrapperClassName}
    >
      <BaseRadioGroup
        value={value}
        defaultValue={defaultValue}
        onValueChange={onChange}
        name={name}
        disabled={disabled}
        required={required}
        aria-invalid={!!error || undefined}
        className={cn(
          orientation === "horizontal" && "flex flex-wrap gap-x-6 gap-y-2",
          className,
        )}
      >
        {options.map((o) => {
          const itemId = `${baseId}-${o.value}`;
          return (
            <Field key={o.value} orientation="horizontal" className="w-fit">
              <RadioGroupItem
                id={itemId}
                value={o.value}
                disabled={o.disabled}
              />
              <FieldContent>
                <FieldLabel htmlFor={itemId} className="font-normal">
                  {o.label}
                </FieldLabel>
                {o.description && (
                  <FieldDescription>{o.description}</FieldDescription>
                )}
              </FieldContent>
            </Field>
          );
        })}
      </BaseRadioGroup>
    </FormItem>
  );
}
