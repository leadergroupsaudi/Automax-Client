import { useId } from "react";
import type * as React from "react";
import { Switch as BaseSwitch } from "@/ui/switch";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/ui/field";

export interface SwitchProps {
  label?: React.ReactNode;
  description?: React.ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
}

/** On/off toggle. With a label, the label sits left and the switch right. */
export function Switch({
  label,
  description,
  onChange,
  id,
  className,
  ...props
}: SwitchProps) {
  const autoId = useId();
  const switchId = id ?? props.name ?? autoId;
  const control = (
    <BaseSwitch id={switchId} onCheckedChange={onChange} {...props} />
  );

  if (!label && !description) return control;

  return (
    <Field orientation="horizontal" className={className}>
      <FieldContent>
        {label && <FieldLabel htmlFor={switchId}>{label}</FieldLabel>}
        {description && <FieldDescription>{description}</FieldDescription>}
      </FieldContent>
      {control}
    </Field>
  );
}
