import React, { useState, useEffect, useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Plus,
  Eye,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  User,
  Building2,
  ArrowRightLeft,
  Repeat,
  Map,
  ChevronUp,
  ChevronDown,
  GitMerge,
  Link2,
  Play,
} from "lucide-react";
import { Button } from "@/ui/button";
import { incidentApi, workflowApi, incidentMergeApi } from "../../api/admin";
import type {
  Incident,
  IncidentFilter,
  Workflow,
  WorkflowState,
  IncidentMergeOption,
} from "../../types";
import { useIncidentListWebSocket } from "../../lib/services/incidentListWebSocket";
import { cn, getLocalizedName } from "@/lib/utils";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import {
  MergeIncidentsModal,
  BulkTransitionModal,
  SMSLegends,
  IncidentFilters,
  IncidentStatusStatsRow,
  IncidentSelectionBar,
  ShareIncidentsReportModal,
} from "../../components/incidents";
import BulkConvertToRequestModal from "@/components/incidents/BulkConvertToRequestModal";
import { useAuthStore } from "@/stores/authStore";
import {
  useIncidentFilterStore,
  pickSharedIncidentFilter,
  sharedIncidentFilterKeys,
  type SharedIncidentFilter,
} from "@/stores/incidentFilterStore";
import { LocationMap } from "@/components/maps";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import { Checkbox } from "@/components/form";
import { useCalendarDate } from "@/hooks/useCalendarDate";

// Column configuration
interface ColumnConfig {
  id: string;
  label: string;
  visible: boolean;
  required?: boolean; // Can't be hidden
}

const isNazahaClient =
  window.APP_CONFIG?.CLIENT === "NAZAHA" ||
  import.meta.env.VITE_CLIENT === "NAZAHA";

const COLUMN_STORAGE_KEY = "incident_columns_config";

const defaultColumns: ColumnConfig[] = [
  {
    id: "incident",
    label: "incidents.incident",
    visible: true,
    required: true,
  },
  ...(isNazahaClient
    ? [
        {
          id: "classification",
          label: "incidents.classification",
          visible: true,
        },
      ]
    : []),
  {
    id: "recurring_incidents",
    label: "incidents.recurringIncidents",
    visible: true,
  },
  { id: "state", label: "incidents.status", visible: true },
  { id: "priority", label: "incidents.priority", visible: true },
  { id: "assignee", label: "incidents.assignee", visible: true },
  { id: "department", label: "incidents.department", visible: false },
  { id: "due_date", label: "incidents.dueDate", visible: true },
  {
    id: "created_at",
    label: "incidents.createdAt",
    visible: isNazahaClient,
  },
  { id: "sla", label: "incidents.slaStatus", visible: true },
  { id: "actions", label: "common.actions", visible: true, required: true },
];

// Returns true when an incident is in a ready_to_close state and within 24 hours of auto-reversion.
const getRtcHoursRemaining = (incident: Incident): number | null => {
  if (
    !incident.ready_to_close_expires_at ||
    !incident.current_state?.is_ready_to_close
  )
    return null;
  const hoursLeft =
    (new Date(incident.ready_to_close_expires_at).getTime() - Date.now()) /
    (1000 * 60 * 60);
  return hoursLeft > 0 ? hoursLeft : null;
};

const loadColumnsFromStorage = (): ColumnConfig[] => {
  try {
    const stored = localStorage.getItem(COLUMN_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as ColumnConfig[];
      // Merge with defaults to ensure all columns exist
      return defaultColumns.map((def) => {
        const stored = parsed.find((p) => p.id === def.id);
        return stored ? { ...def, visible: stored.visible } : def;
      });
    }
  } catch {
    // Ignore parse errors
  }
  return defaultColumns;
};

export const IncidentsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const navigate = useNavigate();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const isVD2Client =
    window.APP_CONFIG?.CLIENT === "VD2" ||
    import.meta.env.VITE_CLIENT === "VD2";

  const configuredNearbyRadiusMeters =
    window.APP_CONFIG?.NEARBY_INCIDENT_RADIUS_METERS ||
    import.meta.env.VITE_NEARBY_INCIDENT_RADIUS_METERS;
  const nearbyIncidentsEnabled = !!configuredNearbyRadiusMeters;
  const recurrenceRadiusMeters = Number(configuredNearbyRadiusMeters || 500);

  const statusFilter = useMemo(() => {
    const stateTypeParam = searchParams.get("state_type");
    const statusParam = searchParams.get("status");
    if (stateTypeParam) {
      return stateTypeParam === "initial"
        ? t("incidents.initial")
        : stateTypeParam === "terminal"
          ? t("incidents.resolved")
          : t("incidents.inProgress");
    } else if (statusParam) {
      return statusParam;
    }
    return null;
  }, [searchParams, t]);
  const [columns, setColumns] = useState<ColumnConfig[]>(
    loadColumnsFromStorage,
  );
  const [selectedIncidents, setSelectedIncidents] = useState<any[]>([]);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState<boolean>(false);
  const [showBulkTransitionModal, setShowBulkTransitionModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const { user } = useAuthStore();
  const [isValidationLoading, setIsValidationLoading] =
    useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<{
    canMerge: boolean;
    errors: string[];
    masterOptions: IncidentMergeOption[];
  } | null>(null);

  const canViewAllIncidents =
    isSuperAdmin ||
    hasPermission(PERMISSIONS.INCIDENTS_VIEW_ALL) ||
    hasPermission(PERMISSIONS.INCIDENTS_VIEW_DEPARTMENT_ONLY);
  const canTransitionIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_TRANSITION);
  const canCreateIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_CREATE);
  const canShareIncidents =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_VIEW);

  // Check if all selected incidents belong to the same workflow
  const selectedWorkflowId =
    selectedIncidents?.length >= 2
      ? selectedIncidents.every(
          (inc, _, arr) => inc.workflow?.id === arr[0].workflow?.id,
        )
        ? selectedIncidents[0].workflow?.id || null
        : null
      : null;

  // Check merge permission for the selected workflow
  const { data: mergePermissionData } = useQuery({
    queryKey: ["incidents", "merge", "can-merge", selectedWorkflowId],
    queryFn: () => incidentMergeApi.canMerge(selectedWorkflowId || undefined),
    enabled: !!selectedWorkflowId,
  });

  const validateMerge = async () => {
    setIsValidationLoading(true);
    try {
      const incidentIds = selectedIncidents.map((inc) => inc.id);
      const response = await incidentMergeApi.validateMerge(incidentIds);
      const data = response.data;
      setValidationResult({
        canMerge: data?.can_merge ?? false,
        errors: data?.errors || [],
        masterOptions: data?.master_options || [],
      });
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.error || t("incidents.merge.validationFailed");
      // Shown as an inline warning in the selection bar, not a toast.
      console.error(errorMsg);
      setValidationResult({
        canMerge: false,
        errors: [errorMsg],
        masterOptions: [],
      });
    } finally {
      setIsValidationLoading(false);
    }
  };

  const canMergeIncidents =
    isSuperAdmin ||
    (selectedWorkflowId && mergePermissionData?.data?.can_merge) ||
    false;

  // Get status from URL - users with view permission can access if status filter is applied
  const urlStatusParam = searchParams.get("status");
  const urlSlaBreachedParam = searchParams.get("sla_breached");
  const hasUrlFilter = !!urlStatusParam || urlSlaBreachedParam === "true";
  const hasStatusFilter = !!urlStatusParam;

  // Redirect if user doesn't have view_all permission AND no status filter is applied
  // useEffect(() => {
  //   if (!canViewAllIncidents && !hasUrlFilter) {
  //     if (canTransitionIncident) {
  //       navigate("/incidents/my-assigned", { replace: true });
  //     } else if (canCreateIncident) {
  //       navigate("/incidents/my-created", { replace: true });
  //     }
  //   }
  // }, [
  //   canViewAllIncidents,
  //   canTransitionIncident,
  //   canCreateIncident,
  //   hasUrlFilter,
  //   navigate,
  // ]);

  // Save columns to localStorage when changed
  useEffect(() => {
    localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns));
  }, [columns]);

  const toggleColumn = (columnId: string) => {
    setColumns((prev) =>
      prev.map((col) =>
        col.id === columnId && !col.required
          ? { ...col, visible: !col.visible }
          : col,
      ),
    );
  };

  const isColumnVisible = (columnId: string) => {
    return columns.find((c) => c.id === columnId)?.visible ?? true;
  };

  // // Multi-select handlers
  // const toggleSelectIncident = (incidentId: string) => {
  //   setSelectedIncidents(prev => {
  //     const next = new Set(prev);
  //     if (next.has(incidentId)) {
  //       next.delete(incidentId);
  //     } else {
  //       next.add(incidentId);
  //     }
  //     return next;
  //   });
  // };

  const toggleSelectAll = (checked: boolean, incidents: any[]) => {
    if (checked) {
      setSelectedIncidents(incidents);
    } else {
      setSelectedIncidents([]);
    }
  };

  const clearSelection = () => {
    setSelectedIncidents([]);
  };

  const handleMergeSuccess = () => {
    clearSelection();
    setShowMergeModal(false);
    refetch();
    toast.success(t("incidents.merge.mergeSuccess"));
  };

  // Queries - only fetch incident-type workflows
  const { data: workflowsData } = useQuery({
    queryKey: ["workflows", "incident"],
    queryFn: async () => {
      const [incidentRes, bothRes] = await Promise.all([
        workflowApi.listByRecordType("incident", false),
        workflowApi.listByRecordType("both", false),
      ]);
      const combined = [...(incidentRes.data || []), ...(bothRes.data || [])];
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
  });

  // Get all states from incident workflows for filter
  const allStates = useMemo(
    () => workflowsData?.data?.flatMap((w: Workflow) => w.states || []) || [],
    [workflowsData],
  );

  const uniqueStates = useMemo(
    () =>
      allStates.reduce((acc: WorkflowState[], state: WorkflowState) => {
        if (!acc.find((s) => s.name === state.name)) {
          acc.push(state);
        }
        return acc;
      }, []),
    [allStates],
  );

  // Global cross-view filtering is a VD2-specific requirement — other
  // clients keep each incident view's filter fully independent.
  const filter: IncidentFilter = useMemo(() => {
    // On VD2, any field the URL doesn't specify falls back to whatever was
    // last set from another incident view (Assigned to me/Created by me) or
    // the sidebar's "By Status" links, so filtering feels global across
    // views without every navigation having to bake the whole filter into
    // its own URL. A field present in the URL always wins outright.
    const stored = isVD2Client
      ? useIncidentFilterStore.getState().filter
      : ({} as SharedIncidentFilter);

    const statusParam = searchParams.get("status");

    let currentStateId: string | undefined =
      searchParams.get("current_state_id") || stored.current_state_id;

    if (statusParam && uniqueStates.length) {
      const matchingState = uniqueStates.find(
        (s) => s.name.toLowerCase() === statusParam.toLowerCase(),
      );

      if (matchingState) {
        currentStateId = matchingState.id;
      }
    }

    const departmentIds = searchParams.getAll("department_ids");
    const locationIds = searchParams.getAll("location_ids");
    const classificationIds = searchParams.getAll("classification_ids");

    return {
      page: Number(searchParams.get("page") || 1),
      limit: Number(searchParams.get("limit") || 10),
      record_type: "incident",
      search: searchParams.get("search") || stored.search,
      source: searchParams.get("source") || stored.source,
      workflow_id: searchParams.get("workflow_id") || stored.workflow_id,
      assignee_id: searchParams.get("assignee_id") || stored.assignee_id,

      priority: searchParams.get("priority")
        ? Number(searchParams.get("priority"))
        : stored.priority,

      status: searchParams.get("status") || undefined,

      sla_breached: searchParams.has("sla_breached")
        ? searchParams.get("sla_breached") === "true"
        : stored.sla_breached,

      department_ids: departmentIds.length
        ? departmentIds
        : stored.department_ids,
      location_ids: locationIds.length ? locationIds : stored.location_ids,
      classification_ids: classificationIds.length
        ? classificationIds
        : stored.classification_ids,

      current_state_id: currentStateId,
      transition_id: searchParams.get("transition_id") || stored.transition_id,
      converted_to_request: searchParams.has("converted_to_request")
        ? searchParams.get("converted_to_request") === "true"
        : stored.converted_to_request,
      start_date: searchParams.get("start_date") || stored.start_date,
      end_date: searchParams.get("end_date") || stored.end_date,
      reporter_phone:
        searchParams.get("reporter_phone") || stored.reporter_phone,
      reporter_phone_search:
        searchParams.get("reporter_phone_search") ||
        stored.reporter_phone_search,
      caller_number_search:
        searchParams.get("caller_number_search") || stored.caller_number_search,
      cooperation_status:
        (searchParams.get("cooperation_status") as
          | "cooperative"
          | "uncooperative"
          | null) || stored.cooperation_status,
      momra_ref: searchParams.get("momra_ref") || stored.momra_ref,
      channel: searchParams.get("channel") || stored.channel,
    };
  }, [searchParams, uniqueStates, isVD2Client]);

  const setSharedIncidentFilter = useIncidentFilterStore((s) => s.setFilter);

  // Keep the shared filter store in sync so the sidebar's "By Status" counts
  // and the Assigned-to-me/Created-by-me views reflect whatever is applied
  // here.
  useEffect(() => {
    if (!isVD2Client) return;
    setSharedIncidentFilter(pickSharedIncidentFilter(filter));
  }, [filter, setSharedIncidentFilter, isVD2Client]);

  const canConvertToRequest = useMemo(() => {
    if (isSuperAdmin) return true;
    const allowedRoleIds =
      workflowsData?.data
        ?.flatMap((wf) => wf?.convert_to_request_roles || [])
        ?.map((role: any) => role.id) || [];

    const userRoleIds = user?.roles?.map((role: any) => role.id) || [];

    return userRoleIds.some((roleId: string) =>
      allowedRoleIds.includes(roleId),
    );
  }, [user, workflowsData?.data, isSuperAdmin]);

  // Skip the API call when search is 1-2 chars — wait for 3+ before fetching
  const isShortSearch = !!(
    filter.search &&
    filter.search.length > 0 &&
    filter.search.length < 3
  );
  const queryFilter = isShortSearch ? { ...filter, search: undefined } : filter;

  // Same params the list query uses (momra_ref resolution + my_record scoping),
  // so the stats — and the by-status breakdown derived from them — reflect
  // exactly what the incident list table is currently showing.
  const statsFilter = {
    ...queryFilter,
    ...(canViewAllIncidents ? {} : { my_record: user?.id }),
  };

  const { data: statsData } = useQuery({
    queryKey: ["incidents", "stats", "incident", statsFilter],
    queryFn: () => incidentApi.getIncidentStatsV2(statsFilter),
    enabled: !isShortSearch,
  });

  const {
    data: incidentsData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [
      "incidents",
      {
        ...queryFilter,
        ...(canViewAllIncidents ? {} : { my_record: user?.id }),
      },
    ],
    queryFn: () =>
      incidentApi.list({
        ...queryFilter,
        ...(canViewAllIncidents ? {} : { my_record: user?.id }),
        radius: nearbyIncidentsEnabled ? recurrenceRadiusMeters : undefined,
      }),
    enabled: !isShortSearch,
    placeholderData: keepPreviousData,
  });

  // Real-time viewer count updates via WebSocket (no polling!)
  useIncidentListWebSocket();

  const stats = statsData?.data;
  const incidents = incidentsData?.data || [];
  const totalPages = incidentsData?.total_pages ?? 1;
  const totalItems = incidentsData?.total_items ?? 0;

  // Derive visible state IDs from stats sidebar for non-admin users
  const visibleStateIds = useMemo(() => {
    if (canViewAllIncidents || !stats?.workflow_stats) return null;
    return new Set(
      stats.workflow_stats.flatMap((w: any) =>
        w.by_state_details.map((s: any) => s.id),
      ),
    );
  }, [stats, canViewAllIncidents]);

  const handleFilterChange = (key: keyof IncidentFilter, value: any) => {
    const params = new URLSearchParams(searchParams);
    params.delete(key);

    if (key === "current_state_id") {
      params.delete("transition_id");
      params.delete("converted_to_request");
    }

    if (value !== undefined && value !== "" && value !== null) {
      if (Array.isArray(value)) {
        value.forEach((v) => params.append(key, v));
      } else {
        params.set(key, String(value));
      }
    }

    // reset page
    params.set("page", "1");

    setSearchParams(params);

    // Update the shared store for this exact key immediately (not via the
    // reactive effect below, which only runs after re-render): otherwise
    // clearing a single field here — while other filters stay applied —
    // would read as "not specified" in the merge above and get instantly
    // repopulated from the still-stale stored value.
    if (
      isVD2Client &&
      sharedIncidentFilterKeys.includes(key as keyof SharedIncidentFilter)
    ) {
      const current = useIncidentFilterStore.getState().filter;
      useIncidentFilterStore
        .getState()
        .setFilter({ ...current, [key]: value === "" ? undefined : value });
    }
  };

  const clearFilters = () => {
    // Clear the shared store too — otherwise the merge-from-store fallback
    // above would immediately repopulate every field this just cleared from
    // the URL, since a bare URL field reads as "not specified, use the
    // store's value".
    if (isVD2Client) {
      useIncidentFilterStore.getState().clearFilter();
    }
    setSearchParams({
      page: "1",
      limit: "10",
      record_type: "incident",
    });
  };

  const updatePage = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(page));
    setSearchParams(params);
  };
  const hasActiveFilters = !!(
    filter.search ||
    filter.workflow_id ||
    filter.current_state_id ||
    (filter.classification_ids && filter.classification_ids.length > 0) ||
    (filter.location_ids && filter.location_ids.length > 0) ||
    filter.assignee_id ||
    (filter.department_ids && filter.department_ids.length > 0) ||
    filter.sla_breached !== undefined ||
    filter.converted_to_request !== undefined ||
    filter.priority !== undefined ||
    !!filter.start_date ||
    !!filter.end_date ||
    filter.source !== undefined ||
    filter.cooperation_status !== undefined ||
    !!filter.reporter_phone ||
    !!filter.reporter_phone_search ||
    !!filter.caller_number_search ||
    !!filter.momra_ref
  );

  const getLookupValue = (incident: Incident, categoryCode: string) => {
    return incident.lookup_values?.find(
      (lv) => lv.category?.code === categoryCode,
    );
  };

  const getLookupLabel = (value: any) => {
    if (!value) return null;
    return i18n.language === "ar" && value.name_ar ? value.name_ar : value.name;
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return showDate(
      new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      dateStr,
    );
  };

  const handleCheckboxChange = (checked: boolean, item: Incident) => {
    setSelectedIncidents((prev) =>
      checked ? [...prev, item] : prev.filter((i) => i.id !== item.id),
    );
  };

  const allSameState =
    selectedIncidents?.length > 0 &&
    selectedIncidents.every(
      (incident) =>
        incident?.current_state?.name ===
          selectedIncidents[0]?.current_state?.name &&
        incident?.location?.id === selectedIncidents[0]?.location?.id &&
        incident?.classification?.id ===
          selectedIncidents[0]?.classification?.id,
    );

  const canBulkTransition = useMemo(() => {
    if (selectedIncidents.length < 2) return false;
    const first = selectedIncidents[0];
    return selectedIncidents.every(
      (inc) =>
        inc.workflow?.id === first.workflow?.id &&
        inc.current_state?.id === first.current_state?.id &&
        inc.classification?.id === first.classification?.id &&
        inc.location?.id === first.location?.id,
    );
  }, [selectedIncidents]);

  const isSelected = (item: Incident) =>
    selectedIncidents.some((i) => i?.id === item?.id);

  const getLocation = () => {
    return (incidents || [])
      .filter(
        (incident) =>
          incident.latitude !== undefined && incident.longitude !== undefined,
      )
      .map((incident) => {
        return {
          id: incident.id,
          name: incident.incident_number,
          code: incident.incident_number,
          description: incident.description,
          latitude: Number(incident.latitude),
          longitude: Number(incident.longitude),
          type: "building",
          address: incident.address || incident.location?.address || "",
        } as any; // Cast as any to avoid missing required Location fields
      });
  };

  useEffect(() => {
    if (selectedIncidents.length >= 2) {
      validateMerge();
    } else {
      setValidationResult(null);
    }
  }, [selectedIncidents]);

  const isMergeDisabled =
    isValidationLoading ||
    !validationResult?.canMerge ||
    (validationResult?.errors?.length ?? 0) > 0;

  const showMergeAction = selectedIncidents.length >= 2 && canMergeIncidents;
  const showConvertAction = canConvertToRequest && selectedIncidents.length > 1;
  const showTransitionAction =
    canTransitionIncident && selectedIncidents.length > 1;
  const mergeErrors = validationResult?.errors ?? [];
  const bulkWarning =
    !(showMergeAction || showConvertAction || showTransitionAction) ||
    isValidationLoading
      ? null
      : !canBulkTransition
        ? t("incidents.bulkActionsWarning")
        : showMergeAction && mergeErrors.length > 0
          ? mergeErrors[0]
          : null;

  const statusFilterLabel = getLocalizedName(
    uniqueStates.find((s) => s.id === filter.current_state_id),
  );

  if (error) {
    return (
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[hsl(var(--destructive)/0.1)] rounded-2xl flex items-center justify-center mb-4">
            <XCircle className="w-8 h-8 text-[hsl(var(--destructive))]" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("incidents.failedToLoad")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6 text-center max-w-sm">
            {t("incidents.errorLoading")}
          </p>
          <Button
            size="xl"
            onClick={() => refetch()}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            {t("common.tryAgain")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div
              className={`p-2 rounded-lg ${!hasStatusFilter && filter.sla_breached ? "bg-red-500/10" : "bg-[hsl(var(--primary)/0.1)]"}`}
            >
              <AlertTriangle
                className={`w-5 h-5 ${!hasStatusFilter && filter.sla_breached ? "text-red-500" : "text-[hsl(var(--primary))]"}`}
              />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {!hasStatusFilter && filter.sla_breached
                ? t("incidents.slaBreached")
                : statusFilterLabel
                  ? `${statusFilterLabel} ${t("incidents.title")}`
                  : t("incidents.title")}
            </h1>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {!hasStatusFilter && filter.sla_breached
              ? t("incidents.showingSlaBreach")
              : statusFilterLabel
                ? `${t("incidents.showingStatus")}: ${statusFilterLabel}`
                : t("incidents.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant={showMap ? "secondary" : "outline"}
            size="lg"
            onClick={() => setShowMap(!showMap)}
            icon={<Map className="w-4 h-4" />}
          >
            {showMap
              ? t("common.hideMap", "Hide Map")
              : t("common.showMap", "Show Map")}
            {showMap ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => refetch()}
            loading={isFetching}
            icon={!isFetching ? <RefreshCw className="w-4 h-4" /> : undefined}
          >
            {t("common.refresh")}
          </Button>
          {canCreateIncident && (
            <Button
              size="xl"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate("/incidents/new")}
            >
              {t("incidents.createIncident")}
            </Button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      {stats && !statusFilter && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <AlertTriangle className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {stats.total}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("incidents.total", "Total")}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10">
                <AlertCircle className="w-5 h-5 text-yellow-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {stats.open}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("incidents.initial", "Initial")}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Clock className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {stats.in_progress}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("incidents.inProgress", "In Progress")}
                </p>
              </div>
            </div>
          </div>
          <div
            className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm cursor-pointer hover:border-red-500/50 transition-colors"
            onClick={() => setSearchParams({ sla_breached: "true" })}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/10">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {stats.sla_breached}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("incidents.slaBreached", "SLA Breached")}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats by Status — hidden once a status filter is active, since the
          list is already narrowed to one status at that point (the filter
          badges row above already shows/clears it). */}
      {!filter.current_state_id && (
        <IncidentStatusStatsRow
          workflowStats={stats?.workflow_stats}
          total={stats?.total || 0}
          activeStateId={filter.current_state_id}
          onStatusClick={(stateId) =>
            setSearchParams({ current_state_id: stateId })
          }
        />
      )}

      {showMap && (
        <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
          <LocationMap locations={getLocation()} height="450px" />
        </div>
      )}

      {/* Filters Bar */}
      <IncidentFilters
        filter={filter}
        onFilterChange={handleFilterChange}
        onClearFilters={clearFilters}
        hasActiveFilters={hasActiveFilters}
        recordType="incident"
        showAssigneeFilter={canViewAllIncidents}
        showColumnConfig={true}
        columns={
          isVD2Client
            ? columns
            : columns.filter((column) => column.id !== "recurring_incidents")
        }
        onToggleColumn={toggleColumn}
        onResetColumns={() => setColumns(defaultColumns)}
        disableStateFilter={hasStatusFilter}
        visibleStateIds={visibleStateIds}
        disableSlaFilter={!canViewAllIncidents && hasUrlFilter}
        hasStatusFilter={hasStatusFilter}
        searchParams={searchParams}
        setSearchParams={setSearchParams}
      />

      {/* Incidents Table */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden shadow-sm">
        <IncidentSelectionBar
          count={selectedIncidents.length}
          onClear={clearSelection}
          canShare={canShareIncidents}
          onShare={() => setShowShareModal(true)}
          warning={bulkWarning}
          warningDetail={mergeErrors.join("\n") || undefined}
        >
          {showMergeAction && (
            <Button
              size="default"
              variant="outline"
              onClick={() => setShowMergeModal(true)}
              loading={isValidationLoading}
              icon={<ArrowRightLeft className="w-3.5 h-3.5" />}
              disabled={isMergeDisabled}
            >
              {t("incidents.merge.title")}
            </Button>
          )}
          {showConvertAction && (
            <Button
              size="default"
              variant="outline"
              disabled={!allSameState}
              onClick={() => setShowConvertModal(true)}
              icon={<Repeat className="w-3.5 h-3.5" />}
            >
              {t("incidents.convertToRequest")}
            </Button>
          )}
          {showTransitionAction && (
            <Button
              size="default"
              variant="outline"
              disabled={!canBulkTransition}
              onClick={() => setShowBulkTransitionModal(true)}
              icon={<Play className="w-3.5 h-3.5" />}
              title={
                !canBulkTransition
                  ? t("incidents.bulkTransitionDisabled")
                  : undefined
              }
            >
              {t("incidents.bulkTransition")}
            </Button>
          )}
        </IncidentSelectionBar>
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--primary)/0.1)] rounded-2xl mb-4">
              <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("incidents.loadingIncidents")}
            </p>
          </div>
        ) : isShortSearch || incidents.length === 0 ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--muted))] rounded-2xl mb-4">
              <AlertTriangle className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {isShortSearch
                ? t("search.minCharsTitle", "Keep Typing…")
                : t("incidents.noIncidents")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))] mb-6">
              {isShortSearch
                ? t(
                    "search.minCharsDesc",
                    "Enter at least 3 characters to search",
                  )
                : hasActiveFilters
                  ? t("incidents.adjustFilters")
                  : t("incidents.noIncidentsDesc")}
            </p>
            {!isShortSearch && hasActiveFilters ? (
              <Button size="xl" variant="outline" onClick={clearFilters}>
                {t("common.clearFilters")}
              </Button>
            ) : !isShortSearch && canCreateIncident ? (
              <Button
                size="xl"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => navigate("/incidents/new")}
              >
                {t("incidents.createIncident")}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div
              className={cn(
                "overflow-x-auto transition-opacity duration-200",
                isFetching && "opacity-60",
              )}
            >
              <table className="w-full min-w-350">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))]">
                    {/* Select Checkbox Column */}
                    <th className="ps-4">
                      <Checkbox
                        checked={
                          selectedIncidents.length === incidents.length &&
                          incidents.length > 0
                        }
                        onChange={(checked) =>
                          toggleSelectAll(checked, incidents)
                        }
                      />
                    </th>
                    {isColumnVisible("incident") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("incidents.title")}
                        </span>
                      </th>
                    )}
                    {isNazahaClient && isColumnVisible("classification") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("incidents.classification")}
                        </span>
                      </th>
                    )}
                    {isVD2Client && isColumnVisible("recurring_incidents") && (
                      <th className="w-56 min-w-56 px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("incidents.recurringIncidents")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("state") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.state")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("priority") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.priority")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("assignee") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.assignee")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("department") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.department")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("due_date") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.dueDate")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("created_at") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.created")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("sla") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.sla")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("actions") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.actions")}
                        </span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))]">
                  {incidents.map((incident: Incident) => {
                    const priority = getLookupValue(incident, "PRIORITY");
                    const rtcHours = getRtcHoursRemaining(incident);
                    const isExpiringSoon = rtcHours !== null && rtcHours <= 24;

                    const generatedTitle = generateRecordTitle({
                      classification: incident.classification,
                      location: incident.location,
                      city: incident.city,
                      address: incident.address,
                    });
                    const classificationName = getLocalizedName(
                      incident.classification,
                    );
                    // Detect master and child incidents
                    const isMasterIncident =
                      (incident.merged_incidents_count ?? 0) > 0;
                    const isChildIncident = !!incident.master_incident_id;

                    return (
                      <tr
                        key={incident.id}
                        className={cn(
                          "hover:bg-[hsl(var(--muted)/0.5)] transition-colors",
                          isExpiringSoon &&
                            "bg-amber-50/40 border-l-2 border-l-amber-400",
                          isChildIncident &&
                            "opacity-50 bg-gray-50/50 pointer-events-none",
                        )}
                      >
                        <td
                          onClick={(e) => e.stopPropagation()}
                          className="ps-4"
                        >
                          <Checkbox
                            id={incident.id}
                            checked={isSelected(incident)}
                            disabled={isChildIncident}
                            onChange={(checked) =>
                              !isChildIncident &&
                              handleCheckboxChange(checked, incident)
                            }
                          />
                        </td>
                        {isColumnVisible("incident") && (
                          <td className="px-6 py-4">
                            <div className="max-w-xs">
                              <div className="flex items-center gap-2">
                                {/* Master incident icon */}
                                {isMasterIncident && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-300"
                                    title="Master incident (has merged child tickets)"
                                  >
                                    <GitMerge className="w-3 h-3" />
                                    Master
                                  </span>
                                )}
                                {/* Child incident icon */}
                                {isChildIncident && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-300"
                                    title="Child incident (merged)"
                                  >
                                    <Link2 className="w-3 h-3" />
                                    Child
                                  </span>
                                )}
                                <p
                                  className={cn(
                                    "text-xs font-medium mb-0.5",
                                    isChildIncident
                                      ? "text-gray-400 cursor-not-allowed"
                                      : "text-[hsl(var(--primary))] cursor-pointer",
                                  )}
                                  onClick={() =>
                                    !isChildIncident &&
                                    navigate(`/incidents/${incident.id}`)
                                  }
                                >
                                  {incident.incident_number}
                                </p>
                                <SMSLegends incident={incident} />
                                {isNazahaClient &&
                                  incident.matched_reporter_name && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                      {t("incidents.matchedReporterName")}
                                    </span>
                                  )}
                                {incident.active_viewers &&
                                  incident.active_viewers > 0 && (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-300"
                                      title={`${incident.active_viewers} user${incident.active_viewers > 1 ? "s" : ""} currently viewing`}
                                    >
                                      <svg
                                        className="w-3 h-3"
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                      >
                                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                                        <path
                                          fillRule="evenodd"
                                          d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                      {incident.active_viewers}
                                    </span>
                                  )}
                              </div>
                              <p className="text-sm font-semibold text-[hsl(var(--foreground))] truncate">
                                {generatedTitle}
                              </p>
                            </div>
                          </td>
                        )}
                        {isNazahaClient &&
                          isColumnVisible("classification") && (
                            <td className="px-6 py-4">
                              {classificationName ? (
                                <span
                                  className="block max-w-[220px] truncate text-sm text-[hsl(var(--foreground))]"
                                  title={classificationName}
                                >
                                  {classificationName}
                                </span>
                              ) : (
                                <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                  -
                                </span>
                              )}
                            </td>
                          )}
                        {isVD2Client &&
                          isColumnVisible("recurring_incidents") && (
                            <td className="w-56 min-w-56 px-6 py-4">
                              <div className="flex items-center gap-2 whitespace-nowrap">
                                {incident.recurrence_incident_number ? (
                                  <span className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-xs font-medium text-amber-700">
                                    {incident.recurrence_incident_number}
                                  </span>
                                ) : (
                                  <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                    -
                                  </span>
                                )}
                                {(incident.recurrence_count ?? 0) > 1 && (
                                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                                    {t(
                                      "incidents.locationRecurrence.moreCount",
                                      {
                                        count: incident.recurrence_count! - 1,
                                      },
                                    )}
                                  </span>
                                )}
                              </div>
                            </td>
                          )}
                        {isColumnVisible("state") && (
                          <td className="px-6 py-4">
                            {incident.current_state ? (
                              <span
                                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                                style={{
                                  backgroundColor: incident.current_state.color
                                    ? `${incident.current_state.color}20`
                                    : "hsl(var(--muted))",
                                  color:
                                    incident.current_state.color ||
                                    "hsl(var(--foreground))",
                                }}
                              >
                                {getLocalizedName(incident.current_state)}
                              </span>
                            ) : (
                              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                -
                              </span>
                            )}
                          </td>
                        )}
                        {isColumnVisible("priority") && (
                          <td className="px-6 py-4">
                            {priority ? (
                              <span
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-white"
                                style={{
                                  backgroundColor:
                                    priority.color || "bg-gray-400",
                                }}
                              >
                                {getLookupLabel(priority)}
                              </span>
                            ) : (
                              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                -
                              </span>
                            )}
                          </td>
                        )}
                        {isColumnVisible("assignee") && (
                          <td className="px-6 py-4">
                            {(
                              searchParams.get("status") || ""
                            ).toLowerCase() === "dispatched" ? (
                              incident.driver_name ? (
                                <span className="text-sm text-[hsl(var(--foreground))]">
                                  {incident.driver_name}
                                </span>
                              ) : (
                                <span className="text-sm text-[hsl(var(--muted-foreground))] flex items-center gap-1">
                                  <User className="w-4 h-4" />
                                  {t("common.unassigned")}
                                </span>
                              )
                            ) : incident.assignee ? (
                              <div className="flex items-center gap-2">
                                {incident.assignee.avatar ? (
                                  <img
                                    src={incident.assignee.avatar}
                                    alt={incident.assignee.username}
                                    className="w-6 h-6 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center">
                                    <span className="text-white text-xs font-semibold">
                                      {incident.assignee.first_name?.[0] ||
                                        incident.assignee.username[0]}
                                    </span>
                                  </div>
                                )}
                                <span className="text-sm text-[hsl(var(--foreground))]">
                                  {incident.assignee.first_name ||
                                    incident.assignee.username}
                                </span>
                              </div>
                            ) : (
                              <span className="text-sm text-[hsl(var(--muted-foreground))] flex items-center gap-1">
                                <User className="w-4 h-4" />
                                {t("common.unassigned")}
                              </span>
                            )}
                          </td>
                        )}
                        {isColumnVisible("department") && (
                          <td className="px-6 py-4">
                            {incident.department ? (
                              <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                                <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                                {getLocalizedName(incident.department)}
                              </div>
                            ) : (
                              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                -
                              </span>
                            )}
                          </td>
                        )}
                        {isColumnVisible("due_date") && (
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))] whitespace-pre-line">
                              <Calendar className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                              {formatDate(incident.due_date)}
                            </div>
                          </td>
                        )}
                        {isColumnVisible("created_at") && (
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))] whitespace-pre-line">
                              <Clock className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                              {formatDate(incident.created_at)}
                            </div>
                          </td>
                        )}
                        {isColumnVisible("sla") && (
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              {incident.sla_breached ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-red-500/10 text-red-600">
                                  <AlertTriangle className="w-3 h-3" />
                                  {t("common.breached")}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-green-500/10 text-green-600">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {t("common.onTrack")}
                                </span>
                              )}
                              {isExpiringSoon && rtcHours !== null && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-700"
                                  title={`Ready to Close expires at ${showDate(new Date(incident.ready_to_close_expires_at!).toLocaleString(undefined, { calendar: "gregory" }), incident.ready_to_close_expires_at, true)}`}
                                >
                                  <Clock className="w-3 h-3" />
                                  RTC: {Math.floor(rtcHours)}h{" "}
                                  {Math.round((rtcHours % 1) * 60)}m left
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        {isColumnVisible("actions") && (
                          <td className="px-6 py-4 text-start">
                            <Button
                              className="text-muted-foreground"
                              variant="ghost"
                              size="lg"
                              disabled={isChildIncident}
                              icon={<Eye className="w-4 h-4" />}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isChildIncident) {
                                  navigate(`/incidents/${incident.id}`);
                                }
                              }}
                            >
                              {t("common.view")}
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-[hsl(var(--border))] flex flex-col sm:flex-row items-center justify-between gap-4 bg-[hsl(var(--muted)/0.3)]">
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {t("common.showing")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {((filter.page || 1) - 1) * (filter.limit || 10) + 1}
                </span>{" "}
                {t("common.to")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {Math.min(
                    (filter.page || 1) * (filter.limit || 10),
                    totalItems,
                  )}
                </span>{" "}
                {t("common.of")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {totalItems}
                </span>{" "}
                {t("incidents.title").toLowerCase()}
              </p>

              <div dir="ltr" className="flex items-center gap-2">
                <button
                  onClick={() =>
                    updatePage(Math.max(1, (filter.page || 1) - 1))
                  }
                  disabled={(filter.page || 1) === 1}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const currentPage = filter.page || 1;
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => updatePage(pageNum)}
                        className={cn(
                          "w-10 h-10 rounded-lg text-sm font-semibold transition-all",
                          currentPage === pageNum
                            ? "bg-linear-to-br from-primary to-accent text-[hsl(var(--primary-foreground))] shadow-lg shadow-[hsl(var(--primary)/0.3)]"
                            : "text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] hover:border-[hsl(var(--border))] border border-transparent",
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() =>
                    updatePage(Math.min(totalPages, (filter.page || 1) + 1))
                  }
                  disabled={(filter.page || 1) === totalPages}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Merge Incidents Modal */}
      {selectedIncidents?.length >= 2 && (
        <MergeIncidentsModal
          isOpen={showMergeModal}
          onClose={() => setShowMergeModal(false)}
          selectedIncidents={selectedIncidents}
          onMergeSuccess={handleMergeSuccess}
        />
      )}

      <BulkTransitionModal
        isOpen={showBulkTransitionModal}
        onClose={() => setShowBulkTransitionModal(false)}
        selectedIncidents={selectedIncidents}
        onSuccess={() => {
          clearSelection();
          refetch();
        }}
      />

      <ShareIncidentsReportModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        incidents={selectedIncidents}
      />

      <BulkConvertToRequestModal
        incidents={selectedIncidents}
        isOpen={showConvertModal}
        onClose={() => setShowConvertModal(false)}
        onSuccess={(requestId, requestNumber, isLinked) => {
          setShowConvertModal(false);
          clearSelection();
          refetch();
          toast.success(
            isLinked
              ? requestNumber
                ? t("requests.linkedSuccessfullyWithNumber", { requestNumber })
                : t("requests.linkedSuccessfully")
              : requestId && requestNumber
                ? t("requests.createdSuccessfullyWithNumber", { requestNumber })
                : t("requests.createdSuccessfully"),
          );
        }}
      />
    </div>
  );
};
