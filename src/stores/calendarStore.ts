import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CalendarMode = "gregorian" | "hijri" | "both";

interface CalendarState {
  calendar: CalendarMode;
  // eslint-disable-next-line no-unused-vars
  setCalendar: (calendar: CalendarMode) => void;
}

// The calendar the user picks and reads dates in. Only the screen changes:
// dates still go to the API as normal (Gregorian) dates.
export const useCalendarStore = create<CalendarState>()(
  persist(
    (set) => ({
      calendar: "gregorian",
      setCalendar: (calendar) => set({ calendar }),
    }),
    { name: "app_calendar" },
  ),
);
