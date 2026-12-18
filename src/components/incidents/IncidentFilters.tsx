import React, { useState, useRef, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, Settings2, Check, X } from "lucide-react";
import { Button, Input } from "../ui";
import { MultiTreeSelect } from "../ui/MultiTreeSelect";
import {
  workflowApi,
  userApi,
  departmentApi,
  classificationApi,
  locationApi,
  incidentApi,
  lookupApi,
} from "../../api/admin";
import {
  type IncidentFilter,
  type Workflow,
  type User as UserType,
  type WorkflowState,
  type Classification,
  type Location,
  type Department,
} from "../../types";
import { cn, getLocalizedName } from "@/lib/utils";
import i18n from "@/i18n";
import { useAuthStore } from "@/stores/authStore";
import { PERMISSIONS } from "@/constants/permissions";
import usePermissions from "@/hooks/usePermissions";
import { useDebounce } from "@/hooks/useDebounce";
import { CalendarDateInput } from "@/components/ui/CalendarDateInput";
import { useCalendarDate } from "@/hooks/useCalendarDate";
import { isNazahaClient } from "@/utils/nazaha";

// Column configuration (shared across pages)
export interface ColumnConfig {
  id: string;
  label: string;
  visible: boolean;
  required?: boolean;
}

export interface IncidentFiltersProps {
  /** Current filter state */
  filter: IncidentFilter;
  /** Callback when any filter value changes */
  onFilterChange: (key: keyof IncidentFilter, value: any) => void;
  /** Callback to clear all filters */
  onClearFilters: () => void;
  /** Whether there are any active filters */
  hasActiveFilters: boolean;
  /** Record type for workflow queries: "incident" | "request" | "both" */
  recordType?: "incident" | "request" | "both";
  /** Show the assignee filter dropdown */
  showAssigneeFilter?: boolean;
  /** Show column configuration */
  showColumnConfig?: boolean;
  /** Column config state (required if showColumnConfig is true) */
  columns?: ColumnConfig[];
  /** Column toggle handler */
  onToggleColumn?: (columnId: string) => void;
  /** Column reset handler */
  onResetColumns?: () => void;
  /** Whether the state filter should be disabled */
  disableStateFilter?: boolean;
  /** Restrict state dropdown to only these state IDs (null = show all) */
  visibleStateIds?: Set<string> | null;
  /** Whether the SLA filter should be disabled */
  disableSlaFilter?: boolean;
  /** Whether a status filter was applied from URL */
  hasStatusFilter?: boolean;
  /** For transition filter: uses searchParams directly */
  searchParams?: URLSearchParams;
  setSearchParams?: (params: URLSearchParams) => void;
}

export const IncidentFilters: React.FC<IncidentFiltersProps> = ({
  filter,
  onFilterChange,
  onClearFilters,
  hasActiveFilters,
  recordType = "incident",
  showAssigneeFilter = false,
  showColumnConfig = false,
  columns,
  onToggleColumn,
  onResetColumns,
  disableStateFilter = false,
  disableSlaFilter = false,
  visibleStateIds = null,
  searchParams,
  setSearchParams,
}) => {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);
  const [reporterPhoneInput, setReporterPhoneInput] = useState(
    filter.reporter_phone_search || "",
  );
  const [reporterPhoneError, setReporterPhoneError] = useState("");
  const [callerNumberInput, setCallerNumberInput] = useState(
    filter.caller_number_search || "",
  );
  const [callerNumberError, setCallerNumberError] = useState("");
  const [momraRefNum, setMomraRefNum] = useState(filter.momra_ref || "");
  const columnConfigRef = useRef<HTMLDivElement>(null);
  const { hasPermission, isSuperAdmin } = usePermissions();

  const hasReporterPhonePermission =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_FILTER_REPORTER_PHONE);

  const { user } = useAuthStore();

  // Handle click outside column config dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        columnConfigRef.current &&
        !columnConfigRef.current.contains(event.target as Node)
      ) {
        setShowColumnDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch workflows based on record type
  const { data: workflowsData } = useQuery({
    queryKey: ["workflows", recordType],
    queryFn: async () => {
      if (recordType === "both") {
        const res = await workflowApi.listByRecordType("both", false);
        return { success: true, data: res.data || [] };
      }
      const [primaryRes, bothRes] = await Promise.all([
        workflowApi.listByRecordType(recordType, false),
        workflowApi.listByRecordType("both", false),
      ]);
      const combined = [...(primaryRes.data || []), ...(bothRes.data || [])];
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
  });

  // Get all states from workflows for the filter
  const allStates = React.useMemo(
    () => workflowsData?.data?.flatMap((w: Workflow) => w.states || []) || [],
    [workflowsData],
  );

  const uniqueStates = React.useMemo(
    () =>
      allStates.reduce((acc: WorkflowState[], state: WorkflowState) => {
        if (!acc.find((s) => s.name === state.name)) {
          acc.push(state);
        }
        return acc;
      }, []),
    [allStates],
  );

  // Filter states to only those visible in the sidebar (from stats API)
  const filteredStates = React.useMemo(
    () =>
      visibleStateIds
        ? uniqueStates.filter((s) => visibleStateIds.has(s.id))
        : uniqueStates,
    [uniqueStates, visibleStateIds],
  );

  // Transition filter data (only when a state is selected)
  const { data: availableTransitions, isLoading: isTransitionsLoading } =
    useQuery({
      queryKey: ["incidents", "available-transitions", filter.current_state_id],
      queryFn: () =>
        incidentApi.getTransitionsByState(filter.current_state_id || ""),
      enabled: !!filter.current_state_id,
    });

  // Users for assignee filter
  const { data: usersData } = useQuery({
    queryKey: ["admin", "users", 1, 100],
    queryFn: () => userApi.list(1, 100),
    enabled: showAssigneeFilter,
  });

  // Tree data for multi-selects
  const { data: rawDepartmentsData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });

  const isVDCOP =
    window.APP_CONFIG?.CLIENT === "VD2" ||
    import.meta.env.VITE_CLIENT === "VD2";

  const { data: rawClassificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
    enabled: !isVDCOP,
  });

  const { data: rawLocationsData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
    enabled: !isVDCOP,
  });

  const buildTree = (data: any) => {
    if (!data || !Array.isArray(data)) return [];
    const map = new Map();
    const roots: any[] = [];

    // First pass: recursively flatten and ensure uniqueness by ID
    const addNode = (item: any) => {
      if (!map.has(item.id)) {
        map.set(item.id, { ...item, children: [] });
      }
      if (item.children && Array.isArray(item.children)) {
        item.children.forEach(addNode);
      }
    };

    data.forEach(addNode);

    // Second pass: build tree relationships safely
    map.forEach((node) => {
      if (node.parent_id && map.has(node.parent_id)) {
        map.get(node.parent_id).children.push(node);
      } else {
        roots.push(node);
      }
    });

    // Optional: Sort nodes if sort_order exists
    const sortNodes = (nodes: any[]) => {
      nodes.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      nodes.forEach((n) => {
        if (n.children.length > 0) sortNodes(n.children);
      });
    };
    sortNodes(roots);

    return roots;
  };

  const classificationsData = useMemo(() => {
    if (isVDCOP) {
      return { success: true, data: buildTree(user?.classifications) };
    }
    if (!rawClassificationsData?.data) return rawClassificationsData;

    const data = rawClassificationsData.data as Classification[];
    if (!user || user.is_super_admin || !user.classifications?.length) {
      return rawClassificationsData;
    }

    const userIds = new Set(user.classifications.map((c) => c.id));

    const hasAccess = (node: Classification): boolean => {
      if (userIds.has(node.id)) return true;
      return (node.children ?? []).some((child) => hasAccess(child));
    };

    const filter = (list: Classification[]): Classification[] =>
      list
        .filter((node) => hasAccess(node))
        .map((node) => ({
          ...node,
          children: node.children?.length ? filter(node.children) : undefined,
        }));

    return { ...rawClassificationsData, data: filter(data) };
  }, [isVDCOP, user, rawClassificationsData]);

  const locationsData = useMemo(() => {
    if (isVDCOP) {
      return { success: true, data: buildTree(user?.locations) };
    }
    if (!rawLocationsData?.data) return rawLocationsData;

    const data = rawLocationsData.data as Location[];
    if (!user || user.is_super_admin || !user.locations?.length) {
      return rawLocationsData;
    }

    const userIds = new Set(user.locations.map((l) => l.id));

    const hasAccess = (node: Location): boolean => {
      if (userIds.has(node.id)) return true;
      return (node.children ?? []).some((child) => hasAccess(child));
    };

    const filter = (list: Location[]): Location[] =>
      list
        .filter((node) => hasAccess(node))
        .map((node) => ({
          ...node,
          children: node.children?.length ? filter(node.children) : undefined,
        }));

    return { ...rawLocationsData, data: filter(data) };
  }, [isVDCOP, user, rawLocationsData]);

  const departmentsData = useMemo(() => {
    if (isVDCOP) {
      return { success: true, data: buildTree(user?.departments) };
    }
    if (!rawDepartmentsData?.data) return rawDepartmentsData;

    const data = rawDepartmentsData.data as Department[];
    if (!user || user.is_super_admin || !user.departments?.length) {
      return rawDepartmentsData;
    }

    const userIds = new Set(user.departments.map((d) => d.id));

    const hasAccess = (node: Department): boolean => {
      if (userIds.has(node.id)) return true;
      return (node.children ?? []).some((child) => hasAccess(child));
    };

    const filter = (list: Department[]): Department[] =>
      list
        .filter((node) => hasAccess(node))
        .map((node) => ({
          ...node,
          children: node.children?.length ? filter(node.children) : undefined,
        }));

    return { ...rawDepartmentsData, data: filter(data) };
  }, [isVDCOP, user, rawDepartmentsData]);

  const { data: sourceData } = useQuery({
    queryKey: ["lookups", "categories"],
    queryFn: async () => {
      const categories = await lookupApi.listCategories();
      return (
        (categories.data || []).find((cat) => cat.code === "SOURCE") || null
      );
    },
  });

  const sourceOptions = useMemo(() => {
    if (!sourceData) return [];
    return (sourceData.values || []).map((value) => ({
      value: value.code.toLowerCase(),
      label:
        i18n.language === "ar" && value.name_ar ? value.name_ar : value.name,
    }));
  }, [sourceData, i18n.language]);

  const priorityLabels: Record<number, string> = {
    1: t("priorities.critical", "Critical"),
    2: t("priorities.high", "High"),
    3: t("priorities.medium", "Medium"),
    4: t("priorities.low", "Low"),
    5: t("priorities.veryLow", "Very Low"),
  };

  const findTreeNodeName = (nodes: any[], id: string): string | undefined => {
    for (const node of nodes) {
      if (node.id === id) {
        return i18n.language === "ar" && node.name_ar
          ? node.name_ar
          : node.name;
      }
      if (node.children?.length) {
        const found = findTreeNodeName(node.children, id);
        if (found) return found;
      }
    }
    return undefined;
  };

  // A simple pill per active filter field, so it's obvious at a glance what's
  // applied without needing to expand the filters panel.
  const filterBadges: { key: string; label: string; onClear: () => void }[] =
    [];

  if (filter.search) {
    filterBadges.push({
      key: "search",
      label: `${t("common.search")}: ${filter.search}`,
      onClear: () => onFilterChange("search", undefined),
    });
  }
  if (filter.current_state_id) {
    const state = allStates.find((s) => s.id === filter.current_state_id);
    const name = state
      ? i18n.language === "ar" && state.name_ar
        ? state.name_ar
        : state.name
      : filter.current_state_id;
    filterBadges.push({
      key: "current_state_id",
      label: `${t("common.status", "Status")}: ${name}`,
      onClear: () => onFilterChange("current_state_id", undefined),
    });
  }
  if (filter.workflow_id) {
    const workflow = workflowsData?.data?.find(
      (w: Workflow) => w.id === filter.workflow_id,
    );
    filterBadges.push({
      key: "workflow_id",
      label: `${t("common.workflow")}: ${workflow ? getLocalizedName(workflow) : filter.workflow_id}`,
      onClear: () => onFilterChange("workflow_id", undefined),
    });
  }
  if (filter.priority !== undefined) {
    filterBadges.push({
      key: "priority",
      label: `${t("common.priority", "Priority")}: ${priorityLabels[filter.priority] || filter.priority}`,
      onClear: () => onFilterChange("priority", undefined),
    });
  }
  if (filter.classification_ids && filter.classification_ids.length > 0) {
    const label =
      filter.classification_ids.length === 1
        ? findTreeNodeName(
            classificationsData?.data || [],
            filter.classification_ids[0],
          ) || t("common.classification", "Classification")
        : `${t("common.classification", "Classification")} (${filter.classification_ids.length})`;
    filterBadges.push({
      key: "classification_ids",
      label,
      onClear: () => onFilterChange("classification_ids", []),
    });
  }
  if (filter.location_ids && filter.location_ids.length > 0) {
    const locationLabel = isNazahaClient
      ? t("nazaha.processingBranch")
      : t("common.location", "Location");
    const label =
      filter.location_ids.length === 1
        ? findTreeNodeName(locationsData?.data || [], filter.location_ids[0]) ||
          locationLabel
        : `${locationLabel} (${filter.location_ids.length})`;
    filterBadges.push({
      key: "location_ids",
      label,
      onClear: () => onFilterChange("location_ids", []),
    });
  }
  if (filter.department_ids && filter.department_ids.length > 0) {
    const label =
      filter.department_ids.length === 1
        ? findTreeNodeName(
            departmentsData?.data || [],
            filter.department_ids[0],
          ) || t("common.department", "Department")
        : `${t("common.department", "Department")} (${filter.department_ids.length})`;
    filterBadges.push({
      key: "department_ids",
      label,
      onClear: () => onFilterChange("department_ids", []),
    });
  }
  if (filter.sla_breached !== undefined) {
    filterBadges.push({
      key: "sla_breached",
      label: `${t("common.sla", "SLA")}: ${filter.sla_breached ? t("common.breached", "Breached") : t("common.notBreached", "Not Breached")}`,
      onClear: () => onFilterChange("sla_breached", undefined),
    });
  }
  if (filter.converted_to_request !== undefined) {
    filterBadges.push({
      key: "converted_to_request",
      label: `${t("incidents.convertedToRequest", "Converted to Request")}: ${filter.converted_to_request ? t("common.yes") : t("common.no")}`,
      onClear: () => onFilterChange("converted_to_request", undefined),
    });
  }
  if (filter.source) {
    const src = sourceOptions.find((s) => s.value === filter.source);
    filterBadges.push({
      key: "source",
      label: `${t("common.source", "Source")}: ${src ? src.label : filter.source}`,
      onClear: () => onFilterChange("source", undefined),
    });
  }
  if (filter.cooperation_status) {
    filterBadges.push({
      key: "cooperation_status",
      label: `${t("incidents.cooperationStatus", "Cooperation Status")}: ${t(
        `incidents.cooperationStatus.${filter.cooperation_status}`,
        filter.cooperation_status === "cooperative"
          ? "Cooperative"
          : "Uncooperative",
      )}`,
      onClear: () => onFilterChange("cooperation_status", undefined),
    });
  }
  if (filter.start_date || filter.end_date) {
    filterBadges.push({
      key: "date_range",
      label: `${t("common.date", "Date")}: ${showDate(filter.start_date ?? "", filter.start_date) || "…"} - ${showDate(filter.end_date ?? "", filter.end_date) || "…"}`,
      onClear: () => {
        onFilterChange("start_date", undefined);
        onFilterChange("end_date", undefined);
      },
    });
  }
  if (filter.reporter_phone) {
    filterBadges.push({
      key: "reporter_phone",
      label: `${t("common.phone", "Phone")}: ${filter.reporter_phone}`,
      onClear: () => onFilterChange("reporter_phone", undefined),
    });
  }
  if (filter.reporter_phone_search) {
    filterBadges.push({
      key: "reporter_phone_search",
      label: `${t("common.phone", "Phone")}: ${filter.reporter_phone_search}`,
      onClear: () => onFilterChange("reporter_phone_search", undefined),
    });
  }
  if (filter.caller_number_search) {
    filterBadges.push({
      key: "caller_number_search",
      label: `${t("nazaha.callerNumber", "Caller Number")}: ${filter.caller_number_search}`,
      onClear: () => onFilterChange("caller_number_search", undefined),
    });
  }
  if (filter.momra_ref) {
    filterBadges.push({
      key: "momra_ref",
      label: `${t("incidents.momraRef", "Momra Ref")}: ${filter.momra_ref}`,
      onClear: () => onFilterChange("momra_ref", undefined),
    });
  }

  useEffect(() => {
    setReporterPhoneInput(filter.reporter_phone_search || "");
  }, [filter.reporter_phone_search]);

  useEffect(() => {
    const currentValue = (filter.reporter_phone_search || "").trim();
    const nextValue = reporterPhoneInput.trim();

    if (currentValue === nextValue) return;

    const timeoutId = window.setTimeout(() => {
      onFilterChange("reporter_phone_search", nextValue || undefined);
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [reporterPhoneInput, filter.reporter_phone_search, onFilterChange]);

  useEffect(() => {
    setCallerNumberInput(filter.caller_number_search || "");
  }, [filter.caller_number_search]);

  useEffect(() => {
    const currentValue = (filter.caller_number_search || "").trim();
    const nextValue = callerNumberInput.trim();

    if (currentValue === nextValue) return;

    const timeoutId = window.setTimeout(() => {
      onFilterChange("caller_number_search", nextValue || undefined);
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [callerNumberInput, filter.caller_number_search, onFilterChange]);

  const debouncedMomraSearch = useDebounce(momraRefNum, 600);

  useEffect(() => {
    onFilterChange("momra_ref", debouncedMomraSearch);
  }, [debouncedMomraSearch]);

  useEffect(() => {
    setMomraRefNum(filter.momra_ref || "");
  }, [filter.momra_ref]);

  const visibleColumnCount = columns?.filter((c) => c.visible).length ?? 0;

  const isEPM940 =
    window.APP_CONFIG?.CLIENT === "EPM940" ||
    import.meta.env.VITE_CLIENT === "EPM940";

  return (
    <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
          <input
            type="text"
            placeholder={
              isNazahaClient
                ? t("incidents.searchPlaceholderWithReporterName")
                : t("incidents.searchPlaceholder")
            }
            value={filter.search || ""}
            onChange={(e) =>
              onFilterChange("search", e.target.value || undefined)
            }
            className="w-full pl-12 pr-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="sm"
            leftIcon={<Filter className="w-4 h-4" />}
            onClick={() => setShowFilters(!showFilters)}
          >
            {t("common.filters")}
            {hasActiveFilters && (
              <span className="ml-1 w-2 h-2 rounded-full bg-[hsl(var(--primary))]" />
            )}
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              {t("common.clear")}
            </Button>
          )}
          {/* Column Configuration */}
          {showColumnConfig && columns && onToggleColumn && onResetColumns && (
            <div className="relative" ref={columnConfigRef}>
              <Button
                variant={showColumnDropdown ? "secondary" : "outline"}
                size="sm"
                leftIcon={<Settings2 className="w-4 h-4" />}
                onClick={() => setShowColumnDropdown(!showColumnDropdown)}
              >
                {t("common.columns")}
                <span className="ms-1 text-xs text-[hsl(var(--muted-foreground))]">
                  ({visibleColumnCount})
                </span>
              </Button>
              {showColumnDropdown && (
                <div className="absolute end-0 top-full mt-2 w-56 bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
                    <p className="text-sm font-semibold text-[hsl(var(--foreground))]">
                      {t("common.configureColumns")}
                    </p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                      {t("common.toggleColumnVisibility")}
                    </p>
                  </div>
                  <div className="py-2 max-h-64 overflow-y-auto">
                    {columns.map((col) => (
                      <button
                        key={col.id}
                        onClick={() => onToggleColumn(col.id)}
                        disabled={col.required}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors",
                          col.required
                            ? "opacity-50 cursor-not-allowed"
                            : "hover:bg-[hsl(var(--muted)/0.5)]",
                        )}
                      >
                        <div
                          className={cn(
                            "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all",
                            col.visible
                              ? "bg-[hsl(var(--primary))] border-[hsl(var(--primary))]"
                              : "border-[hsl(var(--border))]",
                          )}
                        >
                          {col.visible && (
                            <Check className="w-3.5 h-3.5 text-white" />
                          )}
                        </div>
                        <span
                          className={cn(
                            "flex-1 text-start",
                            col.visible
                              ? "text-[hsl(var(--foreground))]"
                              : "text-[hsl(var(--muted-foreground))]",
                          )}
                        >
                          {t(col.label)}
                        </span>
                        {col.required && (
                          <span className="text-xs text-[hsl(var(--muted-foreground))]">
                            {t("common.required")}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="px-4 py-3 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
                    <button
                      onClick={onResetColumns}
                      className="text-xs text-[hsl(var(--primary))] hover:text-[hsl(var(--primary)/0.8)] font-medium"
                    >
                      {t("common.resetToDefaults")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Active Filter Badges */}
      {filterBadges.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {filterBadges.map((badge) => (
            <span
              key={badge.key}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] border border-[hsl(var(--border))]"
            >
              {badge.label}
              <button
                type="button"
                onClick={badge.onClear}
                className="hover:opacity-70 transition-opacity"
                aria-label={t("common.clear")}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Expanded Filters */}
      {showFilters && (
        <div className="mt-4 pt-4 border-t border-[hsl(var(--border))] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("common.workflow")}
            </label>
            <select
              value={filter.workflow_id || ""}
              onChange={(e) =>
                onFilterChange("workflow_id", e.target.value || undefined)
              }
              className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
            >
              <option value="">{t("common.allWorkflows")}</option>
              {workflowsData?.data?.map((workflow: Workflow) => (
                <option key={workflow.id} value={workflow.id}>
                  {getLocalizedName(workflow)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("common.state")}
            </label>
            <select
              value={filter.current_state_id || ""}
              onChange={(e) =>
                onFilterChange("current_state_id", e.target.value || undefined)
              }
              disabled={disableStateFilter}
              className={cn(
                "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]",
                disableStateFilter ? "opacity-60 cursor-not-allowed" : "",
              )}
            >
              <option value="">{t("common.allStates")}</option>
              {filteredStates.map((state: WorkflowState) => (
                <option key={state.id} value={state.id}>
                  {getLocalizedName(state)}
                </option>
              ))}
            </select>
          </div>
          {filter.current_state_id && searchParams && setSearchParams && (
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("incidents.transition")}
              </label>

              <select
                value={
                  filter.converted_to_request
                    ? "__converted_to_request__"
                    : filter.transition_id || ""
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__converted_to_request__") {
                    const params = new URLSearchParams(searchParams);
                    params.delete("transition_id");
                    params.set("converted_to_request", "true");
                    params.set("page", "1");
                    setSearchParams(params);
                  } else {
                    const params = new URLSearchParams(searchParams);
                    params.delete("converted_to_request");
                    params.delete("transition_id");
                    if (val) params.set("transition_id", val);
                    params.set("page", "1");
                    setSearchParams(params);
                  }
                }}
                disabled={isTransitionsLoading}
                className={cn(
                  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]",
                  isTransitionsLoading ? "opacity-60 cursor-not-allowed" : "",
                )}
              >
                {isTransitionsLoading ? (
                  <option>Loading...</option>
                ) : (
                  <>
                    <option value="">{t("incidents.allTransitions")}</option>
                    {availableTransitions?.data?.map((transition: any) => (
                      <option key={transition.id} value={transition.id}>
                        {getLocalizedName(transition)}
                      </option>
                    ))}
                    <option value="__converted_to_request__">
                      {t("incidents.convertToRequest", "Convert to Request")}
                    </option>
                  </>
                )}
              </select>
            </div>
          )}
          {showAssigneeFilter && (
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.assignee")}
              </label>
              <select
                value={filter.assignee_id || ""}
                onChange={(e) =>
                  onFilterChange("assignee_id", e.target.value || undefined)
                }
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
              >
                <option value="">{t("common.allAssignees")}</option>
                {usersData?.data?.map((user: UserType) => (
                  <option key={user.id} value={user.id}>
                    {user.first_name
                      ? `${user.first_name} ${user.last_name || ""}`
                      : user.username}
                  </option>
                ))}
              </select>
            </div>
          )}
          <MultiTreeSelect
            data={departmentsData?.data || []}
            selectedIds={filter.department_ids || []}
            onSelectionChange={(ids) =>
              onFilterChange("department_ids", ids.length ? ids : undefined)
            }
            label={t("common.department")}
            placeholder={t("common.allDepartments")}
            leafOnly={false}
          />
          <MultiTreeSelect
            data={classificationsData?.data || []}
            selectedIds={filter.classification_ids || []}
            onSelectionChange={(ids) =>
              onFilterChange("classification_ids", ids.length ? ids : undefined)
            }
            label={t("common.classification")}
            placeholder={t("common.allClassifications")}
            leafOnly={false}
          />
          <MultiTreeSelect
            data={locationsData?.data || []}
            selectedIds={filter.location_ids || []}
            onSelectionChange={(ids) =>
              onFilterChange("location_ids", ids.length ? ids : undefined)
            }
            label={
              isNazahaClient
                ? t("nazaha.processingBranch")
                : t("common.location")
            }
            placeholder={
              isNazahaClient
                ? t("nazaha.allProcessingBranches")
                : t("common.allLocations")
            }
            leafOnly={false}
          />
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("common.priority", "Priority")}
            </label>
            <select
              value={filter.priority ?? ""}
              onChange={(e) =>
                onFilterChange(
                  "priority",
                  e.target.value === "" ? undefined : Number(e.target.value),
                )
              }
              className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
            >
              <option value="">
                {t("common.allPriorities", "All Priorities")}
              </option>
              <option value="1">{t("priorities.critical", "Critical")}</option>
              <option value="2">{t("priorities.high", "High")}</option>
              <option value="3">{t("priorities.medium", "Medium")}</option>
              <option value="4">{t("priorities.low", "Low")}</option>
              <option value="5">{t("priorities.veryLow", "Very Low")}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("incidents.fromDate")}
            </label>
            <CalendarDateInput
              type="date"
              value={filter.start_date || ""}
              onChange={(e) =>
                onFilterChange("start_date", e.target.value || undefined)
              }
              className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("incidents.toDate")}
            </label>
            <CalendarDateInput
              type="date"
              value={filter.end_date || ""}
              min={filter.start_date || undefined}
              onChange={(e) =>
                onFilterChange("end_date", e.target.value || undefined)
              }
              className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("common.slaStatus")}
            </label>
            <select
              value={
                filter.sla_breached === undefined
                  ? ""
                  : filter.sla_breached.toString()
              }
              onChange={(e) =>
                onFilterChange(
                  "sla_breached",
                  e.target.value === "" ? undefined : e.target.value === "true",
                )
              }
              disabled={disableSlaFilter}
              className={cn(
                "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]",
                disableSlaFilter && "opacity-60 cursor-not-allowed",
              )}
            >
              <option value="">{t("common.all")}</option>
              <option value="true">{t("common.breached")}</option>
              <option value="false">{t("common.onTrack")}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("common.source")}
            </label>
            <select
              value={filter.source === undefined ? "" : filter.source}
              onChange={(e) => onFilterChange("source", e.target.value)}
              className={cn(
                "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]",
              )}
            >
              <option value="">{t("common.allSources")}</option>
              {sourceOptions?.map((source) => (
                <option value={source.value}>{source.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
              {t("incidents.cooperationStatus", "Cooperation Status")}
            </label>
            <select
              value={filter.cooperation_status || ""}
              onChange={(e) =>
                onFilterChange(
                  "cooperation_status",
                  e.target.value || undefined,
                )
              }
              className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
            >
              <option value="">{t("common.all", "All")}</option>
              <option value="cooperative">
                {t("incidents.cooperationStatus.cooperative", "Cooperative")}
              </option>
              <option value="uncooperative">
                {t(
                  "incidents.cooperationStatus.uncooperative",
                  "Uncooperative",
                )}
              </option>
            </select>
          </div>
          {hasReporterPhonePermission ? (
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.reporterPhone", "Reporter Phone")}
              </label>
              <Input
                value={reporterPhoneInput}
                type="tel"
                onChange={(e) => {
                  const value = e.target.value;
                  setReporterPhoneInput(value);
                  // const telValidation = /^\+?\d+$/;
                  const telValidation = /^\+?\d*$/;
                  if (value && !telValidation.test(value)) {
                    setReporterPhoneError(
                      t("common.invalidPhoneNumber", "invalid phone number"),
                    );
                  } else {
                    setReporterPhoneError("");
                  }
                }}
                placeholder={t("profile.phoneNumber", "Phone number")}
                inputMode="tel"
                className={cn(
                  "w-full px-3 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2",
                  reporterPhoneError
                    ? "border-[hsl(var(--destructive))] focus:border-[hsl(var(--destructive))] focus:ring-[hsl(var(--destructive)/0.2)]"
                    : "border-[hsl(var(--border))] focus:border-[hsl(var(--primary))] focus:ring-[hsl(var(--primary)/0.2)]",
                )}
              />
              {reporterPhoneError && (
                <p className="mt-1 text-xs text-[hsl(var(--destructive))]">
                  {t("users.invalidPhone")}
                </p>
              )}
            </div>
          ) : null}
          {isNazahaClient && hasReporterPhonePermission ? (
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("nazaha.callerNumber", "Caller Number")}
              </label>
              <Input
                value={callerNumberInput}
                type="tel"
                onChange={(e) => {
                  const value = e.target.value;
                  setCallerNumberInput(value);
                  if (value && !/^\+?\d*$/.test(value)) {
                    setCallerNumberError(
                      t("common.invalidPhoneNumber", "invalid phone number"),
                    );
                  } else {
                    setCallerNumberError("");
                  }
                }}
                placeholder={t("nazaha.callerNumber", "Caller Number")}
                inputMode="tel"
                className={cn(
                  "w-full px-3 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2",
                  callerNumberError
                    ? "border-[hsl(var(--destructive))] focus:border-[hsl(var(--destructive))] focus:ring-[hsl(var(--destructive)/0.2)]"
                    : "border-[hsl(var(--border))] focus:border-[hsl(var(--primary))] focus:ring-[hsl(var(--primary)/0.2)]",
                )}
              />
              {callerNumberError && (
                <p className="mt-1 text-xs text-[hsl(var(--destructive))]">
                  {t("users.invalidPhone")}
                </p>
              )}
            </div>
          ) : null}
          {isEPM940 ? (
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("incidents.momraRefNumLabel", "MOMRA Reference Number")}
              </label>
              <Input
                value={momraRefNum}
                onChange={(e) => setMomraRefNum(e.target.value)}
                placeholder={t(
                  "incidents.momraRefNumPlaceholder",
                  "Enter MOMRA reference number",
                )}
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default IncidentFilters;
