import { useState } from "react";
import { CalendarIcon, X } from "lucide-react";
import { format as formatDate } from "date-fns";
import { dateMatchModifiers } from "react-day-picker";

import { Button } from "@/ui/button";
import { Calendar } from "@/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { cn } from "@/lib/utils";
import { DateFormats } from "@/constants/dateFormat";
import { useCalendarDate } from "@/hooks/useCalendarDate";
import { localYmd } from "@/lib/calendar";
import { HijriCalendar } from "./HijriCalendar";

export interface DatePickerProps {
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  format?: string;
  disabledDate?: any;
  showTime?: boolean;
  defaultTime?: string;
}

const withTime = (day: Date, time: string) => {
  const [h, m] = time.split(":").map((v) => Number(v) || 0);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
};

export function DatePicker({
  value,
  onChange,
  placeholder = "Select date",
  disabled,
  className,
  format,
  disabledDate,
  showTime = false,
  defaultTime = "00:00",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const { calendar, showDate } = useCalendarDate();
  const displayFormat =
    format ?? (showTime ? DateFormats.DATE_TIME : DateFormats.DATE);
  const timeValue = value ? formatDate(value, "HH:mm") : defaultTime;

  const handleSelect = (date: Date | undefined) => {
    if (showTime) {
      // Keep the time and stay open so it can be changed.
      onChange?.(date ? withTime(date, timeValue) : undefined);
      return;
    }
    onChange?.(date);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              "w-full flex-1 justify-start font-normal",
              !value && "text-muted-foreground",
              calendar === "both" && "h-auto min-h-8 whitespace-pre text-start",
              className,
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 " />

            {value
              ? showDate(formatDate(value, displayFormat), value)
              : placeholder}
          </Button>
        </PopoverTrigger>

        <PopoverContent
          className="flex w-auto max-w-[95vw] flex-wrap p-0"
          align="start"
        >
          {calendar !== "hijri" && (
            <Calendar
              mode="single"
              selected={value}
              onSelect={handleSelect}
              disabled={disabledDate}
            />
          )}
          {calendar !== "gregorian" && (
            <HijriCalendar
              value={value ? localYmd(value) : ""}
              isDisabled={(ymd) =>
                !!disabledDate &&
                dateMatchModifiers(new Date(`${ymd}T00:00:00`), disabledDate)
              }
              onSelect={(ymd) => handleSelect(new Date(`${ymd}T00:00:00`))}
            />
          )}
          {showTime && (
            <div className="basis-full border-t p-3">
              <input
                type="time"
                dir="ltr"
                value={timeValue}
                disabled={!value}
                onChange={(e) =>
                  value &&
                  e.target.value &&
                  onChange?.(withTime(value, e.target.value))
                }
                className="w-full h-9 px-3 rounded-md border border-border bg-card text-sm disabled:opacity-50"
              />
            </div>
          )}
        </PopoverContent>
      </Popover>
      {value && (
        <button
          type="button"
          className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full p-1 hover:bg-white dark:hover:bg-background cursor-pointer"
          onClick={() => onChange?.(undefined)}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
