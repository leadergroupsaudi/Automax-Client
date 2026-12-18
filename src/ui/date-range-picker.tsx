"use client";

import * as React from "react";
import { format, subDays } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import {
  addToRange,
  dateMatchModifiers,
  type DateRange,
} from "react-day-picker";

import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Calendar } from "@/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { useTranslation } from "react-i18next";
import { HijriCalendar } from "@/components/ui/HijriCalendar";
import { useCalendarDate } from "@/hooks/useCalendarDate";
import { formatHijri, localYmd } from "@/lib/calendar";

interface DatePickerWithRangeProps {
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
  disabled?: any;
}

const today = new Date();

const presetRanges = {
  "Last 7 Days": {
    from: subDays(today, 6),
    to: today,
  },

  "Last 30 Days": {
    from: subDays(today, 29),
    to: today,
  },
};

export function DatePickerWithRange({
  value,
  onChange,
  disabled,
}: DatePickerWithRangeProps) {
  const [open, setOpen] = React.useState(false);
  const [range, setRange] = React.useState<DateRange | undefined>(value);
  const { t, i18n } = useTranslation();
  const { calendar } = useCalendarDate();
  const dateLocale = i18n.language?.startsWith("ar") ? ar : enUS;

  React.useEffect(() => {
    setRange(value);
  }, [value]);

  const handleSelect = (selected: DateRange | undefined) => {
    setRange(selected);

    if (selected?.from && selected?.to) {
      onChange?.(selected);
      setOpen(false);
    }
  };

  const picked = [range?.from, range?.to].filter((d): d is Date => !!d);
  const gregorianText = picked
    .map((d) => format(d, "dd MMM yyyy", { locale: dateLocale }))
    .join(" - ");
  const hijriText = picked
    .map((d) => formatHijri(localYmd(d), i18n.language))
    .join(" - ");
  const rangeText = {
    gregorian: gregorianText,
    hijri: hijriText,
    both: `${gregorianText}\n(${hijriText})`,
  }[calendar];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-[220px] justify-start text-start font-normal",
            !range && "text-muted-foreground",
            calendar !== "gregorian" &&
              "h-auto min-h-8 w-auto min-w-[220px] whitespace-pre",
          )}
        >
          <CalendarIcon className="me-2 h-4 w-4" />

          {picked.length ? rangeText : t("common.selectDateRange")}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto max-w-[95vw] p-0" align="start">
        <div className="flex flex-wrap">
          {calendar !== "hijri" && (
            <Calendar
              mode="range"
              selected={range}
              onSelect={handleSelect}
              numberOfMonths={calendar === "both" ? 1 : 2}
              locale={dateLocale}
              defaultMonth={range?.from}
              min={1}
              disabled={disabled}
            />
          )}
          {calendar !== "gregorian" && (
            <HijriCalendar
              value={range?.from ? localYmd(range.from) : ""}
              end={range?.to ? localYmd(range.to) : undefined}
              isDisabled={(ymd) =>
                !!disabled &&
                dateMatchModifiers(new Date(`${ymd}T00:00:00`), disabled)
              }
              onSelect={(ymd) =>
                handleSelect(addToRange(new Date(`${ymd}T00:00:00`), range, 1))
              }
            />
          )}
        </div>
        <div className="border-t flex items-center justify-between">
          <div className="flex gap-2 p-3">
            {Object.entries(presetRanges).map(([label, value]) => (
              <Button
                key={label}
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => {
                  setRange(value);
                  onChange?.(value);
                  setOpen(false);
                }}
              >
                {t(
                  `common.${label === "Last 7 Days" ? "last7Days" : "last30Days"}`,
                )}
              </Button>
            ))}
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="mx-2"
            onClick={() => {
              setRange(undefined);
              onChange?.(undefined);
              setOpen(false);
            }}
          >
            {t("common.clear", "Clear")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
