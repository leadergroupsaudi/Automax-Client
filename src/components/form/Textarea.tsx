import { useId } from "react";
import { cn } from "@/lib/utils";
import type * as React from "react";
import { Textarea as BaseTextarea } from "@/ui/textarea";
import { FormItem, type FormItemProps } from "./FormItem";

export interface TextareaProps
  extends React.ComponentProps<"textarea">, FormItemProps {
  wrapperClassName?: string;
}

/** Multi-line input with label, hint and error. Works with `register()`. */
export function Textarea({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  ...props
}: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? props.name ?? autoId;

  return (
    <FormItem
      label={label}
      hint={hint}
      error={error}
      required={props.required}
      htmlFor={textareaId}
      className={wrapperClassName}
    >
      <BaseTextarea
        className={cn("px-3 md:text-base", className)}
        id={textareaId}
        aria-invalid={!!error || undefined}
        {...props}
      />
    </FormItem>
  );
}
