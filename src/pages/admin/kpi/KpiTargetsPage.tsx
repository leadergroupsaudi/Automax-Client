import { KPI_BULK_IMPORT_ENABLED } from "@/api/client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Crosshair,
  Plus,
  AlertCircle,
  X,
  HelpCircle,
  History,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";
import {
  useKpiTargets,
  useSetKpiTarget,
  useUpdateKpiTarget,
  useDeleteKpiTarget,
  useTransitionKpiTarget,
  useKpiCardDefinitions,
  useKpiMetricsByCode,
  useKpiAccess,
} from "../../../hooks/useKpi";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { usePermissions } from "../../../hooks/usePermissions";
import { PERMISSIONS } from "../../../constants/permissions";
import type {
  KpiTarget,
  KpiTargetType,
  KpiTargetBasis,
  KpiThresholdMode,
  KpiTargetStatus,
} from "../../../types/kpi";
import {
  getYearOptions,
  TARGET_YEAR_MIN,
  TARGET_YEAR_MAX,
  getPeriodOptionsByFrequency,
  TARGET_TYPE_OPTIONS,
  TARGET_BASIS_OPTIONS,
  THRESHOLD_MODE_OPTIONS,
  TARGET_STATUS_OPTIONS,
  REPORTING_MONTHS,
  REPORTING_QUARTERS,
  REPORTING_SEMI_ANNUALS,
  MILESTONE_TARGET_TYPE,
  customPeriodCode,
  parseCustomPeriod,
  periodCodeLabel,
  isAdHocFrequency,
} from "../../../types/kpi";
import { CalendarDateInput } from "../../../components/ui/CalendarDateInput";

// Period dropdown value that switches the form to a Milestone / Ad Hoc
// custom date range; never sent to the backend.
const CUSTOM_RANGE_OPTION = "__custom__";

// An Annual Target always covers the whole year (period "annual").
const ANNUAL_TARGET_TYPE: KpiTargetType = "Annual Target";

const statusColorMap: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300",
  submitted: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400",
  approved:
    "bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400",
  returned:
    "bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400",
  rejected: "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400",
  locked:
    "bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400",
  superseded:
    "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400",
};

// Presentational-only IDs (backend targets don't ship a human code today) —
// derived from the real record id so it stays stable per target.
function formatTargetId(id: string): string {
  return `TGT-${id
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase()}`;
}

function formatPeriodLabel(year: number, periodCode: string): string {
  if (parseCustomPeriod(periodCode)) return periodCodeLabel(periodCode);
  const code = periodCode.toLowerCase();
  const monthIdx = REPORTING_MONTHS.findIndex((m) => m.toLowerCase() === code);
  if (monthIdx >= 0) return `${REPORTING_MONTHS[monthIdx]} ${year}`;
  const quarterIdx = REPORTING_QUARTERS.findIndex(
    (q) => q.toLowerCase() === code,
  );
  if (quarterIdx >= 0) return `${REPORTING_QUARTERS[quarterIdx]} ${year}`;
  const halfIdx = REPORTING_SEMI_ANNUALS.findIndex(
    (h) => h.toLowerCase() === code,
  );
  if (halfIdx >= 0) return `${REPORTING_SEMI_ANNUALS[halfIdx]} ${year}`;
  if (code === "annual") return `Annual ${year}`;
  return periodCode ? `${periodCode} ${year}` : "—";
}

// Target values are only percentage-formatted when the metric's calculation
// method actually produces a ratio/percentage; everything else is a plain number.
function formatTargetValue(
  value: number | undefined | null,
  calculationType: string | undefined,
): string {
  if (value == null) return "—";
  return calculationType === "Percentage - Ratio"
    ? `${value.toFixed(2)}%`
    : value.toLocaleString();
}

function getPeriodStartEnd(
  year: number,
  periodCode: string,
): { start: string; end: string } {
  const pad = (n: number) => String(n).padStart(2, "0");
  const code = periodCode.toLowerCase();

  const monthIdx = REPORTING_MONTHS.findIndex((m) => m.toLowerCase() === code);
  if (monthIdx >= 0) {
    const start = `${year}-${pad(monthIdx + 1)}-01`;
    const lastDay = new Date(year, monthIdx + 1, 0).getDate();
    const end = `${year}-${pad(monthIdx + 1)}-${pad(lastDay)}`;
    return { start, end };
  }

  const quarterRanges: Record<string, [number, number]> = {
    q1: [0, 2],
    q2: [3, 5],
    q3: [6, 8],
    q4: [9, 11],
  };
  if (quarterRanges[code]) {
    const [startMonth, endMonth] = quarterRanges[code];
    const start = `${year}-${pad(startMonth + 1)}-01`;
    const lastDay = new Date(year, endMonth + 1, 0).getDate();
    const end = `${year}-${pad(endMonth + 1)}-${pad(lastDay)}`;
    return { start, end };
  }

  const halfRanges: Record<string, [number, number]> = {
    h1: [0, 5],
    h2: [6, 11],
  };
  if (halfRanges[code]) {
    const [startMonth, endMonth] = halfRanges[code];
    const start = `${year}-${pad(startMonth + 1)}-01`;
    const lastDay = new Date(year, endMonth + 1, 0).getDate();
    const end = `${year}-${pad(endMonth + 1)}-${pad(lastDay)}`;
    return { start, end };
  }

  if (code === "annual") {
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }

  return { start: "", end: "" };
}

function formatDateDisplay(iso: string): string {
  if (!iso) return "";
  const parts = iso.split("-").map(Number);
  const [y, m, d] = parts;
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, "0")}-${REPORTING_MONTHS[m - 1] ?? m}-${y}`;
}

type FormMode = "create" | "edit" | "view";

// Row-level Actions column links vary by target_status, mirroring the
// approved reference UI (Approved -> View/Copy/Supersede, Draft -> Edit/Submit).
// Delete isn't in the mockup's Actions column, but there's otherwise no way
// to remove a target at all from the UI despite the backend fully
// supporting it — added for draft/returned/rejected targets only, same
// statuses the backend's DeleteTarget/UpdateTarget endpoints allow editing.
//
// Each action also declares which permission it requires, mirroring the
// backend's own gating exactly (cmd/server/main.go route registrations):
//   - Edit / Submit (quick) / Copy / Supersede -> targets:set
//     (these all end up calling SetTarget/UpdateTarget)
//   - Delete -> targets:delete (DeleteTarget)
//   - Approve -> targets:approve, Reject -> targets:reject (both go through
//     TransitionTarget, which itself checks the finer-grained permission
//     once it knows which action was requested — see the backend handler)
//   - View -> no extra permission; the page itself already sits behind a
//     targets:view PermissionRoute (see App.tsx), so if a user can reach
//     this page at all they can view targets.
// Actions the current user lacks permission for are filtered out entirely
// (not just disabled) — an unauthorized user should not see them, per the
// workflow-permission requirement, not merely be blocked from clicking them.
type TargetActionKey =
  | "view"
  | "edit"
  | "submit"
  | "delete"
  | "approve"
  | "reject"
  | "copy"
  | "supersede";

type TargetPermissionKey = "set" | "delete" | "approve" | "reject";

const TARGET_ACTION_PERMISSION: Partial<
  Record<TargetActionKey, TargetPermissionKey>
> = {
  edit: "set",
  submit: "set",
  delete: "delete",
  copy: "set",
  supersede: "set",
  approve: "approve",
  reject: "reject",
};

function getActionLinks(
  target: KpiTarget,
  handlers: {
    onView: (t: KpiTarget) => void;
    onEdit: (t: KpiTarget) => void;
    onCopy: (t: KpiTarget) => void;
    onSupersede: (t: KpiTarget) => void;
    onQuickSubmit: (t: KpiTarget) => void;
    onDelete: (t: KpiTarget) => void;
    onApprove: (t: KpiTarget) => void;
    onReject: (t: KpiTarget) => void;
  },
  permissions: Record<TargetPermissionKey, boolean>,
): { label: string; onClick: () => void }[] {
  const allActions: {
    key: TargetActionKey;
    label: string;
    onClick: () => void;
  }[] = (() => {
    switch (target.target_status) {
      case "draft":
      case "returned":
      case "rejected":
        return [
          {
            key: "edit",
            label: "Edit",
            onClick: () => handlers.onEdit(target),
          },
          {
            key: "submit",
            label: "Submit",
            onClick: () => handlers.onQuickSubmit(target),
          },
          {
            key: "delete",
            label: "Delete",
            onClick: () => handlers.onDelete(target),
          },
        ];
      case "submitted":
        return [
          {
            key: "view",
            label: "View",
            onClick: () => handlers.onView(target),
          },
          {
            key: "approve",
            label: "Approve",
            onClick: () => handlers.onApprove(target),
          },
          {
            key: "reject",
            label: "Reject",
            onClick: () => handlers.onReject(target),
          },
        ];
      case "approved":
        return [
          {
            key: "view",
            label: "View",
            onClick: () => handlers.onView(target),
          },
          {
            key: "copy",
            label: "Copy",
            onClick: () => handlers.onCopy(target),
          },
          {
            key: "supersede",
            label: "Supersede",
            onClick: () => handlers.onSupersede(target),
          },
        ];
      case "superseded":
        return [
          {
            key: "view",
            label: "View",
            onClick: () => handlers.onView(target),
          },
          {
            key: "copy",
            label: "Copy",
            onClick: () => handlers.onCopy(target),
          },
        ];
      default:
        // locked — awaiting workflow, read-only for now.
        return [
          {
            key: "view",
            label: "View",
            onClick: () => handlers.onView(target),
          },
        ];
    }
  })();

  return allActions
    .filter((action) => {
      const required = TARGET_ACTION_PERMISSION[action.key];
      if (!required) return true; // "view" — no extra permission required
      return permissions[required];
    })
    .map(({ label, onClick }) => ({ label, onClick }));
}

export const KpiTargetsPage: React.FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  // Mirrors the backend's own gating exactly: targets:set for create/update
  // (SetTarget/UpdateTarget), targets:delete for DeleteTarget, and
  // targets:approve / targets:reject for the two sides of the TransitionTarget
  // workflow action. See getActionLinks below for how these apply per-row on
  // top of the existing target_status gating.
  const canSetTargets = hasPermission(PERMISSIONS.TARGETS_SET);
  const canDeleteTargets = hasPermission(PERMISSIONS.TARGETS_DELETE);
  const canApproveTargets = hasPermission(PERMISSIONS.TARGETS_APPROVE);
  const canRejectTargets = hasPermission(PERMISSIONS.TARGETS_REJECT);
  // On top of the role permissions, the user's collaborator role on each
  // target's KPI must allow the action (the backend enforces the same).
  const kpiAccess = useKpiAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState<number>(currentYear);
  const [kpiCodeFilter, setKpiCodeFilter] = useState(
    () => searchParams.get("kpi_code") ?? "",
  );
  const [metricFilter, setMetricFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [pendingKpiCode, setPendingKpiCode] = useState(kpiCodeFilter);
  const [pendingMetricFilter, setPendingMetricFilter] = useState("");
  const [pendingPeriodFilter, setPendingPeriodFilter] = useState("");
  const [pendingStatusFilter, setPendingStatusFilter] = useState("");

  useEffect(() => {
    const fromUrl = searchParams.get("kpi_code");
    if (fromUrl) {
      setKpiCodeFilter(fromUrl);
      setPendingKpiCode(fromUrl);
    }
  }, [searchParams]);

  useEffect(() => {
    setPendingKpiCode(kpiCodeFilter);
  }, [kpiCodeFilter]);

  // Drop a stale metric selection from a previous search — the Metric
  // dropdown's options are about to change with the new KPI code.
  useEffect(() => {
    setPendingMetricFilter("");
  }, [pendingKpiCode]);

  const handleApplyFilters = () => {
    setKpiCodeFilter(pendingKpiCode);
    setMetricFilter(pendingMetricFilter);
    setPeriodFilter(pendingPeriodFilter);
    setStatusFilter(pendingStatusFilter);
  };

  const handleClearFilters = () => {
    setPendingKpiCode("");
    setPendingMetricFilter("");
    setPendingPeriodFilter("");
    setPendingStatusFilter("");
    setKpiCodeFilter("");
    setMetricFilter("");
    setPeriodFilter("");
    setStatusFilter("");
    if (searchParams.get("kpi_code")) {
      searchParams.delete("kpi_code");
      setSearchParams(searchParams);
    }
  };

  const { data: allCards } = useKpiCardDefinitions();
  const cardOptions = useMemo(
    () =>
      (allCards ?? []).map((c) => ({
        code: c.code,
        label: `${c.code} — ${c.name_en}`,
        type: c.type,
        reporting_frequency: c.reporting_frequency,
      })),
    [allCards],
  );

  // Keyed off pendingKpiCode (what's typed right now), not the applied
  // kpiCodeFilter (only updated by the Apply button) — the Metric/Period
  // dropdowns are search assistance and should react as you type; only the
  // actual results table (useKpiTargets below) waits for Apply.
  const selectedCard = cardOptions.find((c) => c.code === pendingKpiCode);
  // Fetch metrics directly off the typed KPI code, not gated behind finding a
  // match in cardOptions first — the API only ever needed the code string,
  // and requiring a cardOptions match caused the Metric dropdown to stay
  // empty for any KPI not present in that separately-loaded list, even
  // though /kpi/metrics-by-code/:code itself returns data just fine.
  const { data: kpiMetrics } = useKpiMetricsByCode(pendingKpiCode || undefined);

  const {
    data: targets,
    isLoading,
    error,
  } = useKpiTargets({
    year,
    kpi_code: kpiCodeFilter || undefined,
    metric_id: metricFilter || undefined,
    period_code: periodFilter || undefined,
    target_status: statusFilter || undefined,
  });

  const setTarget = useSetKpiTarget();
  const updateTarget = useUpdateKpiTarget();
  const isSavingTarget = setTarget.isPending || updateTarget.isPending;
  const deleteTarget = useDeleteKpiTarget();
  const [deleteConfirmTarget, setDeleteConfirmTarget] =
    useState<KpiTarget | null>(null);
  const handleConfirmDeleteTarget = async () => {
    if (!deleteConfirmTarget) return;
    await deleteTarget.mutateAsync(deleteConfirmTarget.id);
    setDeleteConfirmTarget(null);
  };

  const transitionTarget = useTransitionKpiTarget();
  const handleApproveTarget = async (target: KpiTarget) => {
    await transitionTarget.mutateAsync({ id: target.id, action: "approve" });
  };
  const handleRejectTarget = async (target: KpiTarget) => {
    await transitionTarget.mutateAsync({ id: target.id, action: "reject" });
  };

  // ─── Create / Edit Target — inline section (approved reference UI keeps
  // this below the table rather than in a modal; see report for rationale) ──
  const formSectionRef = useRef<HTMLDivElement>(null);
  const [formMode, setFormMode] = useState<FormMode>("create");
  const [editingTarget, setEditingTarget] = useState<KpiTarget | null>(null);
  // The approved target a new revision (Supersede) replaces once approved.
  const [supersedingTarget, setSupersedingTarget] = useState<KpiTarget | null>(
    null,
  );
  const [formKpiCode, setFormKpiCode] = useState("");
  const [formKpiType, setFormKpiType] = useState<string>("strategic");
  const [formMetricId, setFormMetricId] = useState("");
  const [formYear, setFormYear] = useState(currentYear);
  const [formPeriodCode, setFormPeriodCode] = useState("");
  const [formTargetValue, setFormTargetValue] = useState("");
  const [formTargetType, setFormTargetType] =
    useState<KpiTargetType>("Period Target");
  // Milestone / Ad Hoc targets pick their own Period Start/End ("YYYY-MM-DD")
  // instead of a whole period; the period code is built from them on save.
  const [formCustomStart, setFormCustomStart] = useState("");
  const [formCustomEnd, setFormCustomEnd] = useState("");
  const [formTargetBasis, setFormTargetBasis] =
    useState<KpiTargetBasis>("Strategic Plan");
  const [formTargetRationale, setFormTargetRationale] = useState("");
  const [formThresholdMode, setFormThresholdMode] = useState<KpiThresholdMode>(
    "Use Global KPI Rules",
  );
  const [formExcellentThreshold, setFormExcellentThreshold] = useState("");
  const [formAchievedThreshold, setFormAchievedThreshold] = useState("");
  const [formWarningThreshold, setFormWarningThreshold] = useState("");
  const [formRangeMin, setFormRangeMin] = useState("");
  const [formRangeMax, setFormRangeMax] = useState("");
  const [formStatus, setFormStatus] = useState<KpiTargetStatus>("draft");

  const formReadOnly = formMode === "view";
  // A revision keeps the KPI, Metric and Period of the target it supersedes;
  // only its values can change.
  const isRevision =
    !!supersedingTarget || !!editingTarget?.supersedes_entry_id;
  const formScopeLocked = formReadOnly || isRevision;

  const { data: formMetrics } = useKpiMetricsByCode(formKpiCode || undefined);

  const yearOptions = useMemo(
    () => getYearOptions(TARGET_YEAR_MIN, TARGET_YEAR_MAX),
    [],
  );
  // Fall back to the fetched metrics' own reporting_frequency when the KPI
  // isn't present in cardOptions — same class of bug as the Metric dropdown
  // above: don't let a secondary, separately-loaded list gate data we
  // already fetched directly off the typed KPI code.
  const freq =
    selectedCard?.reporting_frequency || kpiMetrics?.[0]?.reporting_frequency;
  const periodOptions = useMemo(
    () => getPeriodOptionsByFrequency(freq),
    [freq],
  );
  const formCard = cardOptions.find((c) => c.code === formKpiCode);
  const selectedMetric = (formMetrics ?? kpiMetrics ?? []).find(
    (m: any) => m.id === formMetricId,
  );
  // REL-05: target periods follow the selected metric's own frequency (an
  // empty one means "Inherit from KPI") and stay within its start/due dates.
  // The backend enforces the same rule; this keeps invalid periods out of the
  // list. The saved period stays listed so an existing target still shows it.
  const formFreq =
    selectedMetric?.reporting_frequency ||
    formCard?.reporting_frequency ||
    formMetrics?.[0]?.reporting_frequency;
  const metricStart: string = selectedMetric?.start_date?.slice(0, 10) ?? "";
  const metricDue: string = selectedMetric?.due_date?.slice(0, 10) ?? "";
  // An Annual Target always covers the whole year, whatever the metric's
  // reporting frequency (the backend enforces the same rule).
  const formPeriodOptions = useMemo(
    () =>
      (formTargetType === ANNUAL_TARGET_TYPE
        ? [{ value: "annual", label: "Annual" }]
        : getPeriodOptionsByFrequency(formFreq)
      ).filter((p) => {
        if (p.value === formPeriodCode) return true;
        const { start, end } = getPeriodStartEnd(formYear, p.value);
        return (
          (!metricStart || end >= metricStart) &&
          (!metricDue || start <= metricDue)
        );
      }),
    [
      formFreq,
      formTargetType,
      formYear,
      formPeriodCode,
      metricStart,
      metricDue,
    ],
  );
  const isMilestone = formTargetType === MILESTONE_TARGET_TYPE;
  // An Ad Hoc metric has no reporting periods, so its targets are always
  // Milestone / Ad Hoc date ranges.
  const metricIsAdHoc = isAdHocFrequency(formFreq);
  const targetTypeOptions = metricIsAdHoc
    ? TARGET_TYPE_OPTIONS.filter((o) => o.value === MILESTONE_TARGET_TYPE)
    : TARGET_TYPE_OPTIONS;
  const calcType: string = selectedMetric?.calculation_type ?? "";
  const direction: string = selectedMetric?.direction ?? "";
  const isFormulaMetric = calcType === "Formula";

  const periodDates = getPeriodStartEnd(formYear, formPeriodCode);

  // Ref reads only ever happen inside this effect (never during render or in
  // a plain function called from render) — scrollToForm just requests a
  // scroll by bumping a token, satisfying the react-hooks/refs rule.
  const [scrollToken, setScrollToken] = useState(0);
  useEffect(() => {
    if (scrollToken === 0) return;
    formSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [scrollToken]);

  const scrollToForm = () => {
    setScrollToken((t) => t + 1);
  };

  const resetForm = () => {
    setFormMode("create");
    setFormKpiCode(kpiCodeFilter || "");
    setFormKpiType(
      selectedCard?.type ?? kpiMetrics?.[0]?.kpi_type ?? "strategic",
    );
    setFormMetricId("");
    setFormYear(year);
    setFormPeriodCode("");
    setFormTargetValue("");
    setFormTargetType("Period Target");
    setFormCustomStart("");
    setFormCustomEnd("");
    setFormTargetBasis("Strategic Plan");
    setFormTargetRationale("");
    setFormThresholdMode("Use Global KPI Rules");
    setFormExcellentThreshold("");
    setFormAchievedThreshold("");
    setFormWarningThreshold("");
    setFormRangeMin("");
    setFormRangeMax("");
    setFormStatus("draft");
    setEditingTarget(null);
    setSupersedingTarget(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    scrollToForm();
  };

  const populateFormFromTarget = (target: KpiTarget) => {
    setFormKpiCode(target.kpi_code);
    setFormKpiType(target.kpi_type);
    setFormMetricId(target.metric_id);
    setFormYear(target.target_year);
    setFormPeriodCode(target.period_code);
    setFormTargetValue(
      target.target_value != null ? String(target.target_value) : "",
    );
    setFormTargetType(target.target_type);
    const range = parseCustomPeriod(target.period_code);
    setFormCustomStart(range?.start ?? "");
    setFormCustomEnd(range?.end ?? "");
    setFormTargetBasis(target.target_basis);
    setFormTargetRationale(target.target_rationale);
    setFormThresholdMode(target.threshold_mode);
    setFormExcellentThreshold(
      target.excellent_threshold != null
        ? String(target.excellent_threshold)
        : "",
    );
    setFormAchievedThreshold(
      target.achieved_threshold != null
        ? String(target.achieved_threshold)
        : "",
    );
    setFormWarningThreshold(
      target.warning_threshold != null ? String(target.warning_threshold) : "",
    );
    setFormRangeMin(
      target.target_range_min != null ? String(target.target_range_min) : "",
    );
    setFormRangeMax(
      target.target_range_max != null ? String(target.target_range_max) : "",
    );
    setFormStatus(target.target_status);
  };

  const handleEditTarget = (target: KpiTarget) => {
    setEditingTarget(target);
    setFormMode("edit");
    populateFormFromTarget(target);
    scrollToForm();
  };

  const handleViewTarget = (target: KpiTarget) => {
    setEditingTarget(target);
    setFormMode("view");
    populateFormFromTarget(target);
    scrollToForm();
  };

  // Copy opens a prefilled, unrelated new draft target.
  const handleCopyTarget = (target: KpiTarget) => {
    resetForm();
    populateFormFromTarget(target);
    setEditingTarget(null);
    setFormMode("create");
    scrollToForm();
  };

  // Supersede opens a prefilled new version of an approved target. It goes
  // through approval like any target; the original stays approved (and
  // unchanged) until the new version is approved, then becomes Superseded.
  const handleSupersedeTarget = (target: KpiTarget) => {
    handleCopyTarget(target);
    setSupersedingTarget(target);
  };

  const handleCancelForm = () => {
    resetForm();
  };

  const handleSaveDraft = async () => {
    setFormStatus("draft");
    await handleSubmit("draft");
  };

  const handleSubmitTarget = async () => {
    setFormStatus("submitted");
    await handleSubmit("submitted");
  };

  const handleSubmit = async (status?: KpiTargetStatus) => {
    if (!formKpiCode || !formMetricId) {
      toast.error("KPI and Metric are required");
      return;
    }
    if (isMilestone) {
      if (!formCustomStart || !formCustomEnd) {
        toast.error("Period Start and Period End are required");
        return;
      }
      if (formCustomEnd < formCustomStart) {
        toast.error("Period End cannot be before Period Start");
        return;
      }
    } else if (!formPeriodCode) {
      toast.error("Period is required");
      return;
    }
    if (!formTargetValue && direction !== "Informational") {
      toast.error("Target value is required");
      return;
    }
    if (!formTargetRationale.trim()) {
      toast.error("Target rationale is required");
      return;
    }

    // Thresholds the selected mode doesn't use are sent as null (cleared);
    // an omitted field would keep its stored value on edit.
    const usesThresholds =
      formThresholdMode === "Percentage of Target" ||
      formThresholdMode === "Absolute Values";
    const usesRange = formThresholdMode === "Target Range";
    const num = (v: string, used: boolean) => (used && v ? Number(v) : null);
    const payload: any = {
      kpi_code: formKpiCode,
      kpi_type: formKpiType as any,
      metric_id: formMetricId,
      target_year: isMilestone ? Number(formCustomStart.slice(0, 4)) : formYear,
      period_code: isMilestone
        ? customPeriodCode(formCustomStart, formCustomEnd)
        : formPeriodCode,
      target_value:
        direction !== "Informational" ? Number(formTargetValue) : undefined,
      target_type: formTargetType,
      target_basis: formTargetBasis,
      target_rationale: formTargetRationale.trim(),
      threshold_mode: formThresholdMode,
      excellent_threshold: num(formExcellentThreshold, usesThresholds),
      achieved_threshold: num(formAchievedThreshold, usesThresholds),
      warning_threshold: num(formWarningThreshold, usesThresholds),
      target_range_min: num(formRangeMin, usesRange),
      target_range_max: num(formRangeMax, usesRange),
      period_start: isMilestone ? formCustomStart : periodDates.start,
      period_end: isMilestone ? formCustomEnd : periodDates.end,
    };

    if (status) {
      payload.target_status = status;
    }
    if (supersedingTarget && !editingTarget) {
      payload.supersedes_target_id = supersedingTarget.id;
    }

    // Editing an existing target must PUT to it, not POST a new one —
    // previously this just tacked payload.id onto a create call, which the
    // backend had no update endpoint to act on and silently created a
    // duplicate row instead of changing the one being edited.
    if (editingTarget) {
      await updateTarget.mutateAsync({ id: editingTarget.id, data: payload });
    } else {
      await setTarget.mutateAsync(payload);
    }
    resetForm();
  };

  // Row-level "Submit" quick action — submits the target as-is without
  // opening the editor first. Updates the existing row's status in place
  // (same fix as handleSubmit above — this used to call the create endpoint
  // with the target's own id tacked on, creating a duplicate row). The whole
  // record is resent — organization, segment and effective dates included —
  // so nothing the list row carries is lost (the server also keeps any field
  // a request omits).
  const handleQuickSubmit = async (target: KpiTarget) => {
    const {
      id,
      metric: _metric,
      approved_by: _approvedBy,
      approved_by_id: _approvedById,
      approved_at: _approvedAt,
      supersedes_entry_id: _supersedes,
      version: _version,
      created_at: _createdAt,
      updated_at: _updatedAt,
      ...record
    } = target;
    await updateTarget.mutateAsync({
      id,
      data: { ...record, target_status: "submitted" } as any,
    });
  };

  const items: KpiTarget[] = targets ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10">
            <Crosshair className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {t("kpi.targets.title")}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("kpi.targets.subtitle")}
            </p>
          </div>
        </div>

        {canSetTargets && kpiAccess.canOnAny("manage_targets") && (
          <div className="flex items-center gap-2">
            {KPI_BULK_IMPORT_ENABLED && (
              <Link
                to="/goals/kpi/targets/import"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {t("kpi.targetsImport.button")}
              </Link>
            )}
            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={handleOpenCreate}
            >
              {t("kpi.targets.setTarget")}
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4">
        <div className="flex items-end gap-4 flex-wrap">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Year
            </label>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {yearOptions.map((y) => (
                <option key={y.value} value={y.value}>
                  {y.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              KPI Search
            </label>
            <div className="relative">
              <input
                type="text"
                value={pendingKpiCode}
                onChange={(e) => setPendingKpiCode(e.target.value)}
                placeholder={t("kpi.targets.searchPlaceholder")}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-56 pe-8"
              />
              {pendingKpiCode && (
                <button
                  onClick={() => setPendingKpiCode("")}
                  className="absolute end-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  title={t("common.clear")}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Metric
            </label>
            <select
              value={pendingMetricFilter}
              onChange={(e) => setPendingMetricFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Metrics</option>
              {(kpiMetrics ?? []).map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Period
            </label>
            <select
              value={pendingPeriodFilter}
              onChange={(e) => setPendingPeriodFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All periods</option>
              {periodOptions.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Status
            </label>
            <select
              value={pendingStatusFilter}
              onChange={(e) => setPendingStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All</option>
              {TARGET_STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={handleApplyFilters}>Apply</Button>
          {(kpiCodeFilter || metricFilter || periodFilter || statusFilter) && (
            <button
              onClick={handleClearFilters}
              className="px-3 py-2 text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertCircle className="w-5 h-5" />
              <p className="text-sm font-medium">
                {t("kpi.targets.failedToLoad")}
              </p>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Crosshair className="w-10 h-10 text-slate-400 dark:text-slate-500 mb-3" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t("kpi.targets.empty")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800">
                  <th className="px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Target ID
                  </th>
                  <th className="px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Metric
                  </th>
                  <th className="px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Period
                  </th>
                  <th className="px-4 py-3 ltr:text-right rtl:text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Target
                  </th>
                  <th className="px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Direction
                  </th>
                  <th className="px-4 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Threshold Mode
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((target: KpiTarget) => {
                  const actions = getActionLinks(
                    target,
                    {
                      onView: handleViewTarget,
                      onEdit: handleEditTarget,
                      onCopy: handleCopyTarget,
                      onSupersede: handleSupersedeTarget,
                      onQuickSubmit: handleQuickSubmit,
                      onDelete: setDeleteConfirmTarget,
                      onApprove: handleApproveTarget,
                      onReject: handleRejectTarget,
                    },
                    {
                      set:
                        canSetTargets &&
                        kpiAccess.canByCode(
                          target.kpi_type,
                          target.kpi_code,
                          "manage_targets",
                        ),
                      delete:
                        canDeleteTargets &&
                        kpiAccess.canByCode(
                          target.kpi_type,
                          target.kpi_code,
                          "manage_targets",
                        ),
                      approve:
                        canApproveTargets &&
                        kpiAccess.canByCode(
                          target.kpi_type,
                          target.kpi_code,
                          "approve",
                        ),
                      reject:
                        canRejectTargets &&
                        kpiAccess.canByCode(
                          target.kpi_type,
                          target.kpi_code,
                          "approve",
                        ),
                    },
                  );
                  return (
                    <tr
                      key={target.id}
                      className="border-b border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-4 py-4 text-sm font-mono text-slate-900 dark:text-white">
                        {formatTargetId(target.id)}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">
                        {target.metric?.name ?? "—"}
                      </td>
                      <td className="px-4 py-4 text-sm font-mono text-slate-700 dark:text-slate-300">
                        {formatPeriodLabel(
                          target.target_year,
                          target.period_code,
                        )}
                        {(target.version ?? 1) > 1 && (
                          <span className="ms-2 inline-flex px-1.5 py-0.5 rounded text-xs font-sans font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                            v{target.version}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm tabular-nums font-semibold text-slate-900 dark:text-white ltr:text-right rtl:text-left">
                        {formatTargetValue(
                          target.target_value,
                          target.calculation_type_snapshot,
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">
                        {target.direction_snapshot ?? "—"}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700 dark:text-slate-300">
                        {target.threshold_mode ?? "—"}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium capitalize ${statusColorMap[target.target_status] ?? ""}`}
                        >
                          {target.target_status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 text-sm whitespace-nowrap">
                          {actions.map((action, idx) => (
                            <React.Fragment key={action.label}>
                              {idx > 0 && (
                                <span className="text-slate-300 dark:text-slate-600">
                                  ·
                                </span>
                              )}
                              <button
                                onClick={action.onClick}
                                className="text-blue-600 hover:underline dark:text-blue-400"
                              >
                                {action.label}
                              </button>
                            </React.Fragment>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        ref={formSectionRef}
        className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/60">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {supersedingTarget
              ? "Supersede Target"
              : isRevision
                ? "Edit Target Revision"
                : "Create / Edit Target"}
          </h2>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
            Draft only
          </span>
        </div>

        <div className="p-6 space-y-5">
          {supersedingTarget && (
            <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/50 p-4 text-sm text-blue-700 dark:text-blue-300 flex items-start gap-3">
              <History className="w-5 h-5 shrink-0 mt-0.5" />
              <span>
                Creating version {(supersedingTarget.version ?? 1) + 1} of the
                approved target{" "}
                {formatPeriodLabel(
                  supersedingTarget.target_year,
                  supersedingTarget.period_code,
                )}{" "}
                (value {supersedingTarget.target_value}). The current version
                stays approved and unchanged until this one is approved, then it
                is marked Superseded.
              </span>
            </div>
          )}
          {isFormulaMetric && (
            <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 p-4 text-sm text-amber-700 dark:text-amber-400 flex items-start gap-3">
              <HelpCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>
                Formula metrics are configuration-only in Phase 1. Targets
                cannot receive operational Entries until Phase 2.
              </span>
            </div>
          )}

          {/*
            The reference mockup's Metric select has no separate KPI picker —
            it appears to assume a page already scoped to one KPI. This route
            is reachable across every KPI and metric_id lookups require a
            kpi_code first, so a compact KPI selector is kept as the entry
            point into the rest of the form (which otherwise mirrors the
            mockup 1:1).
          */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              KPI <span className="text-red-500">*</span>
            </label>
            <select
              value={formKpiCode}
              disabled={formScopeLocked}
              onChange={(e) => {
                const c = cardOptions.find((o) => o.code === e.target.value);
                setFormKpiCode(e.target.value);
                if (c) setFormKpiType(c.type);
                setFormMetricId("");
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-60"
            >
              <option value="">-- Select KPI --</option>
              {cardOptions.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Metric <span className="text-red-500">*</span>
              </label>
              <select
                value={formMetricId}
                disabled={formScopeLocked}
                onChange={(e) => {
                  const metric = (formMetrics ?? kpiMetrics ?? []).find(
                    (m: any) => m.id === e.target.value,
                  );
                  setFormMetricId(e.target.value);
                  setFormPeriodCode("");
                  if (
                    isAdHocFrequency(
                      metric?.reporting_frequency ||
                        formCard?.reporting_frequency,
                    )
                  ) {
                    setFormTargetType(MILESTONE_TARGET_TYPE);
                  }
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-60"
              >
                <option value="">-- Select Metric --</option>
                {(formMetrics ?? kpiMetrics ?? []).map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Calculation Type
              </label>
              <input
                type="text"
                value={calcType || "—"}
                readOnly
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Direction
              </label>
              <input
                type="text"
                value={direction || "—"}
                readOnly
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
              />
            </div>
          </div>

          {isMilestone ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Year
                </label>
                <input
                  type="text"
                  value={formCustomStart ? formCustomStart.slice(0, 4) : "—"}
                  readOnly
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period
                </label>
                <input
                  type="text"
                  value={
                    formCustomStart && formCustomEnd
                      ? periodCodeLabel(
                          customPeriodCode(formCustomStart, formCustomEnd),
                        )
                      : "Custom date range"
                  }
                  readOnly
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period Start <span className="text-red-500">*</span>
                </label>
                <CalendarDateInput
                  type="date"
                  value={formCustomStart}
                  min={metricStart || undefined}
                  max={formCustomEnd || metricDue || undefined}
                  disabled={formScopeLocked}
                  onChange={(e) => setFormCustomStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period End <span className="text-red-500">*</span>
                </label>
                <CalendarDateInput
                  type="date"
                  value={formCustomEnd}
                  min={formCustomStart || metricStart || undefined}
                  max={metricDue || undefined}
                  disabled={formScopeLocked}
                  onChange={(e) => setFormCustomEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Year <span className="text-red-500">*</span>
                </label>
                <select
                  value={formYear}
                  disabled={formScopeLocked}
                  onChange={(e) => setFormYear(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                >
                  {yearOptions.map((y) => (
                    <option key={y.value} value={y.value}>
                      {y.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period <span className="text-red-500">*</span>
                </label>
                <select
                  value={formPeriodCode}
                  disabled={formScopeLocked}
                  onChange={(e) => {
                    // A custom range is a Milestone / Ad Hoc target.
                    if (e.target.value === CUSTOM_RANGE_OPTION) {
                      setFormTargetType(MILESTONE_TARGET_TYPE);
                      setFormPeriodCode("");
                      return;
                    }
                    setFormPeriodCode(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                >
                  <option value="">Select</option>
                  {formPeriodOptions.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                  <option value={CUSTOM_RANGE_OPTION}>
                    Custom date range…
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period Start
                </label>
                <input
                  type="text"
                  value={formatDateDisplay(periodDates.start) || "—"}
                  readOnly
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Period End
                </label>
                <input
                  type="text"
                  value={formatDateDisplay(periodDates.end) || "—"}
                  readOnly
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Value{" "}
                {direction !== "Informational" && (
                  <span className="text-red-500">*</span>
                )}
              </label>
              <input
                type="number"
                step="any"
                value={formTargetValue}
                disabled={formReadOnly || direction === "Informational"}
                onChange={(e) => setFormTargetValue(e.target.value)}
                placeholder={
                  direction === "Informational" ? "N/A (Informational)" : "0"
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Type <span className="text-red-500">*</span>
              </label>
              <select
                value={formTargetType}
                disabled={formScopeLocked}
                onChange={(e) => {
                  setFormTargetType(e.target.value as KpiTargetType);
                  setFormPeriodCode(
                    e.target.value === ANNUAL_TARGET_TYPE ? "annual" : "",
                  );
                  setFormCustomStart("");
                  setFormCustomEnd("");
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
              >
                {targetTypeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Basis
              </label>
              <select
                value={formTargetBasis}
                disabled={formReadOnly}
                onChange={(e) =>
                  setFormTargetBasis(e.target.value as KpiTargetBasis)
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
              >
                {TARGET_BASIS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Rationale <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formTargetRationale}
              disabled={formReadOnly}
              onChange={(e) => setFormTargetRationale(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none disabled:opacity-60"
              placeholder="Assumptions, basis, and justification for this target..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Threshold Mode
              </label>
              <select
                value={formThresholdMode}
                disabled={formReadOnly}
                onChange={(e) =>
                  setFormThresholdMode(e.target.value as KpiThresholdMode)
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
              >
                {THRESHOLD_MODE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {formThresholdMode !== "No Thresholds" &&
              formThresholdMode !== "Use Global KPI Rules" &&
              formThresholdMode !== "Target Range" && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Excellent Threshold
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={formExcellentThreshold}
                      disabled={formReadOnly}
                      onChange={(e) =>
                        setFormExcellentThreshold(e.target.value)
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Achieved Threshold
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={formAchievedThreshold}
                      disabled={formReadOnly}
                      onChange={(e) => setFormAchievedThreshold(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                    />
                  </div>
                </>
              )}
            {formThresholdMode === "Target Range" && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Range Min
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formRangeMin}
                    disabled={formReadOnly}
                    onChange={(e) => setFormRangeMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Range Max
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formRangeMax}
                    disabled={formReadOnly}
                    onChange={(e) => setFormRangeMax(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {formThresholdMode !== "No Thresholds" &&
              formThresholdMode !== "Use Global KPI Rules" &&
              formThresholdMode !== "Target Range" && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Warning Threshold
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={formWarningThreshold}
                    disabled={formReadOnly}
                    onChange={(e) => setFormWarningThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60"
                  />
                </div>
              )}
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <input
                type="text"
                value={editingTarget ? formStatus : "Draft"}
                readOnly
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed capitalize"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700/60">
          <Button
            variant="outline"
            onClick={handleCancelForm}
            disabled={isSavingTarget}
          >
            {formReadOnly ? "Close" : "Cancel"}
          </Button>
          {!formReadOnly &&
            canSetTargets &&
            (!formKpiCode ||
              kpiAccess.canByCode(
                formKpiType,
                formKpiCode,
                "manage_targets",
              )) && (
              <>
                <Button
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={isSavingTarget || isFormulaMetric}
                >
                  {isSavingTarget
                    ? "Saving..."
                    : isFormulaMetric
                      ? "Phase 2 Only"
                      : "Save Draft"}
                </Button>
                <Button
                  onClick={handleSubmitTarget}
                  disabled={isSavingTarget || isFormulaMetric}
                >
                  {isSavingTarget
                    ? "Saving..."
                    : isFormulaMetric
                      ? "Phase 2 Only"
                      : "Submit Target"}
                </Button>
              </>
            )}
        </div>
      </div>

      <Modal
        isOpen={!!deleteConfirmTarget}
        onClose={() => setDeleteConfirmTarget(null)}
        size="sm"
      >
        <div className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Delete Target
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Are you sure you want to delete the target for{" "}
            <strong>
              {deleteConfirmTarget &&
                formatPeriodLabel(
                  deleteConfirmTarget.target_year,
                  deleteConfirmTarget.period_code,
                )}
            </strong>
            ? This cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDeleteTarget}
              disabled={deleteTarget.isPending}
            >
              {deleteTarget.isPending ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
