import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import {
  formatHijri,
  formatHijriMonth,
  fromHijri,
  hijriMonthLength,
  toHijri,
  todayYmd,
  weekdayOf,
} from "@/lib/calendar";

interface HijriCalendarProps {
  value: string; // "YYYY-MM-DD" (Gregorian) or ""
  end?: string; // last day, when a date range is picked
  min?: string;
  max?: string;
  // eslint-disable-next-line no-unused-vars
  isDisabled?: (ymd: string) => boolean;
  // eslint-disable-next-line no-unused-vars
  onSelect: (ymd: string) => void;
  onClear?: () => void;
}

const DAY_MS = 86_400_000;
// Any Sunday will do, it's only used to print the weekday names.
const A_SUNDAY = Date.UTC(2026, 11, 20);

const addDays = (ymd: string, days: number) =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

/** One Hijri month to pick a day from. Weeks start on Sunday. */
export const HijriCalendar: React.FC<HijriCalendarProps> = ({
  value,
  end,
  min,
  max,
  isDisabled,
  onSelect,
  onClear,
}) => {
  const { t, i18n } = useTranslation();
  const today = todayYmd();
  const [shown, setShown] = useState(() => {
    const h = toHijri(value || today);
    return { year: h?.year ?? 1448, month: h?.month ?? 1 };
  });

  const isArabic = i18n.language.startsWith("ar");
  const number = useMemo(
    () => new Intl.NumberFormat(isArabic ? "ar-SA" : "en"),
    [isArabic],
  );
  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(i18n.language, {
      // The full Arabic day names don't fit, so Arabic gets one letter a day.
      weekday: isArabic ? "narrow" : "short",
      timeZone: "UTC",
    });
    return Array.from({ length: 7 }, (_, i) =>
      f.format(new Date(A_SUNDAY + i * DAY_MS)),
    );
  }, [i18n.language, isArabic]);

  const first = fromHijri({ ...shown, day: 1 });
  const days = first
    ? Array.from(
        { length: hijriMonthLength(shown.year, shown.month) },
        (_, i) => addDays(first, i),
      )
    : [];

  const move = (months: number) =>
    setShown(({ year, month }) => {
      const index = year * 12 + month - 1 + months;
      return { year: Math.floor(index / 12), month: (index % 12) + 1 };
    });

  const outOfRange = (ymd: string) =>
    Boolean(
      (min && ymd < min.slice(0, 10)) ||
      (max && ymd > max.slice(0, 10)) ||
      isDisabled?.(ymd),
    );

  const navClass =
    "p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5";

  return (
    <div className="w-72 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex">
          <button
            type="button"
            onClick={() => move(-12)}
            aria-label={t("calendar.previousYear", "Previous year")}
            className={navClass}
          >
            <ChevronsLeft className="w-4 h-4 rtl:-rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label={t("calendar.previousMonth", "Previous month")}
            className={navClass}
          >
            <ChevronLeft className="w-4 h-4 rtl:-rotate-180" />
          </button>
        </div>
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {formatHijriMonth(shown.year, shown.month, i18n.language)}
        </span>
        <div className="flex">
          <button
            type="button"
            onClick={() => move(1)}
            aria-label={t("calendar.nextMonth", "Next month")}
            className={navClass}
          >
            <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => move(12)}
            aria-label={t("calendar.nextYear", "Next year")}
            className={navClass}
          >
            <ChevronsRight className="w-4 h-4 rtl:-rotate-180" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1 text-center text-xs text-slate-500 dark:text-slate-400">
        {weekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {first &&
          Array.from({ length: weekdayOf(first) }, (_, i) => (
            <span key={`gap-${i}`} />
          ))}
        {days.map((ymd, i) => {
          const selected = ymd === value || ymd === end;
          const between = Boolean(end && ymd > value && ymd < end);
          return (
            <button
              key={ymd}
              type="button"
              disabled={outOfRange(ymd)}
              onClick={() => onSelect(ymd)}
              title={new Date(`${ymd}T00:00:00Z`).toLocaleDateString(
                i18n.language,
                {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                },
              )}
              className={`h-8 rounded-lg text-sm transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                selected
                  ? "bg-[hsl(var(--primary))] text-white"
                  : between
                    ? "bg-[hsl(var(--primary)/0.15)] text-slate-800 dark:text-slate-100"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
              } ${ymd === today && !selected ? "ring-1 ring-[hsl(var(--primary))]" : ""}`}
            >
              {number.format(i + 1)}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-sm">
        <button
          type="button"
          disabled={outOfRange(today)}
          onClick={() => onSelect(today)}
          title={formatHijri(today, i18n.language)}
          className="px-2 py-1 rounded-lg text-[hsl(var(--primary))] hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-30"
        >
          {t("calendar.today", "Today")}
        </button>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            {t("calendar.clear", "Clear")}
          </button>
        )}
      </div>
    </div>
  );
};
