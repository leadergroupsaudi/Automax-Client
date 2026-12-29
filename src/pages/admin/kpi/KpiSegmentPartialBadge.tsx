// PARTIAL-QUARTER (CR change, 2026-12-16): badge for a quarter Actual built
// from only some of its months. To revert, delete this file,
// kpiSegmentPartial.ts and the code tagged PARTIAL-QUARTER.
import React from "react";
import { useTranslation } from "react-i18next";
import type { KpiSegmentationActual } from "../../../types/kpi";
import { partialParams, usePartialText } from "./kpiSegmentPartial";

export const KpiSegmentPartialBadge: React.FC<{
  actual: KpiSegmentationActual | undefined;
}> = ({ actual }) => {
  const { t, i18n } = useTranslation();
  const text = usePartialText(actual);
  if (!text) return null;
  return (
    <span
      title={text}
      className="ms-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
    >
      {/* SEG-PERIOD: with its unit (months / quarters / half-years) */}
      {actual &&
        t(
          "kpi.segmentation.partialBadge",
          partialParams(actual, t, i18n.language),
        )}
    </span>
  );
};
