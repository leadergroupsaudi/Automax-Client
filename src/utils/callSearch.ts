import {
  endOfDay,
  endOfMonth,
  format,
  formatISO,
  startOfDay,
  startOfMonth,
  subDays,
  subMonths,
} from "date-fns";
import type { CallLogListParams } from "@/api/admin";

export const QUICK_RANGES = [
  "today",
  "yesterday",
  "last7",
  "last30",
  "thisMonth",
  "lastMonth",
] as const;

export type QuickRange = (typeof QUICK_RANGES)[number];

export const CALL_SORTS = ["newest", "oldest", "longest", "shortest"] as const;

export type CallSort = (typeof CALL_SORTS)[number];

export interface CallFilters {
  /** "custom" when dates are set by hand, "" for no date filter. */
  range: QuickRange | "custom" | "";
  startAt?: Date;
  endAt?: Date;
  caller: string;
  dialed: string;
  sort: CallSort;
}

export const EMPTY_CALL_FILTERS: CallFilters = {
  range: "",
  caller: "",
  dialed: "",
  sort: "newest",
};

/** Local start and end of a quick range. */
export function quickRangeDates(
  range: QuickRange,
  now = new Date(),
): { from: Date; to: Date } {
  switch (range) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "yesterday": {
      const y = subDays(now, 1);
      return { from: startOfDay(y), to: endOfDay(y) };
    }
    case "last7":
      return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "last30":
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "thisMonth":
      return { from: startOfMonth(now), to: endOfDay(now) };
    case "lastMonth": {
      const m = subMonths(now, 1);
      return { from: startOfMonth(m), to: endOfMonth(m) };
    }
  }
}

export type RangeError = "endBeforeStart";

const SORT_PARAMS: Record<
  CallSort,
  Pick<CallLogListParams, "sort_by" | "sort_dir">
> = {
  newest: { sort_by: "created_at", sort_dir: "desc" },
  oldest: { sort_by: "created_at", sort_dir: "asc" },
  longest: { sort_by: "duration", sort_dir: "desc" },
  shortest: { sort_by: "duration", sort_dir: "asc" },
};

/** Builds the API params, or an error if the range is reversed. Either date may be left open. */
export function toSearchParams(f: CallFilters): {
  params: Partial<CallLogListParams>;
  error: RangeError | null;
} {
  const params: Partial<CallLogListParams> = {
    caller_number: f.caller.trim() || undefined,
    dialed_number: f.dialed.trim() || undefined,
    ...SORT_PARAMS[f.sort],
  };
  let from: Date | undefined;
  let to: Date | undefined;
  if (f.startAt) {
    from = new Date(f.startAt);
    from.setSeconds(0, 0);
  }
  if (f.endAt) {
    // Include the whole end minute.
    to = new Date(f.endAt);
    to.setSeconds(59, 999);
  }
  if (from && to && to < from) return { params, error: "endBeforeStart" };
  return {
    params: {
      ...params,
      start_date: from && formatISO(from),
      end_date: to && format(to, "yyyy-MM-dd'T'HH:mm:ss.SSSxxx"),
    },
    error: null,
  };
}
