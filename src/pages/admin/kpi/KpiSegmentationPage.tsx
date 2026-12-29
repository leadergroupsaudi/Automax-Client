import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  Plus,
  Trash2,
  Pencil,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Layers,
  ChevronLeft, // SEG-CHART
  ChevronRight, // SEG-CHART
  ChevronDown, // SEG-POPUP
} from "lucide-react";
import {
  useKpiSegmentGroups,
  useDeleteKpiSegmentation,
  useKpiCardDefinitions,
  useSegmentationDimensions,
} from "../../../hooks/useKpi";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import type { KpiSegmentGroup, KpiSegmentSplitKey } from "../../../types/kpi";
import { useConfirm } from "@/components/common/ConfirmProvider";
// SEG-POPUP: the graph opens per KPI in a popup (was the page-wide
// KpiSegmentChart above the list).
import { KpiSegmentGraphModal } from "./KpiSegmentGraphModal";
import { KpiSegmentSplitDialog } from "./KpiSegmentSplitDialog";
// PARTIAL-QUARTER
import { KpiSegmentPartialBadge } from "./KpiSegmentPartialBadge";
// SEG-MONTH
// SEG-PERIOD (was monthName, quarterMonths, segmentPeriodLabel from ./kpiSegmentMonth)
import {
  SEG_PERIOD_TYPES,
  periodCodesOf,
  periodLabel,
  periodName,
  type SegPeriodType,
} from "./kpiSegmentPeriod";

// KPI Segmentation screen (Goal Management > KPI Management > Segmentation):
// segments divide a metric's quarter Actual between departments or another
// dimension. Grouped list (KPI/metric row with the read-only Actual, its
// segments, then an allocated total row).
// SEG-POPUP (2026-12-18): each KPI row opens/closes on its own (arrow; closed
// rows show only "N segments"), Expand all / Collapse all above the list, and
// the KPI code opens that split's stacked column graph in a popup. Rows start
// closed. The graph no longer shows above the list.

const groupKey = (g: KpiSegmentGroup) =>
  `${g.kpi_type}|${g.kpi_code}|${g.metric_id ?? "legacy"}|${g.year}|${g.period_code}|${g.dimension_name}`; // SEG-PERIOD: period_code

export const KpiSegmentationPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language?.startsWith("ar");
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [dimensionFilter, setDimensionFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  // SEG-PERIOD: period type + period filters (were Quarter + Month).
  const [periodTypeFilter, setPeriodTypeFilter] = useState<SegPeriodType | "">(
    "",
  );
  const [periodFilter, setPeriodFilter] = useState("");
  // SEG-CHART: page of the grouped list and chart (20 splits a page).
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const params = useMemo(
    () => ({
      search: search.trim() || undefined,
      dimension: dimensionFilter || undefined,
      year: yearFilter ? Number(yearFilter) : undefined,
      period_type: periodTypeFilter || undefined, // SEG-PERIOD
      period: periodFilter || undefined, // SEG-PERIOD
    }),
    [search, dimensionFilter, yearFilter, periodTypeFilter, periodFilter], // SEG-PERIOD
  );
  // SEG-CHART: back to page 1 whenever a filter changes.
  const [pagedFor, setPagedFor] = useState(params);
  if (pagedFor !== params) {
    setPagedFor(params);
    setPage(1);
  }

  const {
    data: groupsData,
    isLoading,
    error,
  } = useKpiSegmentGroups({
    ...params,
    page,
    limit: PAGE_SIZE,
  }); // SEG-CHART: paged (was useKpiSegmentGroups(params))
  const groups = groupsData?.items ?? [];
  const totalPages = groupsData?.totalPages ?? 1;
  const totalItems = groupsData?.totalItems ?? 0;
  const { data: allCards } = useKpiCardDefinitions();
  const { data: dimensionsData } = useSegmentationDimensions();
  const dimensions = (dimensionsData ?? []) as {
    id: string;
    name_en: string;
    name_ar?: string;
    is_active?: boolean;
  }[];
  const activeDimensions = dimensions.filter((d) => d.is_active !== false);
  const cards = (allCards ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    label: `${c.code} — ${isAr && c.name_ar ? c.name_ar : c.name_en}`,
    frequency: c.reporting_frequency, // SEG-PERIOD
  }));
  const deleteSeg = useDeleteKpiSegmentation();

  // SEG-POPUP: open KPI rows (by groupKey) and the split shown in the popup.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [graphGroup, setGraphGroup] = useState<KpiSegmentGroup | null>(null);
  const toggleRow = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const expandAll = () =>
    setExpanded((prev) => new Set([...prev, ...groups.map(groupKey)]));
  const collapseAll = () => setExpanded(new Set());

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editKey, setEditKey] = useState<KpiSegmentSplitKey | undefined>();

  const openAdd = () => {
    setEditKey(undefined);
    setDialogOpen(true);
  };
  const openEdit = (g: KpiSegmentGroup) => {
    if (!g.metric_id) return;
    setEditKey({
      kpi_code: g.kpi_code,
      kpi_type: g.kpi_type,
      metric_id: g.metric_id,
      year: g.year,
      period_code: g.period_code, // SEG-PERIOD
      dimension_name: g.dimension_name,
    });
    setDialogOpen(true);
  };
  const handleDelete = async (id: string) => {
    if (await confirm(t("kpi.segmentation.deleteConfirm"))) {
      try {
        await deleteSeg.mutateAsync(id);
      } catch {
        // The error toast is shown by the mutation.
      }
    }
  };

  // A dimension's name in the UI language (stored by its English name).
  const dimensionLabel = (name: string) => {
    const dim = dimensions.find(
      (d) => d.name_en.toLowerCase() === name.toLowerCase(),
    );
    return isAr && dim?.name_ar ? dim.name_ar : name;
  };

  const dimensionOptions = Array.from(
    new Set([
      ...activeDimensions.map((d) => d.name_en),
      ...groups.map((g) => g.dimension_name),
    ]),
  );

  const fmt = (v: number, precision = 0) =>
    v.toLocaleString(undefined, {
      maximumFractionDigits: Math.max(precision, 2),
    });

  const th =
    "px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 uppercase whitespace-nowrap";
  const thEnd =
    "px-4 py-3 ltr:text-right rtl:text-left text-xs font-semibold text-slate-500 uppercase whitespace-nowrap";
  const filterCls =
    "px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500";

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-purple-500/10">
            <Layers className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {t("kpi.segmentation.title")}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("kpi.segmentation.subtitle")}
            </p>
          </div>
        </div>
        <Button size="xl" onClick={openAdd}>
          <Plus className="w-4 h-4" />
          {t("kpi.segmentation.addSegment")}
        </Button>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("kpi.segmentation.searchPlaceholder")}
            className={`ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-64`}
          />
        </div>
        <Select
          value={dimensionFilter}
          onChange={(v) => setDimensionFilter(v)}
          className="w-48"
          options={[
            { value: "", label: t("kpi.segmentation.allDimensions") },
            ...dimensionOptions.map((d) => ({
              value: d,
              label: dimensionLabel(d),
            })),
          ]}
        />
        <input
          type="number"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          placeholder={t("kpi.segmentation.year")}
          className={`${filterCls} placeholder-slate-400 w-24`}
        />
        {/* SEG-PERIOD: period type and period filters */}
        <Select
          value={periodTypeFilter}
          onChange={(v) => {
            setPeriodTypeFilter(v as SegPeriodType | "");
            setPeriodFilter("");
          }}
          className="w-44"
          options={[
            { value: "", label: t("kpi.segmentation.allPeriodTypes") },
            ...SEG_PERIOD_TYPES.map((pt) => ({
              value: pt,
              label: t(`kpi.segmentation.periodTypes.${pt}`),
            })),
          ]}
        />
        {periodTypeFilter && periodTypeFilter !== "year" && (
          <Select
            value={periodFilter}
            onChange={(v) => setPeriodFilter(v)}
            className="w-44"
            options={[
              { value: "", label: t("kpi.segmentation.allPeriods") },
              ...periodCodesOf(periodTypeFilter).map((c) => ({
                value: c,
                label: periodName(
                  c,
                  i18n.language,
                  t("kpi.segmentation.fullYear"),
                ),
              })),
            ]}
          />
        )}
      </div>

      {/* SEG-POPUP: hint + Expand all / Collapse all (was the chart) */}
      {!isLoading && !error && groups.length > 0 && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("kpi.segmentation.graphHint")}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="lg" onClick={expandAll}>
              {t("kpi.segmentation.expandAll")}
            </Button>
            <Button variant="outline" size="lg" onClick={collapseAll}>
              {t("kpi.segmentation.collapseAll")}
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <p className="text-sm font-medium">
                {t("kpi.segmentation.failedToLoad")}
              </p>
            </div>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Layers className="w-10 h-10 text-slate-400 mb-3" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t("kpi.segmentation.empty")}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {t("kpi.segmentation.emptyHint")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800">
                  <th className={th}>{t("kpi.performance.table.kpiCode")}</th>
                  <th className={th}>{t("kpi.segmentation.period")}</th>
                  <th className={th}>{t("kpi.segmentation.dimension")}</th>
                  <th className={th}>{t("kpi.segmentation.segment")}</th>
                  <th className={th}>{t("kpi.segmentation.deptZone")}</th>
                  <th className={thEnd}>{t("kpi.segmentation.actual")}</th>
                  <th className={th}>{t("kpi.segmentation.shareOfKpi")}</th>
                  <th className={thEnd}>{t("common.actions")}</th>
                </tr>
              </thead>
              {groups.map((g) => {
                const p = g.decimal_precision ?? 0;
                const actual = g.actual.actual;
                const kpiName =
                  isAr && g.kpi_name_ar ? g.kpi_name_ar : g.kpi_name_en;
                const reason = !g.actual.available
                  ? g.actual.reason
                  : undefined;
                const key = groupKey(g); // SEG-POPUP
                const isOpen = expanded.has(key);
                return (
                  <tbody
                    key={key}
                    className="border-b-4 border-slate-100 dark:border-slate-900/40"
                  >
                    {/* KPI / metric row — the Actual is read-only */}
                    <tr className="bg-slate-50/70 dark:bg-slate-900/30">
                      {/* SEG-POPUP: arrow opens/closes the row; the code opens the graph */}
                      <td className="px-4 py-3 text-sm whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleRow(key)}
                            aria-expanded={isOpen}
                            aria-label={t(
                              isOpen
                                ? "kpi.segmentation.collapseRow"
                                : "kpi.segmentation.expandRow",
                            )}
                            title={t(
                              isOpen
                                ? "kpi.segmentation.collapseRow"
                                : "kpi.segmentation.expandRow",
                            )}
                            className="p-1 rounded-md border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setGraphGroup(g)}
                            className="font-mono font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
                          >
                            {g.kpi_code}
                          </button>
                        </div>
                      </td>
                      <td
                        colSpan={4}
                        className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <span className="font-medium">{kpiName}</span>
                        {g.metric_name && (
                          <span className="text-slate-500">
                            {" · "}
                            {g.metric_code ? `${g.metric_code} — ` : ""}
                            {g.metric_name}
                          </span>
                        )}
                        {g.legacy && (
                          <span className="ms-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                            {t("kpi.segmentation.legacy")}
                          </span>
                        )}
                        {/* PARTIAL-QUARTER */}
                        <KpiSegmentPartialBadge actual={g.actual} />
                      </td>
                      <td className="px-4 py-3 text-sm tabular-nums ltr:text-right rtl:text-left font-semibold text-slate-900 dark:text-white">
                        {actual !== null ? fmt(actual, p) : "—"}
                        {g.unit && actual !== null && (
                          <>
                            {" "}
                            <span className="text-xs font-normal text-slate-500">
                              {g.unit}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {isOpen
                          ? t("kpi.segmentation.kpiActualReadOnly")
                          : t("kpi.segmentation.segmentCount", {
                              count: g.segments.length,
                            })}
                      </td>
                      <td className="px-4 py-3 ltr:text-right rtl:text-left">
                        {!g.legacy && (
                          <button
                            onClick={() => openEdit(g)}
                            className="text-sm text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                          >
                            {t("kpi.segmentation.editSplit")}
                          </button>
                        )}
                      </td>
                    </tr>

                    {isOpen && (g.status === "over" || reason || g.legacy) && (
                      <tr>
                        <td colSpan={8} className="px-4 py-2">
                          <div className="flex items-start gap-2 text-xs rounded-md px-3 py-2 bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            {g.legacy
                              ? t("kpi.segmentation.legacyNote")
                              : g.status === "over"
                                ? t("kpi.segmentation.overWarning", {
                                    allocated: fmt(g.allocated, p),
                                    actual: fmt(actual ?? 0, p),
                                    over: fmt(-(g.remaining ?? 0), p), // SEG-LIMIT
                                  })
                                : t(`kpi.segmentation.reason.${reason}`, {
                                    approved: g.actual.approved_periods,
                                    required: g.actual.required_periods,
                                    // SEG-REASON-PERIOD: e.g. "Mar 2026"
                                    period: periodLabel(
                                      g.period_code,
                                      g.year,
                                      i18n.language,
                                    ),
                                  })}
                          </div>
                        </td>
                      </tr>
                    )}

                    {isOpen &&
                      g.segments.map((s) => (
                        <tr
                          key={s.id}
                          className="border-t border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-4 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                            {s.kpi_code}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {/* SEG-MONTH: was Q{s.quarter} / {s.year} */}
                            {
                              periodLabel(
                                s.period_code,
                                s.year,
                                i18n.language,
                              ) /* SEG-PERIOD */
                            }
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                              {dimensionLabel(s.dimension_name)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                            {s.segment_name}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                            {s.zone || s.department?.name || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm tabular-nums ltr:text-right rtl:text-left text-slate-700 dark:text-slate-300">
                            {fmt(s.actual, p)}
                          </td>
                          <td className="px-4 py-3">
                            {s.share_pct !== null ? (
                              <div className="flex items-center gap-2 min-w-[140px]">
                                <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                  <div
                                    className="h-full bg-blue-500"
                                    style={{
                                      width: `${Math.min(100, s.share_pct)}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400 w-12 ltr:text-right rtl:text-left">
                                  {s.share_pct.toFixed(1)}%
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              {!g.legacy && (
                                <button
                                  onClick={() => openEdit(g)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                                  title={t("common.edit")}
                                  aria-label={t("common.edit")}
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => handleDelete(s.id)}
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                title={t("common.delete")}
                                aria-label={t("common.delete")}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                    {/* Allocated / Unallocated total row */}
                    {isOpen && (
                      <tr className="border-t border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/20">
                        <td
                          colSpan={5}
                          className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300"
                        >
                          {t("kpi.segmentation.allocatedRow")}
                        </td>
                        <td className="px-4 py-2 text-sm tabular-nums ltr:text-right rtl:text-left font-semibold text-slate-900 dark:text-white">
                          {fmt(g.allocated, p)}
                        </td>
                        <td colSpan={2} className="px-4 py-2 text-xs">
                          {actual !== null &&
                          actual > 0 &&
                          g.remaining !== null ? (
                            <span
                              className={
                                g.status === "over"
                                  ? "text-amber-600 dark:text-amber-400 font-medium" // SEG-LIMIT
                                  : g.status === "full"
                                    ? "text-green-600 dark:text-green-400 font-medium"
                                    : "text-slate-600 dark:text-slate-400"
                              }
                            >
                              {g.status === "over"
                                ? t("kpi.segmentation.overAmount", {
                                    value: fmt(-g.remaining, p), // SEG-LIMIT
                                  })
                                : t("kpi.segmentation.allocatedSummary", {
                                    pct: ((g.allocated / actual) * 100).toFixed(
                                      1,
                                    ),
                                    value: fmt(g.remaining, p),
                                  })}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
        {/* SEG-CHART: pager — the chart and the list show the same page */}
        {!isLoading && !error && totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-700/60 text-sm text-slate-600 dark:text-slate-400">
            <span>
              {t("kpi.segmentation.pageOf", {
                page,
                total: totalPages,
                count: totalItems,
              })}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                {t("common.previous")}
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 disabled:opacity-40"
              >
                {t("common.next")}
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SEG-POPUP: closing it leaves the rows' open/closed state as is */}
      <KpiSegmentGraphModal
        group={graphGroup}
        onClose={() => setGraphGroup(null)}
      />

      <KpiSegmentSplitDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        editKey={editKey}
        cards={cards}
        dimensions={activeDimensions}
      />
    </div>
  );
};
