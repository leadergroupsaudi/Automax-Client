// PARTIAL-QUARTER (CR change, 2026-12-16): helpers for a quarter Actual built
// from only some of its months (backend AllowPartialQuarter). To revert,
// delete this file, KpiSegmentPartialBadge.tsx and the code tagged
// PARTIAL-QUARTER (grep -rn PARTIAL-QUARTER src).
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
// SEG-PERIOD
import { periodName, periodTypeOf } from "./kpiSegmentPeriod";
import type { KpiSegmentationActual } from "../../../types/kpi";

// "Jan, Mar" (or "Q1, Q2", "H1") in the UI language, from period codes.
// SEG-PERIOD: quarters and half-years too (was months only).
export function partialMonths(
  periods: string[] | undefined,
  language: string,
): string {
  return (periods ?? [])
    .filter((c) => periodTypeOf(c) !== "")
    .map((c) => periodName(c, language, ""))
    .join(language.startsWith("ar") ? "، " : ", ");
}

// The values of the partial texts: counts, their unit (months / quarters /
// half-years, SEG-PERIOD) and the periods used.
export function partialParams(
  actual: KpiSegmentationActual,
  t: TFunction,
  language: string,
) {
  return {
    approved: actual.approved_periods,
    required: actual.required_periods,
    unit: t(`kpi.segmentation.unit.${actual.period_unit || "month"}`),
    months: partialMonths(actual.periods, language),
  };
}

// The partial-period message, or "" when the Actual is not partial.
export function usePartialText(
  actual: KpiSegmentationActual | undefined,
): string {
  const { t, i18n } = useTranslation();
  if (!actual?.partial) return "";
  return t(
    "kpi.segmentation.partialNote",
    partialParams(actual, t, i18n.language),
  );
}
