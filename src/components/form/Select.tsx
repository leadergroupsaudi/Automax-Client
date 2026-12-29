import { useId, useRef, useState } from "react";
import type * as React from "react";
import { useTranslation } from "react-i18next";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select as BaseSelect,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/ui/command";
import { FormItem, type FormItemProps } from "./FormItem";

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  /** Secondary text under the label in the list. */
  description?: React.ReactNode;
  /** Options with the same group are shown together under that heading. */
  group?: string;
  disabled?: boolean;
}

export interface SelectProps extends FormItemProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  /** Width etc. of the control (the trigger always fills it). */
  className?: string;
  wrapperClassName?: string;
  /** sm 28px, default 32px, lg 44px. Defaults to lg. */
  size?: "sm" | "default" | "lg";
  /** Adds a search box to the list. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Shows an �� button that resets the value to "". */
  clearable?: boolean;
  /** Red border without error text (for pages that render their own message). */
  invalid?: boolean;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
}

// Radix Select does not allow "" as an item value, so "" (e.g. "All") is mapped to this.
const EMPTY = "__empty__";
const toInner = (v?: string) => (v === "" ? EMPTY : v);
const toOuter = (v: string) => (v === EMPTY ? "" : v);

const textOf = (node: React.ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node) : "";

// Matches SelectTrigger in @/ui/select, for the searchable (combobox) trigger.
const comboTriggerClass =
  "flex w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-background py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none enabled:hover:border-primary/60 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[size=default]:h-8 data-[size=lg]:h-11 data-[size=lg]:rounded-xl data-[size=lg]:pl-3 data-[size=lg]:text-base data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50";

/**
 * Dropdown with label, hint and error. `onChange` gets the selected value.
 * `searchable` or options with a `description` render a searchable list (Popover + Command).
 */
export function Select({
  options,
  value,
  defaultValue,
  onChange,
  onBlur,
  placeholder,
  disabled,
  id,
  name,
  className,
  wrapperClassName,
  size = "lg",
  label,
  hint,
  error,
  required,
  searchable,
  searchPlaceholder,
  clearable,
  invalid,
  "aria-label": ariaLabel,
}: SelectProps) {
  const { t } = useTranslation();
  const autoId = useId();
  const selectId = id ?? name ?? autoId;
  const [open, setOpen] = useState(false);
  // Radix moves focus into the list when it opens. Ignore that blur so a
  // required field isn't marked touched before the user has picked anything.
  const openRef = useRef(false);
  const setOpenState = (o: boolean) => {
    openRef.current = o;
    setOpen(o);
  };
  const handleBlur = () => {
    if (!openRef.current) onBlur?.();
  };
  const [innerValue, setInnerValue] = useState(defaultValue ?? "");
  const current = value ?? innerValue;

  const change = (v: string) => {
    if (value === undefined) setInnerValue(v);
    onChange?.(v);
  };

  const ungrouped = options.filter((o) => !o.group);
  const groups = [...new Set(options.flatMap((o) => o.group ?? []))];
  // "" with no "" option shows the placeholder (Radix treats value "" as unset).
  const hasEmptyOption = options.some((o) => o.value === "");
  const combobox = searchable || options.some((o) => o.description);
  const showClear = clearable && !disabled && current !== "";

  const clearButton = showClear && (
    <button
      type="button"
      aria-label={t("common.clear")}
      onClick={() => change("")}
      className="absolute end-8 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      <XIcon className="size-3.5" />
    </button>
  );

  const renderSelect = () => {
    const item = (o: SelectOption, i: number) => (
      <SelectItem
        key={`${i}-${o.value}`}
        value={toInner(o.value)!}
        disabled={o.disabled}
      >
        {o.label}
      </SelectItem>
    );
    return (
      <BaseSelect
        value={current === "" && !hasEmptyOption ? "" : toInner(current)}
        onValueChange={(v) => change(toOuter(v))}
        disabled={disabled}
        name={name}
        required={required}
        onOpenChange={(o) => {
          openRef.current = o;
        }}
      >
        <SelectTrigger
          size={size}
          id={selectId}
          onBlur={handleBlur}
          aria-invalid={!!error || invalid || undefined}
          aria-label={ariaLabel}
          className={cn("w-full", showClear && "pe-14")}
        >
          <SelectValue
            placeholder={placeholder ?? t("common.selectAnOption")}
          />
        </SelectTrigger>
        {/* Above the legacy Modal (z-[1001]) so lists open on top of it. */}
        <SelectContent className="z-[1100]">
          {ungrouped.map(item)}
          {groups.map((g) => (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {options.filter((o) => o.group === g).map(item)}
            </SelectGroup>
          ))}
        </SelectContent>
      </BaseSelect>
    );
  };

  const renderCombobox = () => {
    const selected = options.find((o) => o.value === current);
    const item = (o: SelectOption, i: number) => (
      <CommandItem
        key={`${i}-${o.value}`}
        value={o.value}
        keywords={[textOf(o.label), textOf(o.description)]}
        disabled={o.disabled}
        data-checked={o.value === current}
        onSelect={() => {
          change(o.value);
          setOpenState(false);
        }}
      >
        <div className="flex min-w-0 flex-col">
          <span className="truncate">{o.label}</span>
          {o.description && (
            <span className="truncate text-xs text-muted-foreground">
              {o.description}
            </span>
          )}
        </div>
      </CommandItem>
    );
    return (
      <Popover open={open} onOpenChange={setOpenState}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            id={selectId}
            data-size={size}
            onBlur={handleBlur}
            disabled={disabled}
            aria-invalid={!!error || invalid || undefined}
            aria-label={ariaLabel}
            className={cn(comboTriggerClass, showClear && "pe-14")}
          >
            <span
              className={cn(
                "line-clamp-1 text-start",
                !selected && "text-muted-foreground",
              )}
            >
              {selected?.label ?? placeholder ?? t("common.selectAnOption")}
            </span>
            <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="z-[1100] w-(--radix-popover-trigger-width) min-w-48 p-0"
        >
          <Command>
            {searchable && (
              <CommandInput
                placeholder={searchPlaceholder ?? t("common.search")}
              />
            )}
            <CommandList>
              <CommandEmpty>{t("common.noOptionsFound")}</CommandEmpty>
              {ungrouped.length > 0 && (
                <CommandGroup>{ungrouped.map(item)}</CommandGroup>
              )}
              {groups.map((g) => (
                <CommandGroup key={g} heading={g}>
                  {options.filter((o) => o.group === g).map(item)}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
        {name && <input type="hidden" name={name} value={current} />}
      </Popover>
    );
  };

  return (
    <FormItem
      label={label}
      hint={hint}
      error={error}
      required={required}
      htmlFor={selectId}
      className={wrapperClassName}
    >
      <div className={cn("relative w-full", className)}>
        {combobox ? renderCombobox() : renderSelect()}
        {clearButton}
      </div>
    </FormItem>
  );
}
