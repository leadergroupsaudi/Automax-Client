import { KPI_BULK_IMPORT_ENABLED } from "@/api/client";
import React, { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowLeft,
  AlertTriangle,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Target,
  Building2,
  Layers,
  Calendar,
  ChevronDown,
  GitBranch,
  ClipboardCheck,
  BarChart3,
  Paperclip,
  Users,
  MessageSquare,
  History,
  Plus,
  Trash2,
  Send,
  User,
  Pencil,
  Download,
  List,
  ExternalLink,
  HelpCircle,
  ListTree,
  ListChecks,
  Activity,
  Scale,
  Database,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";
import {
  useStrategicKPIDetail,
  useOperationalKPIDetail,
  useAwardKPIDetail,
  useKpiStatusTransition,
  useKpiDictionaryAvailableTransitions,
  useKpiMetrics,
  useCreateKpiMetric,
  useDeleteKpiMetric,
  useUpdateKpiMetric,
  useKpiEngagementEvidence,
  useCreateKpiEvidence,
  useKpiCollaboratorAssignments,
  useKpiCheckIns,
  useCreateKpiCheckIn,
  useDeleteKpiCheckIn,
  useKpiComments,
  useAddKpiComment,
  useDeleteKpiComment,
  useKpiActivity,
  useUploadKpiAttachment,
  useDownloadKpiEvidence,
  useDeleteKpiEvidence,
  useOperationalObjectives,
  useKpiMetricDisplayRollup,
  useKpiCompositeScoreLatest,
  useKpiAccess,
} from "../../../hooks/useKpi";
import { usePermissions } from "../../../hooks/usePermissions";
import { useAuthStore } from "../../../stores/authStore";
import { BAND_BAR_CLASS, type BandColor } from "../../../utils/kpiBand";
import { Button } from "../../../components/ui/Button";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalFooter,
} from "../../../components/ui/Modal";
import { Input, Select, Textarea } from "../../../components/ui/Input";
import { AddEntryModal } from "../../../components/kpi/AddEntryModal";
import { ViewEntriesModal } from "../../../components/kpi/ViewEntriesModal";
import { CollaboratorsTab } from "../../../components/kpi/CollaboratorsTab";
import { KpiEvidenceUploadModal } from "../../../components/kpi/KpiEvidenceUploadModal";
import { BaselineRevisionPanel } from "../../../components/kpi/BaselineRevisionPanel";
import { KpiNoAccess } from "../../../components/kpi/KpiNoAccess";
import { isKpiAccessDenied } from "../../../utils/kpiAccess";
import { BaselinePeriodPicker } from "../../../components/kpi/BaselinePeriodPicker";
import type {
  KpiCheckInStatus,
  KpiEvidenceType,
  KpiCalculationType,
  KpiDirection,
  KpiAggregationMethod,
  KpiMetric,
  KpiMetricRequest,
  OperationalObjective,
  WorkflowTransitionBrief,
} from "../../../types/kpi";
import { formatBaselinePeriod } from "../../../types/kpi";
import type { KpiAction } from "../../../types/kpi";
import { useCalendarDate } from "../../../hooks/useCalendarDate";
import { useConfirm } from "@/components/common/ConfirmProvider";

const statusColorMap: Record<string, string> = {
  draft: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  reviewed: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  approved: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
  active:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  closed:
    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  inactive: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300",
};

const typeColorMap: Record<string, string> = {
  strategic: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  operational:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  award:
    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

const checkInStatusColorMap: Record<string, string> = {
  on_track:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  at_risk:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  behind:
    "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  blocked: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const activityActionColors: Record<string, string> = {
  create:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  update: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  delete: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  transition:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  check_in:
    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  view: "bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-400",
  add: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400",
  remove: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
  approve:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  reject: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  submit: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  target_set:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  entry_create:
    "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
};

const moduleLabelMap: Record<string, string> = {
  target: "Target",
  entry: "Entry",
  evidence: "Evidence",
  collaborator: "Collaborator",
  metric: "Metric",
  kpi: "KPI",
  check_in: "Check-in",
  comment: "Comment",
};

type TabType =
  | "overview"
  | "metrics"
  | "evidence"
  | "collaborators"
  | "check-ins"
  | "comments"
  | "activity";

// ── Metric mini card ────────────────────────────────────────────────────
// The period's Actual/Achievement now come from the aggregated
// period-rollup endpoint (sum-numerator/sum-denominator for ratio metrics,
// never a single Entry's own value — see AggregateMetricPeriod on the
// backend) instead of "the latest approved entry". A separate component so
// each metric's rollup query is its own hook call, not one called inside a
// .map() loop.
interface MetricRollupCardProps {
  metric: KpiMetric;
  kpiType: string;
  kpiId: string;
  isSelected: boolean;
  onSelect: () => void;
  onViewEntries: () => void;
  onAddEntry: () => void;
  formatValue: (m: KpiMetric, value: number) => string;
  statusBadgeClass: (s?: string) => string;
  // Metric entries may only be created while the KPI Workflow is Active —
  // enforced server-side too (see kpi_entry_handler.go CreateEntry), this
  // just keeps the button from inviting a request that will be rejected.
  kpiIsActive: boolean;
  // Hidden when the user's collaborator role cannot create entries.
  canAddEntry: boolean;
}

const MetricRollupCard: React.FC<MetricRollupCardProps> = ({
  metric: m,
  kpiType,
  kpiId,
  isSelected,
  onSelect,
  onViewEntries,
  onAddEntry,
  formatValue,
  statusBadgeClass,
  kpiIsActive,
  canAddEntry,
}) => {
  // The server resolves which period to show: the real current period if it
  // has data, otherwise the most recent period that does — so a metric
  // populated for a different period (testing next month, backfilling a
  // past one) doesn't read as "No Data" purely because the calendar hasn't
  // caught up to it.
  const { data: rollup } = useKpiMetricDisplayRollup(kpiType, kpiId, m.id);

  const hasData = !!rollup?.has_data;
  // The period's approved target is shown with or without approved data;
  // achievement needs both (the server only sends it then).
  const hasTarget = rollup?.target != null;
  const pendingTarget =
    !hasTarget && rollup?.pending_target != null ? rollup.pending_target : null;
  const achievement =
    hasTarget && rollup?.achievement_capped != null
      ? rollup.achievement_capped
      : null;
  const achievementRaw =
    hasTarget && rollup?.achievement_raw != null
      ? rollup.achievement_raw
      : null;

  const barWidth =
    achievement === null ? 0 : Math.min(100, Math.max(0, achievement));
  const progressColor =
    achievement === null
      ? "bg-slate-300 dark:bg-slate-600"
      : achievement >= 80
        ? "bg-teal-500"
        : achievement >= 50
          ? "bg-amber-500"
          : "bg-red-500";

  const periodLabel = rollup
    ? `${rollup.period_code.toUpperCase()} ${rollup.year}`
    : "—";

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border bg-white dark:bg-slate-800/80 p-4 cursor-pointer transition-colors ${
        isSelected
          ? "border-blue-400 dark:border-blue-500 ring-1 ring-blue-400 dark:ring-blue-500"
          : "border-slate-200 dark:border-slate-700/60 hover:border-slate-300 dark:hover:border-slate-600"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
          {m.name}
        </p>
        <span
          className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${statusBadgeClass(m.metric_status)}`}
        >
          {m.metric_status || "Active"}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        {m.metric_code || "—"} · {m.metric_status || "Active"}
      </p>

      <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-700">
        <div className="pe-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Baseline
          </p>
          <p className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">
            {formatValue(m, m.baseline_value)}
          </p>
          {m.baseline_period && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatBaselinePeriod(m.baseline_period)}
            </p>
          )}
        </div>
        <div className="px-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Current
          </p>
          <p
            className={`mt-1 text-base font-bold tabular-nums ${
              hasData
                ? "text-slate-900 dark:text-white"
                : "text-slate-400 dark:text-slate-500 text-sm font-medium"
            }`}
          >
            {hasData && rollup?.actual != null
              ? formatValue(m, rollup.actual)
              : "No Data"}
          </p>
        </div>
        <div className="ps-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Target
          </p>
          <p
            className={`mt-1 text-base font-bold tabular-nums ${
              hasTarget
                ? "text-slate-900 dark:text-white"
                : "text-slate-400 dark:text-slate-500 text-sm font-medium"
            }`}
          >
            {hasTarget && rollup?.target != null
              ? formatValue(m, rollup.target)
              : "No target set"}
          </p>
          {pendingTarget !== null && (
            <p
              className="text-[10px] text-amber-600 dark:text-amber-400 truncate"
              title={`A target of ${formatValue(m, pendingTarget)} is ${rollup?.pending_target_status ?? "draft"} — it counts once approved`}
            >
              {rollup?.pending_target_status === "submitted"
                ? "Submitted"
                : rollup?.pending_target_status === "returned"
                  ? "Returned"
                  : "Draft"}{" "}
              target {formatValue(m, pendingTarget)} — awaiting approval
            </p>
          )}
          <p
            className="text-[10px] text-blue-600 dark:text-blue-400 truncate"
            title={
              rollup?.is_fallback_period
                ? `Nothing for the current period yet — showing ${periodLabel}, the most recent period with approved data or an approved target`
                : `${rollup?.entry_count ?? 0} approved entr${rollup?.entry_count === 1 ? "y" : "ies"} for ${periodLabel}`
            }
          >
            {periodLabel} · {rollup?.entry_count ?? 0} entr
            {rollup?.entry_count === 1 ? "y" : "ies"}
            {rollup?.is_fallback_period ? " (latest)" : ""}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
          Achievement
        </p>
        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            {periodLabel}
            {rollup?.is_fallback_period && (
              <span
                className="ms-1 text-blue-500 dark:text-blue-400"
                title="Nothing for the current period yet — showing the most recent period with approved data or an approved target"
              >
                (latest)
              </span>
            )}
          </span>
          <span
            className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums"
            title={
              achievementRaw !== null && achievementRaw !== achievement
                ? `Raw (uncapped): ${achievementRaw.toFixed(2)}%`
                : undefined
            }
          >
            {!hasData
              ? "No Data"
              : !hasTarget
                ? "No target for this period"
                : achievement === null
                  ? "—"
                  : `${achievement.toFixed(2)}%`}
          </span>
        </div>
      </div>

      <div
        className="mt-4 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <Button size="sm" variant="outline" onClick={onViewEntries}>
          Entries
        </Button>
        {canAddEntry && (
          <Button
            size="sm"
            disabled={
              m.metric_status === "Inactive" ||
              m.metric_status === "Archived" ||
              !kpiIsActive
            }
            title={
              !kpiIsActive
                ? "Metric entries can only be added while the KPI is Active"
                : undefined
            }
            onClick={onAddEntry}
          >
            Add Entry
          </Button>
        )}
      </div>
    </div>
  );
};

const DUPLICATE_METRIC_NAME_MSG =
  "Metric name already exists under this KPI. Please use a unique metric name.";

export const KpiDictionaryDetailPage: React.FC = () => {
  const { showDate } = useCalendarDate();
  const { t, i18n } = useTranslation();
  const confirm = useConfirm();
  const { type, id } = useParams<{ type: string; id: string }>();
  const navigate = useNavigate();
  const { canCreateKpi } = usePermissions();
  const permissions = usePermissions();
  const kpiAccess = useKpiAccess();
  // An action needs both the role permission and the user's collaborator
  // role on this KPI (Permission Matrix); the backend enforces the same.
  const canOnKpi = (action: KpiAction) =>
    kpiAccess.can(type ?? "", id ?? "", action);
  const canUpdateKpi = () => permissions.canUpdateKpi() && canOnKpi("edit_kpi");
  const canAssignKpi = () =>
    permissions.canAssignKpi() && canOnKpi("manage_collaborators");
  const canAddEvidence = () =>
    permissions.canUpdateKpi() && canOnKpi("create_entry");
  const canContribute = () =>
    permissions.canUpdateKpi() && canOnKpi("contribute");
  const canAddEntry = () =>
    permissions.canSubmitKpiPerformance() && canOnKpi("create_entry");
  const currentUser = useAuthStore((state) => state.user);

  const [activeTab, setActiveTab] = useState<TabType>("overview");

  const strategicQuery = useStrategicKPIDetail(type === "strategic" ? id! : "");
  const operationalQuery = useOperationalKPIDetail(
    type === "operational" ? id! : "",
  );
  const awardQuery = useAwardKPIDetail(type === "award" ? id! : "");

  const queryMap = {
    strategic: strategicQuery,
    operational: operationalQuery,
    award: awardQuery,
  };
  const currentQuery =
    queryMap[type as keyof typeof queryMap] ?? strategicQuery;
  const { data, isLoading, error } = currentQuery;
  const kpi = data?.data as any;
  const status = kpi?.activation_status ?? "";
  // Metric weights can only be corrected before the KPI is approved — the
  // backend enforces the same rule.
  const configLocked = ["approved", "active", "closed"].includes(status);

  // ── Engagement data ─────────────────────────────────
  const kpiType = type ?? "strategic";
  const kpiId = id ?? "";
  const { data: metrics } = useKpiMetrics(kpiType, kpiId);
  // Each metric contributes its own most-recent period with data, rather
  // than requiring every metric to already share one identical period — see
  // useKpiCompositeScoreLatest.
  const { data: compositeScore } = useKpiCompositeScoreLatest(kpiType, kpiId);
  const { data: operationalObjectivesRes } = useOperationalObjectives();
  const { data: evidenceList } = useKpiEngagementEvidence(kpiType, kpiId);
  const { data: collaborators } = useKpiCollaboratorAssignments(kpiType, kpiId);
  const [checkInPage, setCheckInPage] = useState(1);
  const { data: checkInData } = useKpiCheckIns(kpiType, kpiId, checkInPage);
  const [commentPage, setCommentPage] = useState(1);
  const { data: commentData } = useKpiComments(kpiType, kpiId, commentPage);
  const [activityPage, setActivityPage] = useState(1);
  const { data: activityData } = useKpiActivity(kpiType, kpiId, activityPage);

  // ── Mutations ────────────────────────────────────────
  // KPI Workflow (Draft -> Reviewed -> Approved -> Active -> Closed) —
  // available transitions are fetched from the server (already role-filtered
  // for the current user), not hardcoded here.
  const { data: availableTransitionsResp } =
    useKpiDictionaryAvailableTransitions(kpiType, kpiId);
  const availableTransitions = availableTransitionsResp?.data ?? [];
  const [transitionModal, setTransitionModal] = useState<{
    open: boolean;
    transition: WorkflowTransitionBrief | null;
  }>({ open: false, transition: null });
  const [comment, setComment] = useState("");
  const transition = useKpiStatusTransition();

  const [showAddMetric, setShowAddMetric] = useState(false);
  const emptyMetricForm = {
    name: "",
    metric_code: "",
    metric_description: "",
    metric_status: "Active",
    display_order: 0,
    metric_type: "Numeric",
    unit: "",
    custom_unit_label: "",
    baseline_value: 0,
    baseline_period: "",
    weight: 1,
    formula: "",
    calculation_type: "Direct Value",
    direction: "Higher is Better",
    decimal_precision: 2,
    aggregation_method: "Sum",
    reporting_frequency: "",
    numerator_label: "",
    numerator_variable_code: "",
    denominator_label: "",
    denominator_variable_code: "",
    direct_actual_label: "",
    allow_manual_actual_override: false,
    advanced_formula_enabled: false,
    formula_code: "",
    divide_by_zero_handling: "Block Submission",
    rounding_rule: "Standard Round",
    calculation_trace_required: true,
    metric_owner_id: "",
    data_source: "",
    evidence_required: false,
    start_date: "",
    due_date: "",
  };
  const [metricForm, setMetricForm] = useState(emptyMetricForm);
  const [metricAttachmentFile, setMetricAttachmentFile] = useState<File | null>(
    null,
  );
  const [metricEvidenceTitle, setMetricEvidenceTitle] = useState("");
  const [metricEvidenceType, setMetricEvidenceType] =
    useState<KpiEvidenceType>("Report");
  const [metricEvidenceComment, setMetricEvidenceComment] = useState("");
  const createMetric = useCreateKpiMetric(kpiType, kpiId);
  const uploadAttachment = useUploadKpiAttachment(kpiType, kpiId);
  const createEvidence = useCreateKpiEvidence(kpiType, kpiId);
  const downloadEvidence = useDownloadKpiEvidence();
  const deleteEvidence = useDeleteKpiEvidence(kpiType, kpiId);
  const deleteMetric = useDeleteKpiMetric(kpiType, kpiId);
  const [showEvidenceUpload, setShowEvidenceUpload] = useState(false);
  const [evidenceToDelete, setEvidenceToDelete] = useState<string | null>(null);

  const [checkInStatus, setCheckInStatus] =
    useState<KpiCheckInStatus>("on_track");
  const [checkInContent, setCheckInContent] = useState("");
  const createCheckIn = useCreateKpiCheckIn(kpiType, kpiId);
  const deleteCheckIn = useDeleteKpiCheckIn(kpiType, kpiId);

  const [commentText, setCommentText] = useState("");
  const addComment = useAddKpiComment(kpiType, kpiId);
  const deleteComment = useDeleteKpiComment(kpiType, kpiId);

  const [entryMetric, setEntryMetric] = useState<any>(null);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [showViewEntries, setShowViewEntries] = useState(false);
  const [showAllEntries, setShowAllEntries] = useState(false);

  // ── Metric Configuration (selected metric edit form) ─
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(null);
  const [configForm, setConfigForm] = useState<KpiMetricRequest | null>(null);
  const updateMetric = useUpdateKpiMetric(kpiType, kpiId);

  React.useEffect(() => {
    if (!metrics || metrics.length === 0) return;
    if (!selectedMetricId || !metrics.some((m) => m.id === selectedMetricId)) {
      setSelectedMetricId(metrics[0].id);
    }
  }, [metrics, selectedMetricId]);

  const selectedMetric =
    (metrics ?? []).find((m) => m.id === selectedMetricId) ?? null;

  // Metric names must be unique within this KPI (trimmed, case-insensitive)
  // — mirrors the backend check, which remains the source of truth.
  const isDuplicateMetricName = (name: string, excludeId?: string) => {
    const key = name.trim().toLowerCase();
    return (metrics ?? []).some(
      (m) => m.id !== excludeId && m.name.trim().toLowerCase() === key,
    );
  };

  const metricToRequest = (m: KpiMetric): KpiMetricRequest => ({
    name: m.name,
    metric_code: m.metric_code,
    metric_description: m.metric_description,
    metric_status: m.metric_status,
    display_order: m.display_order,
    metric_type: m.metric_type,
    unit: m.unit,
    custom_unit_label: m.custom_unit_label,
    baseline_value: m.baseline_value,
    baseline_period: m.baseline_period ?? "",
    weight: m.weight,
    formula: m.formula,
    calculation_type: m.calculation_type,
    direction: m.direction,
    decimal_precision: m.decimal_precision,
    aggregation_method: m.aggregation_method,
    reporting_frequency: m.reporting_frequency,
    numerator_label: m.numerator_label,
    numerator_variable_code: m.numerator_variable_code,
    denominator_label: m.denominator_label,
    denominator_variable_code: m.denominator_variable_code,
    direct_actual_label: m.direct_actual_label,
    allow_manual_actual_override: m.allow_manual_actual_override,
    advanced_formula_enabled: m.advanced_formula_enabled,
    formula_code: m.formula_code,
    divide_by_zero_handling: m.divide_by_zero_handling,
    rounding_rule: m.rounding_rule,
    calculation_trace_required: m.calculation_trace_required,
    metric_owner_id: m.metric_owner_id,
    data_source: m.data_source,
    evidence_required: m.evidence_required,
    start_date: m.start_date,
    due_date: m.due_date,
  });

  // Re-hydrate the config form whenever the *selection* changes — not on
  // every metrics refetch — so in-progress edits survive background refetches.
  React.useEffect(() => {
    setConfigForm(selectedMetric ? metricToRequest(selectedMetric) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMetric?.id]);

  // An approved baseline revision changes the Baseline server-side; carry it
  // into the open form so a later Save doesn't send the old (locked) value.
  React.useEffect(() => {
    if (selectedMetric) {
      setConfigForm((p) =>
        p
          ? {
              ...p,
              baseline_value: selectedMetric.baseline_value,
              baseline_period: selectedMetric.baseline_period ?? "",
            }
          : p,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMetric?.baseline_value, selectedMetric?.baseline_period]);

  const handleCancelMetricConfig = () => {
    if (selectedMetric) setConfigForm(metricToRequest(selectedMetric));
  };

  const handleSaveMetricConfig = async () => {
    if (!selectedMetric || !configForm) return;
    if (!configForm.name.trim()) {
      toast.error("Metric name is required");
      return;
    }
    if (isDuplicateMetricName(configForm.name, selectedMetric.id)) {
      toast.error(DUPLICATE_METRIC_NAME_MSG);
      return;
    }
    await updateMetric.mutateAsync({
      metricId: selectedMetric.id,
      data: configForm,
    });
  };

  const metricStatusBadgeClass = (s?: string) => {
    switch (s) {
      case "Draft":
        return "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
      case "Inactive":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
      case "Archived":
        return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      default:
        return "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300";
    }
  };

  const formatMetricValue = (m: KpiMetric, value: number) => {
    const precision = m.decimal_precision ?? 2;
    const unit = m.custom_unit_label || m.unit || "";
    const num = Number.isFinite(value) ? value.toFixed(precision) : "0";
    return unit ? `${num} ${unit}` : num;
  };

  const handleTransition = async () => {
    if (!transitionModal.transition) return;
    await transition.mutateAsync({
      type: kpiType,
      id: kpiId,
      transitionId: transitionModal.transition.id,
      comment: comment || undefined,
    });
    setTransitionModal({ open: false, transition: null });
    setComment("");
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "--";
    return showDate(
      new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      dateStr,
    );
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return "--";
    return showDate(
      new Date(dateStr).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      dateStr,
      true,
    );
  };

  const resetMetricAttachment = () => {
    setMetricAttachmentFile(null);
    setMetricEvidenceTitle("");
    setMetricEvidenceType("Report");
    setMetricEvidenceComment("");
  };

  const handleCreateMetric = async () => {
    if (!metricForm.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (
      metricForm.calculation_type === "Formula" &&
      !metricForm.formula?.trim()
    ) {
      toast.error(
        "Formula is required when Calculation Type is Formula (see Formula Readiness)",
      );
      return;
    }
    if (isDuplicateMetricName(metricForm.name)) {
      toast.error(DUPLICATE_METRIC_NAME_MSG);
      return;
    }
    if (metricAttachmentFile) {
      if (!metricEvidenceTitle.trim() || !metricEvidenceComment.trim()) {
        toast.error(
          "Evidence title and comment are required when attaching a file",
        );
        return;
      }
    }

    const created = await createMetric.mutateAsync({
      ...metricForm,
      calculation_type: metricForm.calculation_type as KpiCalculationType,
      direction: metricForm.direction as KpiDirection,
      aggregation_method: metricForm.aggregation_method as KpiAggregationMethod,
      start_date: metricForm.start_date
        ? `${metricForm.start_date}T00:00:00Z`
        : undefined,
      due_date: metricForm.due_date
        ? `${metricForm.due_date}T00:00:00Z`
        : undefined,
    });

    if (metricAttachmentFile && created.data) {
      const uploaded = await uploadAttachment.mutateAsync({
        file: metricAttachmentFile,
        metricId: created.data.id,
        evidenceType: metricEvidenceType,
      });
      if (uploaded.data) {
        await createEvidence.mutateAsync({
          title: metricEvidenceTitle.trim(),
          evidence_type: metricEvidenceType,
          description: metricEvidenceComment.trim(),
          metric_id: created.data.id,
          documenta_file_id: uploaded.data.documenta_file_id,
          file_name: uploaded.data.file_name,
          file_size: uploaded.data.file_size,
          mime_type: uploaded.data.mime_type,
        });
      }
    }

    setShowAddMetric(false);
    setMetricForm(emptyMetricForm);
    resetMetricAttachment();
  };

  const handleCreateCheckIn = async () => {
    if (!checkInContent.trim()) {
      toast.error("Content is required");
      return;
    }
    await createCheckIn.mutateAsync({
      status: checkInStatus,
      content: checkInContent,
    });
    setCheckInContent("");
    setCheckInStatus("on_track");
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) {
      toast.error("Comment cannot be empty");
      return;
    }
    await addComment.mutateAsync(commentText.trim());
    setCommentText("");
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      </div>
    );
  }

  if (isKpiAccessDenied(error)) {
    return <KpiNoAccess />;
  }

  if (error || !kpi) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
          <AlertTriangle className="w-12 h-12 mb-4 text-red-400" />
          <p className="text-lg font-medium">{t("kpi.dictionary.notFound")}</p>
          <Link
            to="/goals/kpi/dictionary"
            className="mt-4 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {t("kpi.dictionary.backToDictionary")}
          </Link>
        </div>
      </div>
    );
  }

  // ── Parent Objective resolution ─────────────────────
  // Use the KPI's own parent objective when set; otherwise the parent of its
  // child objective (process) — that is the real parent for KPIs linked
  // only to a child objective. Matching an objective by shared goal_id is
  // the last resort (it can pick a different objective under the same goal).
  const allOperationalObjectives = operationalObjectivesRes ?? [];
  const childParentId =
    kpi.process?.operational_objective_id ??
    kpi.process?.operational_objective?.id;
  const parentObjective: OperationalObjective | undefined =
    kpi.operational_objective ??
    allOperationalObjectives.find(
      (o: OperationalObjective) => o.id === kpi.operational_objective_id,
    ) ??
    (childParentId
      ? allOperationalObjectives.find(
          (o: OperationalObjective) => o.id === childParentId,
        )
      : undefined) ??
    (kpi.goal_id
      ? allOperationalObjectives.find(
          (o: OperationalObjective) => o.goal_id === kpi.goal_id,
        )
      : undefined);

  // ── Info tiles (type-specific relations) ────────────
  const infoTiles: {
    icon: React.ReactNode;
    bg: string;
    label: string;
    value: string;
    onClick?: () => void;
  }[] = [];

  if (kpi.goal) {
    infoTiles.push({
      icon: <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
      label: t("kpi.masterData.strategicGoal"),
      value: kpi.goal.title,
    });
  }
  // "Objective" is the child objective (process) picked in the KPI form's
  // "Objective *" field — show that, linking to its own page (which shows
  // its parent). Only KPIs with no child objective fall back to the parent.
  if (kpi.process) {
    const childObjectiveId = kpi.process.id;
    infoTiles.push({
      icon: <GitBranch className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
      bg: "bg-teal-50 dark:bg-teal-900/20",
      label: "Objective",
      value: kpi.process.name_en,
      onClick: () =>
        navigate(`/goals/kpi/master-data/processes/${childObjectiveId}`),
    });
  } else if (parentObjective) {
    infoTiles.push({
      icon: <ListTree className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
      bg: "bg-teal-50 dark:bg-teal-900/20",
      label: "Objective",
      value: parentObjective.name_en,
      onClick: () =>
        navigate(
          `/goals/kpi/master-data/operational-objectives/${parentObjective.id}`,
        ),
    });
  }
  if (kpi.owner_dept) {
    infoTiles.push({
      icon: (
        <Building2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      ),
      bg: "bg-purple-50 dark:bg-purple-900/20",
      label: t("kpi.masterData.department"),
      value: kpi.owner_dept.name,
    });
  }
  // Pillar and Criteria/Sub-Criteria are optional tags on every KPI type
  // (see KpiTaxonomyFields), so show them whenever set, not only for the
  // type they were originally introduced on.
  if (kpi.pillar) {
    infoTiles.push({
      icon: <Layers className="w-5 h-5 text-green-600 dark:text-green-400" />,
      bg: "bg-green-50 dark:bg-green-900/20",
      label: t("kpi.masterData.pillar"),
      value: kpi.pillar.name_en,
    });
  }
  if (kpi.award_sub_criterion?.award_criterion) {
    const criterionId = kpi.award_sub_criterion.award_criterion.id;
    infoTiles.push({
      icon: (
        <ClipboardCheck className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      ),
      bg: "bg-purple-50 dark:bg-purple-900/20",
      label: t("kpi.masterData.awardCriteria"),
      value: kpi.award_sub_criterion.award_criterion.name_en,
      onClick: () =>
        navigate(`/goals/kpi/master-data/award-criteria/${criterionId}`),
    });
  }
  if (kpi.award_sub_criterion) {
    const subCriterionId = kpi.award_sub_criterion.id;
    infoTiles.push({
      icon: (
        <ClipboardCheck className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      ),
      bg: "bg-purple-50 dark:bg-purple-900/20",
      label: t("kpi.masterData.awardSubCriteria"),
      value: kpi.award_sub_criterion.name_en,
      onClick: () =>
        navigate(`/goals/kpi/master-data/award-sub-criteria/${subCriterionId}`),
    });
  }
  if (kpi.award_kpi_measure) {
    const m = kpi.award_kpi_measure;
    infoTiles.push({
      icon: (
        <ClipboardCheck className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      ),
      bg: "bg-purple-50 dark:bg-purple-900/20",
      label: t("kpi.dictionary.fieldAwardKpiMeasure"),
      value: `${m.code ? `${m.code.toUpperCase()} — ` : ""}${
        (i18n.language?.startsWith("ar") ? m.name_ar : m.name_en) || m.name_en
      }`,
    });
  }
  if (kpi.reporting_frequency) {
    infoTiles.push({
      icon: <Calendar className="w-5 h-5 text-slate-600 dark:text-slate-400" />,
      bg: "bg-slate-100 dark:bg-slate-700/40",
      label: t("kpi.dictionary.fieldFrequency"),
      value: kpi.reporting_frequency,
    });
  }

  // ── KPI Composition Summary ────────────────────────────────────────────
  // Replaces the old static "Master Data" field grid with a live rollup of
  // this KPI's metrics: how many exist, how many are active/weighted, how
  // much of the composite score currently has real data behind it, how many
  // are meeting their target, and the most recent period any of them report
  // for — computed from the same `metrics` and `compositeScore` (latest)
  // data the Metrics tab and Composite KPI Score card already fetch.
  const allMetrics = metrics ?? [];
  const activeMetricsList = allMetrics.filter(
    (m) => (m.metric_status || "Active") === "Active",
  );
  const totalMetricsCount = allMetrics.length;
  const activeMetricsCount = activeMetricsList.length;
  const totalWeight = activeMetricsList.reduce(
    (sum, m) => sum + (m.weight ?? 0),
    0,
  );

  const compositeRows = compositeScore?.metrics ?? [];
  const dataAvailableCount = compositeRows.filter((m) => m.has_data).length;
  const metricsMeetingTargetCount = compositeRows.filter(
    (m) => m.achievement_capped != null && m.achievement_capped >= 100,
  ).length;

  // Each metric can report its own latest period (see is_fallback_period),
  // so "Latest Reporting Period" for the KPI as a whole is the most recent
  // one among them — ordered by year then position-in-year, mirroring the
  // backend's own period ordinal ordering (services.PeriodSortKey).
  const periodOrdinals: Record<string, number> = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
    q1: 1,
    q2: 2,
    q3: 3,
    q4: 4,
    h1: 1,
    h2: 2,
    annual: 1,
  };
  const periodSortKey = (year?: number, code?: string) =>
    year && code
      ? year * 100 + (periodOrdinals[code.toLowerCase()] ?? 0)
      : -Infinity;
  const latestPeriodRow = [...compositeRows]
    .filter((m) => m.has_data && m.period_code && m.year)
    .sort(
      (a, b) =>
        periodSortKey(b.year, b.period_code) -
        periodSortKey(a.year, a.period_code),
    )[0];
  const latestReportingPeriod = latestPeriodRow
    ? `${latestPeriodRow.period_code!.toUpperCase()} ${latestPeriodRow.year}`
    : "—";

  // Weight-sum correctness reuses the same 100%-tolerance rule the Composite
  // KPI Score card already warns about (BR-07) — surfaced here too so it's
  // visible without having to scroll down to that card.
  const weightIsBalanced =
    activeMetricsCount === 0 || Math.abs(totalWeight - 100) < 0.5;

  const fractionTone = (
    count: number,
    total: number,
  ): BandColor | "neutral" => {
    if (total === 0) return "neutral";
    if (count === total) return "green";
    if (count === 0) return "red";
    return "amber";
  };

  const toneValueClass: Record<BandColor | "neutral", string> = {
    neutral: "text-slate-900 dark:text-white",
    green: "text-green-600 dark:text-green-400",
    amber: "text-amber-600 dark:text-amber-400",
    red: "text-red-600 dark:text-red-400",
  };

  const compositionTiles: {
    icon: React.ReactNode;
    bg: string;
    label: string;
    value: string;
    tone: BandColor | "neutral";
    fraction?: { count: number; total: number };
  }[] = [
    {
      icon: <ListChecks className="w-5 h-5 text-blue-600 dark:text-blue-400" />,
      bg: "bg-blue-50 dark:bg-blue-900/20",
      label: "Total Metrics",
      value: String(totalMetricsCount),
      tone: "neutral",
    },
    {
      icon: <Activity className="w-5 h-5 text-green-600 dark:text-green-400" />,
      bg: "bg-green-50 dark:bg-green-900/20",
      label: "Active Metrics",
      value: String(activeMetricsCount),
      tone: "neutral",
    },
    {
      icon: <Scale className="w-5 h-5 text-amber-600 dark:text-amber-400" />,
      bg: "bg-amber-50 dark:bg-amber-900/20",
      label: "Total Weight",
      value: `${totalWeight.toFixed(0)}%`,
      tone:
        activeMetricsCount === 0
          ? "neutral"
          : weightIsBalanced
            ? "green"
            : "amber",
    },
    {
      icon: <Database className="w-5 h-5 text-teal-600 dark:text-teal-400" />,
      bg: "bg-teal-50 dark:bg-teal-900/20",
      label: "Data Available",
      value:
        activeMetricsCount > 0
          ? `${dataAvailableCount} of ${activeMetricsCount}`
          : "—",
      tone: fractionTone(dataAvailableCount, activeMetricsCount),
      fraction:
        activeMetricsCount > 0
          ? { count: dataAvailableCount, total: activeMetricsCount }
          : undefined,
    },
    {
      icon: (
        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
      ),
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      label: "Metrics Meeting Target",
      value:
        activeMetricsCount > 0
          ? `${metricsMeetingTargetCount} of ${activeMetricsCount}`
          : "—",
      tone: fractionTone(metricsMeetingTargetCount, activeMetricsCount),
      fraction:
        activeMetricsCount > 0
          ? { count: metricsMeetingTargetCount, total: activeMetricsCount }
          : undefined,
    },
    {
      icon: (
        <Calendar className="w-5 h-5 text-purple-600 dark:text-purple-400" />
      ),
      bg: "bg-purple-50 dark:bg-purple-900/20",
      label: "Latest Reporting Period",
      value: latestReportingPeriod,
      tone: "neutral",
    },
  ];

  const tabs: {
    key: TabType;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      key: "overview",
      label: "Overview",
      icon: <FileText className="w-4 h-4" />,
    },
    {
      key: "metrics",
      label: "Metrics",
      icon: <BarChart3 className="w-4 h-4" />,
      count: (metrics ?? []).length,
    },
    {
      key: "evidence",
      label: "Evidence",
      icon: <Paperclip className="w-4 h-4" />,
      count: (evidenceList ?? []).length,
    },
    {
      key: "collaborators",
      label: "Collaborators",
      icon: <Users className="w-4 h-4" />,
      count: (collaborators ?? []).length,
    },
    {
      key: "check-ins",
      label: "Check-ins",
      icon: <ClipboardCheck className="w-4 h-4" />,
      count: checkInData?.total ?? 0,
    },
    {
      key: "comments",
      label: "Comments",
      icon: <MessageSquare className="w-4 h-4" />,
      count: commentData?.total ?? 0,
    },
    {
      key: "activity",
      label: "Activity",
      icon: <History className="w-4 h-4" />,
      count: activityData?.total ?? 0,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── Back Link ─────────────────────────────── */}
      <Link
        to="/goals/kpi/dictionary"
        className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 rtl:-rotate-180" />
        {t("kpi.dictionary.backToDictionary")}
      </Link>

      {/* ── Header ────────────────────────────────── */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-blue-500/10 shrink-0">
              <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {kpi.name_en}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${typeColorMap[type ?? ""] ?? ""}`}
                >
                  {t(`kpi.dictionary.${type}`)}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusColorMap[status] || ""}`}
                >
                  {status === "active" ? (
                    <CheckCircle className="w-3.5 h-3.5" />
                  ) : status === "inactive" ? (
                    <XCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {status}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400 dark:text-slate-500 mb-1">
                {kpi.code}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t("kpi.dictionary.detailSubtitle")}
              </p>
            </div>
          </div>

          {/* Status transitions + quick links */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              to={`/goals/kpi/targets?kpi_code=${encodeURIComponent(kpi.code)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Target className="w-4 h-4" />
              Targets
            </Link>
            <button
              onClick={() => setShowAllEntries(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <List className="w-4 h-4" />
              Entries
            </button>
            <Link
              to={`/goals/kpi/dictionary/${type}/${id}/card`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <FileText className="w-4 h-4" />
              Card
            </Link>
            <Link
              to={`/goals/kpi/dictionary/${type}/${id}/dashboard`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <BarChart3 className="w-4 h-4" />
              Dashboard
            </Link>
            {canUpdateKpi() && (
              <Link
                to={
                  type === "strategic"
                    ? `/goals/kpi/dictionary/${id}/edit`
                    : `/goals/kpi/dictionary/${type}/${id}/edit`
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Edit
              </Link>
            )}
            {availableTransitions.map((tr) => (
              <button
                key={tr.id}
                onClick={() =>
                  setTransitionModal({ open: true, transition: tr })
                }
                disabled={transition.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Send className="w-4 h-4" />
                {tr.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Tabs ──────────────────────────────────── */}
      <div className="border-b border-slate-200 dark:border-slate-700/60">
        <nav
          className="flex gap-1 -mb-px overflow-x-auto"
          aria-label="KPI tabs"
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.key
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400"
                  : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`tabular-nums text-xs rounded-full px-1.5 min-w-[1.25rem] text-center ${
                    activeTab === tab.key
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* ── Overview Tab ──────────────────────────── */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Info Card */}
          {infoTiles.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {infoTiles.map((tile, i) => (
                  // min-w-0 on the grid item and its text column (plus
                  // w-full on the link button, which otherwise sizes to its
                  // text) keeps a long value inside its own column — it is
                  // truncated with an ellipsis and shown in full on hover,
                  // instead of spilling over the neighbouring tile.
                  <div key={i} className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex items-center justify-center w-10 h-10 rounded-lg shrink-0 ${tile.bg}`}
                    >
                      {tile.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tile.label}
                      </p>
                      {tile.onClick ? (
                        <button
                          type="button"
                          onClick={tile.onClick}
                          title={tile.value || undefined}
                          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline truncate block w-full max-w-full text-start"
                        >
                          {tile.value || "-"}
                        </button>
                      ) : (
                        <p
                          title={tile.value || undefined}
                          className="text-sm font-medium text-slate-900 dark:text-white truncate"
                        >
                          {tile.value || "-"}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Composite KPI Score */}
          {(metrics ?? []).length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Composite KPI Score
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Latest available data per metric — see each row's period
                  </p>
                </div>
                {compositeScore?.has_data && (
                  <div className="text-right">
                    <p className="text-2xl font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                      {compositeScore.capped_score?.toFixed(2)}%
                    </p>
                    {compositeScore.raw_score !==
                      compositeScore.capped_score && (
                      <p
                        className="text-xs text-slate-400 dark:text-slate-500"
                        title="Uncapped score, retained for audit"
                      >
                        Raw: {compositeScore.raw_score?.toFixed(2)}%
                      </p>
                    )}
                  </div>
                )}
              </div>

              {compositeScore?.has_data &&
                (() => {
                  const weightSum = compositeScore.metrics.reduce(
                    (s, m) => s + m.weight,
                    0,
                  );
                  if (Math.abs(weightSum - 100) < 0.01) return null;
                  return (
                    <div className="mb-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 p-3 text-xs text-amber-700 dark:text-amber-400">
                      Metric weights sum to {weightSum.toFixed(2)}%, not 100% —
                      the score below won't reflect true performance until each
                      metric's Weight (Metric Configuration) is corrected to add
                      up to 100% across this KPI.
                    </div>
                  );
                })()}

              {!compositeScore?.has_data ? (
                <p className="text-sm text-slate-400 dark:text-slate-500">
                  No Data — none of this KPI's metrics have any approved entries
                  or approved target yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-slate-700/60">
                        <th className="py-2 pe-3">Metric</th>
                        <th className="py-2 px-3">Period</th>
                        <th className="py-2 px-3">Actual</th>
                        <th className="py-2 px-3">Target</th>
                        <th className="py-2 px-3">Achievement</th>
                        <th className="py-2 px-3">Weight</th>
                        <th className="py-2 ps-3">Weighted Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {compositeScore.metrics.map((row) => (
                        <tr key={row.metric_id}>
                          <td className="py-2 pe-3 font-medium text-slate-900 dark:text-white">
                            {row.metric_name}
                          </td>
                          <td className="py-2 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {row.period_code ? (
                              <>
                                {row.period_code.toUpperCase()} {row.year}
                                {row.is_fallback_period && (
                                  <span
                                    className="ms-1 text-blue-500 dark:text-blue-400"
                                    title="Current period has no data — showing the most recent period that does"
                                  >
                                    (latest)
                                  </span>
                                )}
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                            {row.has_data ? row.actual?.toFixed(2) : "No Data"}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                            {row.target != null ? row.target.toFixed(2) : "—"}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                            {row.achievement_raw != null
                              ? `${row.achievement_raw.toFixed(2)}%`
                              : "—"}
                          </td>
                          <td className="py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                            {row.weight.toFixed(0)}%
                          </td>
                          <td className="py-2 ps-3 tabular-nums font-semibold text-slate-900 dark:text-white">
                            {row.weighted_result != null
                              ? `${row.weighted_result.toFixed(2)}%`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 dark:border-slate-700/60 font-semibold text-slate-900 dark:text-white">
                        <td className="py-2 pe-3" colSpan={6}>
                          Raw Overall KPI Score
                        </td>
                        <td className="py-2 ps-3 tabular-nums">
                          {compositeScore.raw_score?.toFixed(2)}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              {t("kpi.dictionary.fieldDescriptionEn")} /{" "}
              {t("kpi.dictionary.fieldDescriptionAr")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
                  {t("kpi.dictionary.fieldDescriptionEn")}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {kpi.description_en || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
                  {t("kpi.dictionary.fieldDescriptionAr")}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {kpi.description_ar || "-"}
                </p>
              </div>
            </div>
          </div>

          {/* Formula */}
          {kpi.formula && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                {t("kpi.dictionary.fieldFormula")}
              </h2>
              <pre className="text-sm font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 rounded-lg p-4 whitespace-pre-wrap break-words">
                {kpi.formula}
              </pre>
            </div>
          )}

          {/* KPI Composition Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                KPI Composition Summary
              </h2>
              {!weightIsBalanced && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Weights don't sum to 100%
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {compositionTiles.map((tile, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-100 dark:border-slate-700/50 bg-slate-50/60 dark:bg-slate-900/30 p-4"
                >
                  <div
                    className={`flex items-center justify-center w-9 h-9 rounded-lg mb-3 ${tile.bg}`}
                  >
                    {tile.icon}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {tile.label}
                  </p>
                  <p
                    className={`text-2xl font-semibold leading-tight truncate ${toneValueClass[tile.tone]}`}
                  >
                    {tile.value}
                  </p>
                  {tile.fraction && tile.fraction.total > 0 && (
                    <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full ${tile.tone !== "neutral" ? BAND_BAR_CLASS[tile.tone] : "bg-slate-400"}`}
                        style={{
                          width: `${Math.round((tile.fraction.count / tile.fraction.total) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          {kpi.notes && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                {t("kpi.dictionary.fieldNotes")}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {kpi.notes}
              </p>
            </div>
          )}

          {/* Timeline */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Timeline
            </h2>
            <div className="flex items-center gap-8 text-sm text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>Created {formatDate(kpi.created_at)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>Updated {formatDate(kpi.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Metrics Tab ───────────────────────────── */}
      {activeTab === "metrics" && (
        <div className="space-y-6">
          {/* Published-values info banner */}
          <div className="rounded-r-lg border-l-4 border-blue-500 bg-blue-50 dark:bg-blue-900/20 px-4 py-3">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-200">
              Published values are controlled: Current comes from approved
              Entries; Target comes from approved Targets.
            </p>
          </div>

          {canUpdateKpi() && (
            <div className="flex justify-end gap-2">
              {KPI_BULK_IMPORT_ENABLED && canCreateKpi() && (
                <Link
                  to="/goals/kpi/metrics/import"
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {t("kpi.metricsImport.button")}
                </Link>
              )}
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => setShowAddMetric(!showAddMetric)}
              >
                Add Metric
              </Button>
            </div>
          )}

          {showAddMetric && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Input
                  label="Name *"
                  value={metricForm.name}
                  onChange={(e) =>
                    setMetricForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
                <Input
                  label="Metric Code"
                  value={metricForm.metric_code}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      metric_code: e.target.value,
                    }))
                  }
                  placeholder="e.g. MET-CLEAN-EXEC"
                />
                <Select
                  label="Metric Type"
                  value={metricForm.metric_type}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      metric_type: e.target.value,
                    }))
                  }
                  options={[
                    { value: "Numeric", label: "Numeric" },
                    { value: "Percentage", label: "Percentage" },
                    { value: "Currency", label: "Currency" },
                    { value: "Text", label: "Text" },
                  ]}
                />
                <Select
                  label="Status"
                  value={metricForm.metric_status}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      metric_status: e.target.value,
                    }))
                  }
                  options={[
                    { value: "Draft", label: "Draft" },
                    { value: "Active", label: "Active" },
                    { value: "Inactive", label: "Inactive" },
                    { value: "Archived", label: "Archived" },
                  ]}
                />
                <Input
                  label="Display Order"
                  type="number"
                  value={metricForm.display_order}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      display_order: Number(e.target.value),
                    }))
                  }
                />
                {metricForm.unit === "Custom" && (
                  <Input
                    label="Custom Unit Label"
                    value={metricForm.custom_unit_label}
                    onChange={(e) =>
                      setMetricForm((p) => ({
                        ...p,
                        custom_unit_label: e.target.value,
                      }))
                    }
                    placeholder="e.g. Inspection Points"
                  />
                )}
                <Input
                  label="Baseline"
                  type="number"
                  value={metricForm.baseline_value}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      baseline_value: Number(e.target.value),
                    }))
                  }
                />
                <BaselinePeriodPicker
                  label="Baseline Period"
                  value={metricForm.baseline_period ?? ""}
                  hint="Month the Baseline was measured, e.g. Dec 2025"
                  onChange={(v) =>
                    setMetricForm((p) => ({ ...p, baseline_period: v }))
                  }
                />
                <Input
                  label="Weight"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={metricForm.weight}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      weight: Number(e.target.value),
                    }))
                  }
                />
                <Input
                  label="Start Date"
                  type="date"
                  value={metricForm.start_date}
                  onChange={(e) =>
                    setMetricForm((p) => ({ ...p, start_date: e.target.value }))
                  }
                />
                <Input
                  label="Due Date"
                  type="date"
                  value={metricForm.due_date}
                  onChange={(e) =>
                    setMetricForm((p) => ({ ...p, due_date: e.target.value }))
                  }
                />
              </div>

              <Textarea
                label="Metric Description"
                value={metricForm.metric_description}
                onChange={(e) =>
                  setMetricForm((p) => ({
                    ...p,
                    metric_description: e.target.value,
                  }))
                }
                rows={2}
                placeholder="Define exactly what is measured and the business scope..."
              />

              <details className="group rounded-lg border border-slate-200 dark:border-slate-700/60">
                <summary className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg transition-colors">
                  <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                  Measurement Configuration
                </summary>
                <div className="p-4 border-t border-slate-200 dark:border-slate-700/60 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Select
                      label="Calculation Type"
                      value={metricForm.calculation_type}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          calculation_type: e.target.value,
                        }))
                      }
                      options={[
                        { value: "Direct Value", label: "Direct Value" },
                        {
                          value: "Percentage - Ratio",
                          label: "Percentage - Ratio",
                        },
                        { value: "Ratio", label: "Ratio" },
                        { value: "Average", label: "Average" },
                        { value: "Sum", label: "Sum" },
                        { value: "Difference", label: "Difference" },
                        {
                          value: "Weighted Average",
                          label: "Weighted Average",
                        },
                        { value: "Formula", label: "Formula (Phase 2)" },
                      ]}
                    />
                    <Select
                      label="Direction"
                      value={metricForm.direction}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          direction: e.target.value,
                        }))
                      }
                      options={[
                        {
                          value: "Higher is Better",
                          label: "Higher is Better",
                        },
                        { value: "Lower is Better", label: "Lower is Better" },
                        { value: "Target Range", label: "Target Range" },
                        { value: "Exact Target", label: "Exact Target" },
                        { value: "Informational", label: "Informational" },
                      ]}
                    />
                    <Select
                      label="Unit"
                      value={metricForm.unit}
                      onChange={(e) =>
                        setMetricForm((p) => ({ ...p, unit: e.target.value }))
                      }
                      options={[
                        { value: "%", label: "%" },
                        { value: "Number", label: "Number" },
                        { value: "Seconds", label: "Seconds" },
                        { value: "Minutes", label: "Minutes" },
                        { value: "Hours", label: "Hours" },
                        { value: "Days", label: "Days" },
                        { value: "SAR", label: "SAR" },
                        { value: "Employees", label: "Employees" },
                        { value: "Requests", label: "Requests" },
                        { value: "Complaints", label: "Complaints" },
                        { value: "Tasks", label: "Tasks" },
                        { value: "Kilometers", label: "Kilometers" },
                        { value: "Square Meters", label: "Square Meters" },
                        { value: "Score", label: "Score" },
                        { value: "Custom", label: "Custom" },
                      ]}
                    />
                    <Select
                      label="Decimal Precision"
                      value={metricForm.decimal_precision}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          decimal_precision: Number(e.target.value),
                        }))
                      }
                      options={[
                        { value: "0", label: "0" },
                        { value: "1", label: "1" },
                        { value: "2", label: "2" },
                        { value: "3", label: "3" },
                        { value: "4", label: "4" },
                      ]}
                    />
                    <Select
                      label="Aggregation Method"
                      value={metricForm.aggregation_method}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          aggregation_method: e.target.value,
                        }))
                      }
                      options={[
                        { value: "Sum", label: "Sum" },
                        { value: "Average", label: "Average" },
                        {
                          value: "Latest Approved Value",
                          label: "Latest Approved Value",
                        },
                        {
                          value: "Recalculate Ratio from Approved Inputs",
                          label: "Recalculate Ratio from Approved Inputs",
                        },
                        { value: "Minimum", label: "Minimum" },
                        { value: "Maximum", label: "Maximum" },
                        {
                          value: "Weighted Average",
                          label: "Weighted Average",
                        },
                        { value: "No Aggregation", label: "No Aggregation" },
                      ]}
                    />
                    <Select
                      label="Reporting Frequency"
                      value={metricForm.reporting_frequency}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          reporting_frequency: e.target.value,
                        }))
                      }
                      options={[
                        { value: "", label: "Inherit from KPI" },
                        { value: "Monthly", label: "Monthly" },
                        { value: "Quarterly", label: "Quarterly" },
                        { value: "Semiannual", label: "Semiannual" },
                        { value: "Annual", label: "Annual" },
                        { value: "Ad Hoc", label: "Ad Hoc" },
                      ]}
                    />
                  </div>
                </div>
              </details>

              {(metricForm.calculation_type === "Percentage - Ratio" ||
                metricForm.calculation_type === "Ratio") && (
                <details className="group rounded-lg border border-slate-200 dark:border-slate-700/60">
                  <summary className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg transition-colors">
                    <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                    Input Definition — Ratio
                  </summary>
                  <div className="p-4 border-t border-slate-200 dark:border-slate-700/60 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label="Numerator Label"
                        value={metricForm.numerator_label}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            numerator_label: e.target.value,
                          }))
                        }
                        placeholder="e.g. Completed tasks"
                      />
                      <Input
                        label="Numerator Variable Code"
                        value={metricForm.numerator_variable_code}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            numerator_variable_code: e.target.value,
                          }))
                        }
                        placeholder="e.g. NUM_COMPLETED_TASKS"
                      />
                      <Input
                        label="Denominator Label"
                        value={metricForm.denominator_label}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            denominator_label: e.target.value,
                          }))
                        }
                        placeholder="e.g. Planned tasks"
                      />
                      <Input
                        label="Denominator Variable Code"
                        value={metricForm.denominator_variable_code}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            denominator_variable_code: e.target.value,
                          }))
                        }
                        placeholder="e.g. DEN_PLANNED_TASKS"
                      />
                    </div>
                  </div>
                </details>
              )}

              {metricForm.calculation_type === "Direct Value" && (
                <Input
                  label="Direct Actual Label"
                  value={metricForm.direct_actual_label}
                  onChange={(e) =>
                    setMetricForm((p) => ({
                      ...p,
                      direct_actual_label: e.target.value,
                    }))
                  }
                  placeholder="e.g. Average response time"
                />
              )}

              <details className="group rounded-lg border border-slate-200 dark:border-slate-700/60">
                <summary className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg transition-colors">
                  <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                  Formula Readiness (Phase 2)
                </summary>
                <div className="p-4 border-t border-slate-200 dark:border-slate-700/60 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={metricForm.advanced_formula_enabled}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            advanced_formula_enabled: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Advanced Formula Enabled
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={metricForm.calculation_trace_required}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            calculation_trace_required: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Calculation Trace Required
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={metricForm.allow_manual_actual_override}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            allow_manual_actual_override: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Allow Manual Override
                    </label>
                    <Input
                      label="Formula Code"
                      value={metricForm.formula_code}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          formula_code: e.target.value,
                        }))
                      }
                      placeholder="e.g. FORM-CLEAN-001"
                    />
                    <Select
                      label="Divide by Zero Handling"
                      value={metricForm.divide_by_zero_handling}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          divide_by_zero_handling: e.target.value,
                        }))
                      }
                      options={[
                        {
                          value: "Block Submission",
                          label: "Block Submission",
                        },
                        { value: "Return Null", label: "Return Null" },
                        { value: "Return Zero", label: "Return Zero" },
                        {
                          value: "Require Exception Approval",
                          label: "Require Exception Approval",
                        },
                      ]}
                    />
                    <Select
                      label="Rounding Rule"
                      value={metricForm.rounding_rule}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          rounding_rule: e.target.value,
                        }))
                      }
                      options={[
                        { value: "Standard Round", label: "Standard Round" },
                        { value: "Round Up", label: "Round Up" },
                        { value: "Round Down", label: "Round Down" },
                        { value: "No Rounding", label: "No Rounding" },
                      ]}
                    />
                    <Textarea
                      label={
                        metricForm.calculation_type === "Formula"
                          ? "Formula *"
                          : "Formula (optional)"
                      }
                      value={metricForm.formula}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          formula: e.target.value,
                        }))
                      }
                      rows={2}
                      placeholder="e.g. (A / B) * 100"
                    />
                  </div>
                </div>
              </details>

              <details className="group rounded-lg border border-slate-200 dark:border-slate-700/60">
                <summary className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/30 rounded-lg transition-colors">
                  <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                  Governance
                </summary>
                <div className="p-4 border-t border-slate-200 dark:border-slate-700/60 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <Input
                      label="Metric Owner ID"
                      value={metricForm.metric_owner_id}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          metric_owner_id: e.target.value,
                        }))
                      }
                      placeholder="User UUID"
                    />
                    <Input
                      label="Data Source"
                      value={metricForm.data_source}
                      onChange={(e) =>
                        setMetricForm((p) => ({
                          ...p,
                          data_source: e.target.value,
                        }))
                      }
                      placeholder="e.g. EcoCycle, Manual Entry"
                    />
                    <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pt-6">
                      <input
                        type="checkbox"
                        checked={metricForm.evidence_required}
                        onChange={(e) =>
                          setMetricForm((p) => ({
                            ...p,
                            evidence_required: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Evidence Required
                    </label>
                  </div>
                </div>
              </details>

              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddMetric(false);
                    resetMetricAttachment();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateMetric}
                  disabled={
                    createMetric.isPending || uploadAttachment.isPending
                  }
                >
                  {uploadAttachment.isPending
                    ? "Uploading..."
                    : createMetric.isPending
                      ? "Creating..."
                      : "Create"}
                </Button>
              </div>
            </div>
          )}

          {/* Per-metric mini cards */}
          {(metrics ?? []).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(metrics ?? []).map((m) => (
                <MetricRollupCard
                  key={m.id}
                  metric={m}
                  kpiType={kpiType}
                  kpiId={kpiId}
                  isSelected={selectedMetricId === m.id}
                  onSelect={() => setSelectedMetricId(m.id)}
                  onViewEntries={() => {
                    setEntryMetric(m);
                    setShowViewEntries(true);
                  }}
                  onAddEntry={() => {
                    setEntryMetric(m);
                    setShowAddEntry(true);
                  }}
                  formatValue={formatMetricValue}
                  statusBadgeClass={metricStatusBadgeClass}
                  kpiIsActive={kpi.activation_status === "active"}
                  canAddEntry={canAddEntry()}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-12 text-center">
              <BarChart3 className="w-12 h-12 mx-auto mb-4 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No metrics yet.
              </p>
            </div>
          )}

          {/* Metric Configuration ─ edit form for the selected metric */}
          {selectedMetric && configForm && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <div className="flex items-center justify-between gap-3 mb-6">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Metric Configuration
                </h2>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-500 dark:bg-slate-700/60 dark:text-slate-400">
                    Editable by KPI Editor
                  </span>
                  {canUpdateKpi() && (
                    <button
                      onClick={() => {
                        deleteMetric.mutate(selectedMetric.id);
                        setSelectedMetricId(null);
                      }}
                      title="Delete metric"
                      className="p-1.5 rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Input
                  label="Metric Name *"
                  value={configForm.name}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, name: e.target.value } : p,
                    )
                  }
                />
                <Input
                  label="Metric Code"
                  value={configForm.metric_code ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, metric_code: e.target.value } : p,
                    )
                  }
                />
                <Select
                  label="Metric Status"
                  value={configForm.metric_status ?? "Active"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, metric_status: e.target.value } : p,
                    )
                  }
                  options={[
                    { value: "Draft", label: "Draft" },
                    { value: "Active", label: "Active" },
                    { value: "Inactive", label: "Inactive" },
                    { value: "Archived", label: "Archived" },
                  ]}
                />
                <Input
                  label="Display Order"
                  type="number"
                  value={configForm.display_order ?? 0}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, display_order: Number(e.target.value) } : p,
                    )
                  }
                />
                <Input
                  label="Weight (%)"
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={configForm.weight ?? 0}
                  disabled={!canUpdateKpi() || configLocked}
                  hint={
                    configLocked
                      ? "Locked once the KPI is approved or active"
                      : `Active metrics total ${totalWeight.toFixed(0)}% (must be 100% to activate)`
                  }
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, weight: Number(e.target.value) } : p,
                    )
                  }
                />
                <Input
                  label="Baseline"
                  type="number"
                  value={configForm.baseline_value ?? 0}
                  disabled={!canUpdateKpi() || configLocked}
                  hint={
                    configLocked
                      ? "Locked for this cycle — request a revision below"
                      : undefined
                  }
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, baseline_value: Number(e.target.value) } : p,
                    )
                  }
                />
                <BaselinePeriodPicker
                  key={selectedMetric.id}
                  label="Baseline Period"
                  value={configForm.baseline_period ?? ""}
                  disabled={!canUpdateKpi() || configLocked}
                  hint={
                    configLocked
                      ? "Locked with the Baseline — request a revision below"
                      : undefined
                  }
                  onChange={(v) =>
                    setConfigForm((p) => (p ? { ...p, baseline_period: v } : p))
                  }
                />

                <div className="sm:col-span-2 lg:col-span-4">
                  <Textarea
                    label="Metric Description"
                    rows={2}
                    value={configForm.metric_description ?? ""}
                    disabled={!canUpdateKpi()}
                    onChange={(e) =>
                      setConfigForm((p) =>
                        p ? { ...p, metric_description: e.target.value } : p,
                      )
                    }
                  />
                </div>

                <Select
                  label="Calculation Type"
                  value={configForm.calculation_type ?? "Direct Value"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            calculation_type: e.target
                              .value as KpiCalculationType,
                          }
                        : p,
                    )
                  }
                  options={[
                    { value: "Direct Value", label: "Direct Value" },
                    {
                      value: "Percentage - Ratio",
                      label: "Percentage - Ratio",
                    },
                    { value: "Ratio", label: "Ratio" },
                    { value: "Average", label: "Average" },
                    { value: "Sum", label: "Sum" },
                    { value: "Difference", label: "Difference" },
                    { value: "Weighted Average", label: "Weighted Average" },
                    { value: "Formula", label: "Formula (Phase 2)" },
                  ]}
                />
                <Select
                  label="Direction"
                  value={configForm.direction ?? "Higher is Better"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? { ...p, direction: e.target.value as KpiDirection }
                        : p,
                    )
                  }
                  options={[
                    { value: "Higher is Better", label: "Higher is Better" },
                    { value: "Lower is Better", label: "Lower is Better" },
                    { value: "Target Range", label: "Target Range" },
                    { value: "Exact Target", label: "Exact Target" },
                    { value: "Informational", label: "Informational" },
                  ]}
                />
                <Select
                  label="Unit"
                  value={configForm.unit ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, unit: e.target.value } : p,
                    )
                  }
                  options={[
                    { value: "%", label: "%" },
                    { value: "Number", label: "Number" },
                    { value: "Seconds", label: "Seconds" },
                    { value: "Minutes", label: "Minutes" },
                    { value: "Hours", label: "Hours" },
                    { value: "Days", label: "Days" },
                    { value: "SAR", label: "SAR" },
                    { value: "Employees", label: "Employees" },
                    { value: "Requests", label: "Requests" },
                    { value: "Complaints", label: "Complaints" },
                    { value: "Tasks", label: "Tasks" },
                    { value: "Kilometers", label: "Kilometers" },
                    { value: "Square Meters", label: "Square Meters" },
                    { value: "Score", label: "Score" },
                    { value: "Custom", label: "Custom" },
                  ]}
                />
                <Select
                  label="Decimal Precision"
                  value={String(configForm.decimal_precision ?? 2)}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            decimal_precision: Number(e.target.value),
                          }
                        : p,
                    )
                  }
                  options={[
                    { value: "0", label: "0" },
                    { value: "1", label: "1" },
                    { value: "2", label: "2" },
                    { value: "3", label: "3" },
                    { value: "4", label: "4" },
                  ]}
                />

                <Select
                  label="Aggregation Method"
                  value={configForm.aggregation_method ?? "Sum"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            aggregation_method: e.target
                              .value as KpiAggregationMethod,
                          }
                        : p,
                    )
                  }
                  options={[
                    { value: "Sum", label: "Sum" },
                    { value: "Average", label: "Average" },
                    {
                      value: "Latest Approved Value",
                      label: "Latest Approved Value",
                    },
                    {
                      value: "Recalculate Ratio from Approved Inputs",
                      label: "Recalculate Ratio from Approved Inputs",
                    },
                    { value: "Minimum", label: "Minimum" },
                    { value: "Maximum", label: "Maximum" },
                    { value: "Weighted Average", label: "Weighted Average" },
                    { value: "No Aggregation", label: "No Aggregation" },
                  ]}
                />
                <Select
                  label="Reporting Frequency"
                  value={configForm.reporting_frequency ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, reporting_frequency: e.target.value } : p,
                    )
                  }
                  options={[
                    { value: "", label: "Inherit from KPI" },
                    { value: "Monthly", label: "Monthly" },
                    { value: "Quarterly", label: "Quarterly" },
                    { value: "Semiannual", label: "Semiannual" },
                    { value: "Annual", label: "Annual" },
                    { value: "Ad Hoc", label: "Ad Hoc" },
                  ]}
                />
                <Input
                  label="Target Source"
                  value={
                    configForm.calculation_type === "Formula"
                      ? "Formula"
                      : "Approved Period Target"
                  }
                  disabled
                  hint="Controlled by the approved Targets workflow"
                />
                <Select
                  label="Manual Actual Override"
                  value={configForm.allow_manual_actual_override ? "Yes" : "No"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            allow_manual_actual_override:
                              e.target.value === "Yes",
                          }
                        : p,
                    )
                  }
                  options={[
                    { value: "No", label: "No" },
                    { value: "Yes", label: "Yes" },
                  ]}
                />

                <Input
                  label="Numerator Label"
                  value={configForm.numerator_label ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, numerator_label: e.target.value } : p,
                    )
                  }
                />
                <Input
                  label="Numerator Variable Code"
                  value={configForm.numerator_variable_code ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            numerator_variable_code: e.target.value,
                          }
                        : p,
                    )
                  }
                />
                <Input
                  label="Denominator Label"
                  value={configForm.denominator_label ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, denominator_label: e.target.value } : p,
                    )
                  }
                />
                <Input
                  label="Denominator Variable Code"
                  value={configForm.denominator_variable_code ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            denominator_variable_code: e.target.value,
                          }
                        : p,
                    )
                  }
                />

                <Input
                  label="Metric Owner"
                  value={configForm.metric_owner_id ?? ""}
                  disabled={!canUpdateKpi()}
                  placeholder="User UUID"
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, metric_owner_id: e.target.value } : p,
                    )
                  }
                />
                <Input
                  label="Data Source"
                  value={configForm.data_source ?? ""}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p ? { ...p, data_source: e.target.value } : p,
                    )
                  }
                />
                <Select
                  label="Evidence Required"
                  value={configForm.evidence_required ? "Yes" : "No"}
                  disabled={!canUpdateKpi()}
                  onChange={(e) =>
                    setConfigForm((p) =>
                      p
                        ? {
                            ...p,
                            evidence_required: e.target.value === "Yes",
                          }
                        : p,
                    )
                  }
                  options={[
                    { value: "No", label: "No" },
                    { value: "Yes", label: "Yes" },
                  ]}
                />
              </div>

              {configForm.calculation_type === "Formula" && (
                <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-md px-3 py-2">
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="italic">
                    Formula-based calculation is Phase 2 — not available yet.
                  </span>
                </div>
              )}

              {configLocked && (
                <BaselineRevisionPanel
                  kpiType={kpiType}
                  kpiId={kpiId}
                  metric={selectedMetric}
                />
              )}

              {canUpdateKpi() && (
                <div className="mt-6 flex justify-end gap-3">
                  <Button variant="outline" onClick={handleCancelMetricConfig}>
                    Cancel
                  </Button>
                  <Button
                    variant="success"
                    isLoading={updateMetric.isPending}
                    onClick={handleSaveMetricConfig}
                  >
                    Save
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Evidence Tab ──────────────────────────── */}
      {activeTab === "evidence" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Evidence Summaries ({(evidenceList ?? []).length})
            </h2>
            <div className="flex items-center gap-3">
              {canAddEvidence() && (
                <Button
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowEvidenceUpload(true)}
                >
                  Add Evidence
                </Button>
              )}
            </div>
          </div>

          {(evidenceList ?? []).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(evidenceList ?? []).map((e) => (
                <div
                  key={e.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700/30 cursor-pointer"
                  onClick={() => {
                    if (e.metric) {
                      setEntryMetric(e.metric);
                      setShowViewEntries(true);
                    }
                  }}
                >
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {e.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                          {e.evidence_type}
                        </span>
                        {e.metric && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                            {e.metric.name}
                          </span>
                        )}
                      </div>
                      {e.description && (
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                          {e.description}
                        </p>
                      )}
                      {e.file_name ? (
                        <button
                          onClick={(ev) => {
                            ev.stopPropagation();
                            downloadEvidence.mutate({
                              evidenceId: e.id,
                              fileName: e.file_name!,
                            });
                          }}
                          disabled={downloadEvidence.isPending}
                          className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 disabled:opacity-50"
                        >
                          <Download className="w-3 h-3" />
                          {e.file_name}
                          {e.file_size !== undefined && (
                            <span className="text-slate-400">
                              ({formatFileSize(e.file_size)})
                            </span>
                          )}
                        </button>
                      ) : (
                        e.file_url && (
                          <a
                            href={e.file_url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(ev) => ev.stopPropagation()}
                            className="mt-2 inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                          >
                            <Paperclip className="w-3 h-3" />
                            {e.file_url}
                          </a>
                        )
                      )}
                      <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                        {e.uploaded_by
                          ? `${e.uploaded_by.first_name} ${e.uploaded_by.last_name}`
                          : ""}{" "}
                        · {formatDate(e.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 mt-0.5">
                      {canAddEvidence() && (
                        <button
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setEvidenceToDelete(e.id);
                          }}
                          className="p-1 text-slate-300 hover:text-red-500 dark:text-slate-600 dark:hover:text-red-400 transition-colors"
                          title="Delete evidence"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {e.metric && (
                        <ExternalLink className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-12 text-center">
              <Paperclip className="w-12 h-12 mx-auto mb-4 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No evidence yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Evidence Delete Confirmation ─────────── */}
      <Modal
        isOpen={!!evidenceToDelete}
        onClose={() => setEvidenceToDelete(null)}
      >
        <ModalHeader>
          <ModalTitle>Delete Evidence</ModalTitle>
          <ModalDescription>
            Are you sure you want to delete this evidence? This action cannot be
            undone.
          </ModalDescription>
        </ModalHeader>
        <ModalFooter>
          <Button variant="outline" onClick={() => setEvidenceToDelete(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            leftIcon={<Trash2 className="w-4 h-4" />}
            isLoading={deleteEvidence.isPending}
            onClick={async () => {
              if (evidenceToDelete) {
                await deleteEvidence.mutateAsync(evidenceToDelete);
                setEvidenceToDelete(null);
              }
            }}
          >
            Delete
          </Button>
        </ModalFooter>
      </Modal>

      {/* ── Evidence Upload Modal ─────────────────── */}
      <KpiEvidenceUploadModal
        kpiType={kpiType}
        kpiId={kpiId}
        isOpen={showEvidenceUpload}
        onClose={() => setShowEvidenceUpload(false)}
        metrics={metrics ?? []}
      />

      {/* ── Collaborators Tab ─────────────────────── */}
      {activeTab === "collaborators" && (
        <CollaboratorsTab
          type={type ?? ""}
          id={id ?? ""}
          canAssign={canAssignKpi()}
          departmentFilterIds={[
            ...(kpi?.owner_dept_id ? [kpi.owner_dept_id] : []),
            ...(kpi?.owning_agency_id ? [kpi.owning_agency_id] : []),
            ...(kpi?.related_departments?.map((d: any) => d.id) ?? []),
          ].filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)}
        />
      )}

      {/* ── Check-ins Tab ─────────────────────────── */}
      {activeTab === "check-ins" && (
        <div className="space-y-6">
          {canContribute() && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-1">
                  <Select
                    label="Status"
                    value={checkInStatus}
                    onChange={(v) =>
                      setCheckInStatus(v.target.value as KpiCheckInStatus)
                    }
                    options={[
                      { value: "on_track", label: "On Track" },
                      { value: "at_risk", label: "At Risk" },
                      { value: "behind", label: "Behind" },
                      { value: "blocked", label: "Blocked" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Textarea
                    label="Update"
                    value={checkInContent}
                    onChange={(e) => setCheckInContent(e.target.value)}
                    rows={2}
                    placeholder="What's the status of this KPI?"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  leftIcon={<Send className="w-4 h-4" />}
                  onClick={handleCreateCheckIn}
                  disabled={createCheckIn.isPending}
                >
                  {createCheckIn.isPending ? "Posting..." : "Post Check-in"}
                </Button>
              </div>
            </div>
          )}

          {(checkInData?.data ?? []).length > 0 ? (
            <div className="space-y-4">
              {(checkInData?.data ?? []).map((ci) => (
                <div
                  key={ci.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium capitalize ${checkInStatusColorMap[ci.status] ?? ""}`}
                      >
                        {ci.status.replace("_", " ")}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {ci.author
                          ? `${ci.author.first_name} ${ci.author.last_name}`
                          : ""}{" "}
                        · {formatDate(ci.created_at)}
                      </span>
                    </div>
                    {canContribute() && (
                      <button
                        onClick={async () => {
                          if (
                            await confirm(
                              t("goals.detail.deleteCheckInConfirm"),
                            )
                          ) {
                            deleteCheckIn.mutate(ci.id);
                          }
                        }}
                        className="p-1 rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {ci.content}
                  </p>
                </div>
              ))}

              {checkInData && checkInData.total > 10 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    onClick={() => setCheckInPage((p) => Math.max(1, p - 1))}
                    disabled={checkInPage <= 1}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.previous")}
                  </button>
                  <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                    Page {checkInPage} of {Math.ceil(checkInData.total / 10)}
                  </span>
                  <button
                    onClick={() => setCheckInPage((p) => p + 1)}
                    disabled={checkInPage >= Math.ceil(checkInData.total / 10)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.next")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-12 text-center">
              <ClipboardCheck className="w-12 h-12 mx-auto mb-4 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No check-ins yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Comments Tab ──────────────────────────── */}
      {activeTab === "comments" && (
        <div className="space-y-6">
          {canContribute() && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
                Add a Comment
              </h2>
              <div className="space-y-3">
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  rows={3}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
                <div className="flex justify-end">
                  <Button
                    leftIcon={<Send className="w-4 h-4" />}
                    onClick={handleAddComment}
                    disabled={addComment.isPending || !commentText.trim()}
                  >
                    {addComment.isPending ? "Posting..." : "Post"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {(commentData?.data ?? []).length > 0 ? (
            <div className="space-y-4">
              {(commentData?.data ?? []).map((c) => {
                const authorName = c.author
                  ? `${c.author.first_name} ${c.author.last_name}`.trim()
                  : "Unknown";
                const initial = authorName.charAt(0).toUpperCase();
                const isOwn = c.author_id === currentUser?.id;
                const relativeTime = formatDateTime(c.created_at);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                          {initial}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900 dark:text-white">
                              {authorName}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {relativeTime}
                            </span>
                          </div>
                          {isOwn && (
                            <button
                              onClick={async () => {
                                if (
                                  await confirm(
                                    t("goals.detail.deleteCommentConfirm"),
                                  )
                                ) {
                                  deleteComment.mutate(c.id);
                                }
                              }}
                              className="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          {c.content}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}

              {commentData && commentData.total > 20 && (
                <div className="flex items-center justify-center gap-2 pt-4">
                  <button
                    onClick={() => setCommentPage((p) => Math.max(1, p - 1))}
                    disabled={commentPage <= 1}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.previous")}
                  </button>
                  <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                    Page {commentPage} of {Math.ceil(commentData.total / 20)}
                  </span>
                  <button
                    onClick={() => setCommentPage((p) => p + 1)}
                    disabled={commentPage >= Math.ceil(commentData.total / 20)}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.next")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-12 text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No comments yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Activity Tab ──────────────────────────── */}
      {activeTab === "activity" && (
        <div className="space-y-6">
          {(activityData?.data ?? []).length > 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-6">
                Activity
              </h2>
              <div className="relative">
                <div className="absolute left-4 top-0 bottom-0 w-px bg-slate-200 dark:bg-slate-700/60" />
                <div className="space-y-6">
                  {(activityData?.data ?? []).map((entry) => {
                    const actionKey = entry.action?.toLowerCase();
                    const colorClass =
                      activityActionColors[actionKey] ??
                      activityActionColors.view;
                    const userName = entry.user
                      ? `${entry.user.first_name} ${entry.user.last_name}`.trim()
                      : "System";
                    const moduleLabel =
                      moduleLabelMap[entry.module?.toLowerCase()] ??
                      entry.module;
                    return (
                      <div key={entry.id} className="relative pl-10">
                        <div className="absolute left-2.5 top-1 w-3 h-3 rounded-full border-2 border-white dark:border-slate-800 bg-slate-400 dark:bg-slate-500 z-10" />
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium capitalize ${colorClass}`}
                          >
                            {entry.action}
                          </span>
                          {moduleLabel && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300">
                              {moduleLabel}
                            </span>
                          )}
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            {entry.description}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {userName}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDateTime(entry.created_at)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {activityData && activityData.total > 20 && (
                <div className="flex items-center justify-center gap-2 pt-6 mt-6 border-t border-slate-200 dark:border-slate-700/60">
                  <button
                    onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                    disabled={activityPage <= 1}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.previous")}
                  </button>
                  <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                    Page {activityPage} of {Math.ceil(activityData.total / 20)}
                  </span>
                  <button
                    onClick={() => setActivityPage((p) => p + 1)}
                    disabled={
                      activityPage >= Math.ceil(activityData.total / 20)
                    }
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                  >
                    {t("common.next")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-12 text-center">
              <History className="w-12 h-12 mx-auto mb-4 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No activity yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Transition Modal ──────────────────────── */}
      <Modal
        isOpen={transitionModal.open}
        onClose={() => setTransitionModal({ open: false, transition: null })}
      >
        <div className="p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Confirm: {transitionModal.transition?.name}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            This will move the KPI from{" "}
            <span className="font-medium">
              {transitionModal.transition?.to_state?.name ?? "the next state"}
            </span>
            .
          </p>
          <Input
            label="Comment (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Add a comment..."
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="secondary"
              onClick={() =>
                setTransitionModal({ open: false, transition: null })
              }
            >
              Cancel
            </Button>
            <Button onClick={handleTransition} disabled={transition.isPending}>
              {transition.isPending ? "Updating..." : "Confirm"}
            </Button>
          </div>
        </div>
      </Modal>

      <AddEntryModal
        kpiType={kpiType}
        kpiId={kpiId}
        metric={entryMetric}
        reportingFrequency={
          entryMetric?.reporting_frequency || kpi?.reporting_frequency
        }
        kpiCode={kpi?.code}
        targetRequirement={kpi?.target_requirement}
        isOpen={showAddEntry}
        onClose={() => setShowAddEntry(false)}
      />

      <ViewEntriesModal
        kpiType={kpiType}
        kpiId={kpiId}
        metricId={entryMetric?.id ?? ""}
        metricName={entryMetric?.name ?? ""}
        isOpen={showViewEntries}
        onClose={() => setShowViewEntries(false)}
      />

      <ViewEntriesModal
        kpiType={kpiType}
        kpiId={kpiId}
        metricId=""
        metricName="All Metrics"
        isOpen={showAllEntries}
        onClose={() => setShowAllEntries(false)}
      />
    </div>
  );
};
