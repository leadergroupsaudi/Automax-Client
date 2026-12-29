import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { Modal } from "../../../components/ui/Modal";
import { Button } from "@/ui/button";
import type { KpiSegmentGroup } from "../../../types/kpi";
import { periodLabel } from "./kpiSegmentPeriod";
import { KpiSegmentPartialBadge } from "./KpiSegmentPartialBadge";

// SEG-POPUP (2026-12-18): the Segmentation graph of ONE split, opened by
// clicking its KPI code in the list (it replaces the page-wide chart that sat
// above the list, KpiSegmentChart.tsx, which is no longer rendered). Same
// layout as the Benchmark Comparison popup: title, "KPI · metric · period",
// one stacked column (one coloured part per segment, grey Unallocated part),
// a legend with values and the Metric Actual.
// Colours: the dataviz reference categorical palette, fixed CVD-validated
// order (light / dark steps); past 8 segments the colours repeat.
// SEG-LIMIT: a split saved above the Metric Actual (limit unticked, or the
// Actual dropped later) gets a dashed "Metric Actual" line, a hatched "Over
// the Metric Actual" legend item and the total of the segments.
const PALETTE_SIZE = 8;
const UNALLOCATED_KEY = "__unallocated";

const VIZ_STYLE = `
.seg-pop {
  --seg-surface: #ffffff;
  --seg-text: #191919;
  --seg-text-2: #666666;
  --seg-grid: #e5e5e5;
  --seg-1: #257de0; --seg-2: #f47230; --seg-3: #00b894; --seg-4: #f2a600;
  --seg-5: #ee7fac; --seg-6: #008a17; --seg-7: #6a4ce2; --seg-8: #ec4647;
  --seg-unallocated: #e2e2e2;
  --seg-limit: #dc2626;
  --seg-over: #b45309;
}
.dark .seg-pop {
  --seg-surface: #1e293b;
  --seg-text: #efefef;
  --seg-text-2: #9c9c9c;
  --seg-grid: #334155;
  --seg-1: #338ced; --seg-2: #e76624; --seg-3: #00a888; --seg-4: #d28e05;
  --seg-5: #e24d8b; --seg-6: #0aac23; --seg-7: #9887ef; --seg-8: #eb6263;
  --seg-unallocated: #475569;
  --seg-limit: #f87171;
  --seg-over: #fbbf24;
}
`;

const fmt = (v: number, precision: number) =>
  v.toLocaleString(undefined, {
    maximumFractionDigits: Math.max(precision, 2),
  });

interface Part {
  key: string;
  name: string;
  value: number;
  color: string;
}

interface Props {
  group: KpiSegmentGroup | null;
  onClose: () => void;
}

export const KpiSegmentGraphModal: React.FC<Props> = ({ group, onClose }) => {
  const { t, i18n } = useTranslation();

  const { parts, row, maxValue } = useMemo(() => {
    if (!group) return { parts: [] as Part[], row: {}, maxValue: 0 };
    // Bottom to top in list order.
    const parts: Part[] = group.segments.map((s, i) => ({
      key: `s${i}`,
      name: s.zone ? `${s.segment_name} (${s.zone})` : s.segment_name,
      value: s.actual,
      color: `var(--seg-${(i % PALETTE_SIZE) + 1})`,
    }));
    const unallocated = Math.max(group.remaining ?? 0, 0);
    if (unallocated > 0) {
      parts.push({
        key: UNALLOCATED_KEY,
        name: t("kpi.segmentation.unallocated"),
        value: unallocated,
        color: "var(--seg-unallocated)",
      });
    }
    const row: Record<string, number | string> = { col: "x" };
    parts.forEach((p) => (row[p.key] = p.value));
    const maxValue = Math.max(
      group.actual.actual ?? 0,
      parts.reduce((sum, p) => sum + p.value, 0),
    );
    return { parts, row, maxValue };
  }, [group, t]);

  const p = group?.decimal_precision ?? 0;
  // SEG-LIMIT: how far the segments go above the Metric Actual.
  const metricActual = group?.actual.actual ?? null;
  const over =
    metricActual !== null && group?.remaining != null && group.remaining < 0
      ? -group.remaining
      : 0;
  const minLabelled = maxValue * 0.06;
  const metric = group?.metric_name || group?.metric_code;

  return (
    <Modal isOpen={group !== null} onClose={onClose} size="2xl">
      {group && (
        <div className="seg-pop p-6 space-y-4">
          <style>{VIZ_STYLE}</style>
          <div className="pe-10">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {t("kpi.segmentation.graphTitle")}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {group.kpi_code}
              {metric ? ` · ${metric}` : ""}
              {" · "}
              {periodLabel(group.period_code, group.year, i18n.language)}
              <KpiSegmentPartialBadge actual={group.actual} />
            </p>
          </div>

          {parts.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              {t("kpi.segmentation.noSegmentsToChart")}
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div
                className={`${over > 0 ? "w-72" : "w-44"} shrink-0`}
                dir="ltr"
              >
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart
                    data={[row]}
                    margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid vertical={false} stroke="var(--seg-grid)" />
                    <XAxis
                      dataKey="col"
                      hide
                      // SEG-LIMIT: room for the "Metric Actual" label
                      padding={over > 0 ? { left: 0, right: 96 } : undefined}
                    />
                    <YAxis
                      tick={{ fill: "var(--seg-text-2)", fontSize: 11 }}
                      axisLine={{ stroke: "var(--seg-grid)" }}
                      tickLine={false}
                      width={44}
                      domain={[0, "auto"]}
                    />
                    {parts.map((part) => (
                      <Bar
                        key={part.key}
                        dataKey={part.key}
                        stackId="split"
                        fill={part.color}
                        stroke="var(--seg-surface)"
                        strokeWidth={2}
                        maxBarSize={80}
                        isAnimationActive={false}
                      >
                        <LabelList
                          dataKey={part.key}
                          position="center"
                          fill={
                            part.key === UNALLOCATED_KEY
                              ? "var(--seg-text)"
                              : "#191919"
                          }
                          fontSize={12}
                          fontWeight={600}
                          formatter={(v: unknown) =>
                            typeof v === "number" && v >= minLabelled
                              ? fmt(v, p)
                              : ""
                          }
                        />
                      </Bar>
                    ))}
                    {over > 0 && metricActual !== null && (
                      <ReferenceLine
                        y={metricActual}
                        stroke="var(--seg-limit)"
                        strokeDasharray="5 4"
                        strokeWidth={1.5}
                        ifOverflow="extendDomain"
                        label={{
                          value: `${t("kpi.segmentation.metricActual")} ${fmt(metricActual, p)}`,
                          position: "insideTopRight",
                          fill: "var(--seg-limit)",
                          fontSize: 10,
                          fontWeight: 600,
                        }}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 min-w-0">
                {/* SEG-LIMIT: over the Metric Actual, at the top */}
                {over > 0 && (
                  <div className="flex items-center gap-2 text-sm font-semibold text-[color:var(--seg-over)]">
                    <svg
                      width="14"
                      height="14"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <defs>
                        <pattern
                          id="seg-over-hatch"
                          width="4"
                          height="4"
                          patternUnits="userSpaceOnUse"
                          patternTransform="rotate(45)"
                        >
                          <rect width="2" height="4" fill="var(--seg-limit)" />
                        </pattern>
                      </defs>
                      <rect
                        width="14"
                        height="14"
                        rx="3"
                        fill="url(#seg-over-hatch)"
                        stroke="var(--seg-limit)"
                      />
                    </svg>
                    <span className="truncate">
                      {t("kpi.segmentation.overMetricActual")} - {fmt(over, p)}
                    </span>
                  </div>
                )}
                {/* Legend top to bottom, like the column */}
                {[...parts].reverse().map((part) => (
                  <div
                    key={part.key}
                    className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <svg
                      width="14"
                      height="14"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <rect width="14" height="14" rx="3" fill={part.color} />
                    </svg>
                    <span className="truncate">
                      {part.name} - {fmt(part.value, p)}
                    </span>
                  </div>
                ))}
                <p className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                  {t("kpi.segmentation.metricActual")}:{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {group.actual.actual !== null
                      ? fmt(group.actual.actual, p)
                      : "—"}
                    {group.unit && group.actual.actual !== null
                      ? ` ${group.unit}`
                      : ""}
                  </span>
                  {over > 0 && (
                    <>
                      {" · "}
                      {t("kpi.segmentation.totalOfSegments")}:{" "}
                      <span className="font-semibold text-[color:var(--seg-over)]">
                        {fmt(group.allocated, p)}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button size="xl" variant="outline" onClick={onClose}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
