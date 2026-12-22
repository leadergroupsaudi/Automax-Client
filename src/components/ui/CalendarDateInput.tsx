import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarDays } from "lucide-react";
import { useCalendarStore } from "@/stores/calendarStore";
import { formatHijri } from "@/lib/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { HijriCalendar } from "./HijriCalendar";

interface CalendarDateInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  value: string;
}

// Puts a value into the real input the same way typing does, so the page's
// onChange gets a normal change event.
const setInputValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

/**
 * Use in place of <input type="date"> or <input type="datetime-local">.
 *
 * It follows the calendar picked in the top bar:
 * - Gregorian: the same plain input as before.
 * - Both: the plain input, with a Hijri box next to it.
 * - Hijri: only the Hijri box (and a time box for date + time).
 *
 * The plain input is always on the page (hidden in Hijri mode), so value,
 * onChange and min/max work as before, and the value is always a normal
 * Gregorian date. That's also what goes to the API.
 */
export const CalendarDateInput: React.FC<CalendarDateInputProps> = ({
  className,
  ...props
}) => {
  const calendar = useCalendarStore((s) => s.calendar);
  const { t, i18n } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  const renderInput = (inputClass: string | undefined, hidden = false) => (
    <input
      ref={inputRef}
      {...props}
      className={inputClass}
      tabIndex={hidden ? -1 : props.tabIndex}
      aria-hidden={hidden || undefined}
    />
  );

  if (calendar === "gregorian") return renderInput(className);

  const isDateTime = props.type === "datetime-local";
  const datePart = props.value.slice(0, 10);
  const timePart = props.value.slice(11, 16);
  const hijriText = datePart ? formatHijri(datePart, i18n.language) : "";

  const write = (next: string) => {
    if (inputRef.current) setInputValue(inputRef.current, next);
  };

  const hijriBox = (
    <div className="min-w-0 flex-1 basis-48">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={props.disabled}
            aria-label={t("calendar.pickHijri", "Pick a Hijri date")}
            className={`${className ?? ""} flex items-center justify-between gap-2 text-start`}
          >
            {/* A narrow date + time box shows the date on two lines, not cut. */}
            <span
              className={`${isDateTime ? "" : "truncate"} ${hijriText ? "" : "text-[hsl(var(--muted-foreground))]"}`}
            >
              {hijriText || t("calendar.hijriPlaceholder", "Hijri date")}
            </span>
            <CalendarDays className="w-4 h-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
          </button>
        </PopoverTrigger>
        {/* Above the app's dialogs. Escape closes only this, not the dialog. */}
        <PopoverContent
          className="z-[1100] w-auto p-0"
          align="start"
          onEscapeKeyDown={(e) => e.stopPropagation()}
        >
          <HijriCalendar
            value={datePart}
            min={props.min !== undefined ? String(props.min) : undefined}
            max={props.max !== undefined ? String(props.max) : undefined}
            onSelect={(ymd) => {
              write(isDateTime ? `${ymd}T${timePart || "00:00"}` : ymd);
              setOpen(false);
            }}
            onClear={
              props.required
                ? undefined
                : () => {
                    write("");
                    setOpen(false);
                  }
            }
          />
        </PopoverContent>
      </Popover>
    </div>
  );

  if (calendar === "both") {
    return (
      <div className="flex flex-wrap gap-2">
        <div className="flex-1 basis-40 max-w-full">
          {renderInput(className)}
        </div>
        <div className="flex-1 basis-40 max-w-full">{hijriBox}</div>
      </div>
    );
  }

  // In a narrow place the time box goes below, so the date isn't cut.
  return (
    <div className="relative flex flex-wrap gap-2">
      {renderInput("sr-only", true)}
      {hijriBox}
      {isDateTime && (
        <input
          type="time"
          value={timePart}
          disabled={props.disabled || !datePart}
          onChange={(e) => write(`${datePart}T${e.target.value || "00:00"}`)}
          className={`${className ?? ""} w-34! shrink-0`}
        />
      )}
    </div>
  );
};
