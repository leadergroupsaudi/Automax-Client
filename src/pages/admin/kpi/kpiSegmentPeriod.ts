// SEG-PERIOD (CR change, 2026-12-17): a split's period is one period code —
// a month ("jan".."dec"), quarter ("q1".."q4"), half-year ("h1"/"h2") or the
// year ("annual"). A metric is segmented by its own reporting period or a
// longer one (roll up, never break down):
//   monthly -> month, quarter, half, year · quarterly -> quarter, half, year
//   semi-annual -> half, year · annual -> year · custom -> not segmentable
// Mirrors internal/services/kpi_segmentation_period.go. Replaces the quarter
// + optional month of SEG-MONTH (kpiSegmentMonth.ts).

export type SegPeriodType = "month" | "quarter" | "half" | "year";

export const SEG_PERIOD_TYPES: SegPeriodType[] = [
  "month",
  "quarter",
  "half",
  "year",
];

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

// The period type a reporting frequency produces ("" = not segmentable).
// Accepts both spellings ("monthly"/"Monthly", "semi_annual"/"Semiannual").
export function frequencyPeriodType(
  frequency?: string | null,
): SegPeriodType | "" {
  const f = (frequency ?? "").toLowerCase().replace(/[\s_-]/g, "");
  if (f === "monthly") return "month";
  if (f === "quarterly") return "quarter";
  if (f === "semiannual") return "half";
  if (f === "annual" || f === "annually") return "year";
  return "";
}

// The period types a metric of frequency may be segmented by.
export function allowedPeriodTypes(frequency?: string | null): SegPeriodType[] {
  const own = frequencyPeriodType(frequency);
  if (!own) return [];
  return SEG_PERIOD_TYPES.slice(SEG_PERIOD_TYPES.indexOf(own));
}

export function periodCodesOf(type: SegPeriodType): string[] {
  switch (type) {
    case "month":
      return MONTHS;
    case "quarter":
      return ["q1", "q2", "q3", "q4"];
    case "half":
      return ["h1", "h2"];
    case "year":
      return ["annual"];
  }
}

export function periodTypeOf(code?: string | null): SegPeriodType | "" {
  const c = (code ?? "").toLowerCase();
  if (c === "annual") return "year";
  if (c === "h1" || c === "h2") return "half";
  if (/^q[1-4]$/.test(c)) return "quarter";
  if (MONTHS.includes(c)) return "month";
  return "";
}

// First month (1-12) of a period, for time ordering.
export function periodStartMonth(code: string): number {
  const c = code.toLowerCase();
  const type = periodTypeOf(c);
  if (type === "month") return MONTHS.indexOf(c) + 1;
  if (type === "quarter") return (Number(c[1]) - 1) * 3 + 1;
  if (type === "half") return c === "h1" ? 1 : 7;
  return 1;
}

// Sort key inside one year: by start month, the longer period first.
export function periodSortKey(code: string): number {
  // year (3) -> +0, half -> +1, quarter -> +2, month -> +3
  return (
    periodStartMonth(code) * 10 +
    (3 - SEG_PERIOD_TYPES.indexOf(periodTypeOf(code) || "year"))
  );
}

// The period this date falls in, for a type (dialog default).
export function currentPeriod(type: SegPeriodType, now = new Date()): string {
  const m = now.getMonth();
  if (type === "month") return MONTHS[m];
  if (type === "quarter") return `q${Math.floor(m / 3) + 1}`;
  if (type === "half") return m < 6 ? "h1" : "h2";
  return "annual";
}

// "Feb", "Q1", "H1" or the full-year label, without the year.
export function periodName(
  code: string,
  language: string,
  fullYear: string,
): string {
  const c = code.toLowerCase();
  const type = periodTypeOf(c);
  if (type === "month") {
    return new Date(2000, MONTHS.indexOf(c), 1).toLocaleString(language, {
      month: "short",
    });
  }
  if (type === "year") return fullYear;
  return c.toUpperCase();
}

// "Feb 2026", "Q1 2026", "H1 2026" or "2026".
export function periodLabel(
  code: string | undefined,
  year: number,
  language: string,
): string {
  const c = (code ?? "").toLowerCase();
  if (periodTypeOf(c) === "year") return String(year);
  if (!c) return String(year);
  return `${periodName(c, language, "")} ${year}`;
}
