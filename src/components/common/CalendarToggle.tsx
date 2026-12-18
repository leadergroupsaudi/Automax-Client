import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarDays } from "lucide-react";
import { useCalendarStore, type CalendarMode } from "@/stores/calendarStore";
import { formatHijri, todayYmd } from "@/lib/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";

const MODES: CalendarMode[] = ["gregorian", "hijri", "both"];

/** Top bar menu to pick how dates are shown and picked. */
export default function CalendarToggle() {
  const { t, i18n } = useTranslation();
  const { calendar, setCalendar } = useCalendarStore();
  const [open, setOpen] = useState(false);

  const labels: Record<CalendarMode, string> = {
    gregorian: t("calendar.gregorian", "Gregorian"),
    hijri: t("calendar.hijri", "Hijri"),
    both: t("calendar.both", "Both"),
  };

  // Today's date in each mode, so the user can see what they're choosing.
  const gregorianToday = new Date().toLocaleDateString(i18n.language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const hijriToday = formatHijri(todayYmd(), i18n.language);
  const examples: Record<CalendarMode, string> = {
    gregorian: gregorianToday,
    hijri: hijriToday,
    both: `${gregorianToday} (${hijriToday})`,
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={t("calendar.title", "Calendar")}
          aria-label={t("calendar.title", "Calendar")}
          className="flex items-center gap-1.5 p-2 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors"
        >
          <CalendarDays className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-medium">
            {labels[calendar]}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-0 px-0 py-2">
        <p className="px-3 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {t("calendar.title", "Calendar")}
        </p>
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              setCalendar(mode);
              setOpen(false);
            }}
            className={`w-full px-3 py-2.5 text-sm text-start transition-colors ${
              calendar === mode
                ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60"
            }`}
          >
            <p className="font-medium">{labels[mode]}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {examples[mode]}
            </p>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
