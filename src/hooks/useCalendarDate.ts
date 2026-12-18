import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useCalendarStore } from "../stores/calendarStore";
import { formatHijri, localYmd } from "../lib/calendar";

// Keeps a date in one piece, so a narrow column can only wrap between the
// Gregorian and the Hijri date.
const keepTogether = (text: string) => text.replace(/ /g, "\u00a0");

// Dates inside text from the server, like "due 2026-12-20" in a notification or
// "2026-12-20T09:00:00Z" in a due date change.
const DATE_IN_TEXT = /\b\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?(?!\d)/g;

/**
 * Shows a date in the calendar the user picked in the top bar.
 *
 * Pass the Gregorian text the page already builds, plus the raw value:
 *   showDate("20 Dec 2026", "2026-12-20")
 *   -> "20 Dec 2026" | "11 Rajab 1448" | "20 Dec 2026 (11 Rajab 1448)"
 * With withTime, the Hijri-only text keeps the time of day.
 *
 * When that Gregorian text uses the browser's own language, build it with
 * calendar: "gregory". Safari prints Hijri by itself for Saudi Arabia.
 */
export function useCalendarDate() {
  const calendar = useCalendarStore((s) => s.calendar);
  const { i18n } = useTranslation();

  const showDate = useCallback(
    (gregorian: string, value?: string | Date | null, withTime = false) => {
      if (calendar === "gregorian" || !gregorian || !value) return gregorian;
      const ymd = localYmd(value);
      const hijri = ymd ? formatHijri(ymd, i18n.language) : "";
      if (!hijri) return gregorian;
      // The line break only shows in table cells with whitespace-pre. Anywhere
      // else it reads as a space.
      if (calendar === "both")
        return `${keepTogether(gregorian)}\n(${keepTogether(hijri)})`;
      if (!withTime) return keepTogether(hijri);
      // ar-SA writes the time in the same Arabic digits as the Hijri date.
      const isArabic = i18n.language.startsWith("ar");
      const time = new Date(value).toLocaleTimeString(
        isArabic ? "ar-SA" : i18n.language,
        { hour: "2-digit", minute: "2-digit" },
      );
      return `${keepTogether(hijri)}${isArabic ? "،" : ","} ${time}`;
    },
    [calendar, i18n.language],
  );

  // Same as showDate, for dates that are already written inside a sentence.
  const showDatesIn = useCallback(
    (text?: string) =>
      (text ?? "").replace(DATE_IN_TEXT, (date) =>
        showDate(date, date, date.includes("T")).replace("\n", " "),
      ),
    [showDate],
  );

  return { calendar, showDate, showDatesIn };
}
