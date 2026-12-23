import React, { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  Filter,
  Calendar,
  User,
  Building2,
  Settings2,
  Check,
  HelpCircle,
  ExternalLink,
  Plus,
} from "lucide-react";
import { Button } from "../../components/ui";
import { MultiTreeSelect } from "../../components/ui/MultiTreeSelect";
import CallablePhone from "../../components/common/CallablePhone";
import {
  workflowApi,
  userApi,
  departmentApi,
  classificationApi,
  locationApi,
  incidentApi,
} from "../../api/admin";
import type {
  Incident,
  IncidentFilter,
  Workflow,
  User as UserType,
  WorkflowState,
} from "../../types";
import { cn, getLocalizedName } from "@/lib/utils";
import { CreateQueryModal } from "@/components/queries/CreateQueryModal";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import { useAuthStore } from "@/stores/authStore";
import { SatisfactionBadge } from "@/components/common/SatisfactionBadge";

// Column configuration

type ColumnId =
  | "query"
  | "source"
  | "created_by"
  | "source_incident"
  | "state"
  | "assignee"
  | "department"
  | "created_at"
  | "evaluation"
  | "actions";
interface ColumnConfig {
  id: ColumnId;
  label: string;
  visible: boolean;
  required?: boolean;
}

const COLUMN_STORAGE_KEY = "query_columns_config";

interface QueriesPageProps {
  listType?: "assigned" | "created";
}

export const QueriesPage: React.FC<QueriesPageProps> = ({ listType }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState<IncidentFilter>({
    page: 1,
    limit: 10,
    record_type: "query",
  });
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const defaultColumns = useMemo<ColumnConfig[]>(
    () => [
      { id: "query", label: t("queries.query"), visible: true, required: true },
      { id: "source", label: t("queries.source"), visible: true },
      { id: "created_by", label: t("queries.createdBy"), visible: true },
      {
        id: "source_incident",
        label: t("queries.sourceIncident"),
        visible: true,
      },
      { id: "state", label: t("common.state"), visible: true },
      { id: "assignee", label: t("common.assignee"), visible: true },
      { id: "department", label: t("common.department"), visible: false },
      { id: "created_at", label: t("common.created"), visible: true },
      { id: "evaluation", label: t("queries.evaluations"), visible: false },
      {
        id: "actions",
        label: t("common.actions"),
        visible: true,
        required: true,
      },
    ],
    [t],
  );

  const sourceTranslationKeys: Record<string, string> = {
    phone: "channels.phone",
    email: "channels.email",
    web: "channels.web",
    mobile: "queries.mobile",
    in_person: "channels.inPerson",
    Chatbot: "channels.chatbot",
  };

  const loadColumnsFromStorage = (): ColumnConfig[] => {
    try {
      const stored = localStorage.getItem(COLUMN_STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored) as ColumnConfig[];

        return defaultColumns.map((def) => {
          const storedCol = parsed.find((col) => col.id === def.id);

          return storedCol ? { ...def, visible: storedCol.visible } : def;
        });
      }
    } catch {
      // Ignore parse errors
    }

    return defaultColumns;
  };

  const [columns, setColumns] = useState<ColumnConfig[]>(
    loadColumnsFromStorage,
  );
  const [showColumnConfig, setShowColumnConfig] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const columnConfigRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();

  const canCreateQuery =
    isSuperAdmin || hasPermission(PERMISSIONS.QUERIES_CREATE);
  const canViewAllQueries =
    isSuperAdmin ||
    hasPermission(PERMISSIONS.QUERIES_VIEW_ALL) ||
    hasPermission(PERMISSIONS.INCIDENTS_VIEW_DEPARTMENT_ONLY);

  // Get status from URL - users with view permission can access if status filter is applied
  const urlStatusParam = searchParams.get("status");
  const hasUrlFilter = !!urlStatusParam;
  const isScopedList = !!listType;
  const pageTitle =
    listType === "assigned"
      ? t("queries.assignedToMe")
      : listType === "created"
        ? t("queries.createdByMe")
        : t("queries.title");
  const pageDescription =
    listType === "assigned"
      ? t("queries.assignedToMeDesc")
      : listType === "created"
        ? t("queries.createdByMeDesc")
        : t("queries.subtitle");

  // Redirect if user doesn't have view_all permission AND no status filter is applied
  // useEffect(() => {
  //   if (!canViewAllQueries && !hasUrlFilter && !isScopedList) {
  //     if (canCreateQuery) {
  //       navigate("/queries/my-created", { replace: true });
  //     }
  //   }
  // }, [
  //   canViewAllQueries,
  //   canCreateQuery,
  //   hasUrlFilter,
  //   isScopedList,
  //   navigate,
  // ]);

  useEffect(() => {
    setFilter({
      page: 1,
      limit: 10,
      record_type: "query",
      assignee_id: listType === "assigned" ? user?.id : undefined,
      reporter_id: listType === "created" ? user?.id : undefined,
    });
    setShowFilters(false);
  }, [listType]);

  // Handle click outside column config dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        columnConfigRef.current &&
        !columnConfigRef.current.contains(event.target as Node)
      ) {
        setShowColumnConfig(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Save columns to localStorage when changed
  useEffect(() => {
    localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(columns));
  }, [columns]);

  // Update columns when language changes
  useEffect(() => {
    setColumns((prev) =>
      prev.map((col) => {
        const newDef = defaultColumns.find((d) => d.id === col.id);
        return newDef ? { ...newDef, visible: col.visible } : col;
      }),
    );
  }, [defaultColumns]);

  const toggleColumn = (columnId: string) => {
    setColumns((prev) =>
      prev.map((col) =>
        col.id === columnId && !col.required
          ? { ...col, visible: !col.visible }
          : col,
      ),
    );
  };

  const isColumnVisible = (columnId: ColumnId) => {
    return columns.find((c) => c.id === columnId)?.visible ?? true;
  };

  const visibleColumnCount = columns.filter((c) => c.visible).length;

  // Queries
  const { data: workflowsData } = useQuery({
    queryKey: ["workflows", "query"],
    queryFn: async () => {
      const [queryRes, allRes] = await Promise.all([
        workflowApi.listByRecordType("query", false),
        workflowApi.listByRecordType("all", false),
      ]);
      const combined = [...(queryRes.data || []), ...(allRes.data || [])];
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
  });

  // Get all states from query workflows for filter
  const allStates = useMemo(() => {
    return workflowsData?.data?.flatMap((w: Workflow) => w.states || []) || [];
  }, [workflowsData]);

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
  // Read status from URL and sync with filter
  useEffect(() => {
    const statusParam = searchParams.get("status");

    if (statusParam) {
      if (statusParam !== statusFilter) {
        setStatusFilter(statusParam);
        const matchingState = uniqueStates.find(
          (s: WorkflowState) =>
            s.name.toLowerCase() === statusParam.toLowerCase(),
        );
        if (matchingState && filter.current_state_id !== matchingState.id) {
          setFilter((prev) => ({
            ...prev,
            current_state_id: matchingState.id,
            page: 1,
          }));
        }
      }
    } else {
      if (statusFilter) {
        setStatusFilter(null);
      }
      if (filter.current_state_id !== undefined) {
        setFilter((prev) => ({
          ...prev,
          current_state_id: undefined,
          page: 1,
        }));
      }
    }
  }, [searchParams, uniqueStates]);

  const {
    data: queriesData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [
      "queries",
      { ...filter, ...(canViewAllQueries ? {} : { my_record: user?.id }) },
    ],
    queryFn: () =>
      incidentApi.list({
        ...filter,
        ...(canViewAllQueries ? {} : { my_record: user?.id }),
      }),
    placeholderData: keepPreviousData,
  });

  const { data: usersData } = useQuery({
    queryKey: ["admin", "users", 1, 100],
    queryFn: () => userApi.list(1, 100),
  });

  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });

  const { data: locationsData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });

  const { data: classificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
  });

  const queries = queriesData?.data || [];
  const totalPages = queriesData?.total_pages ?? 1;
  const totalItems = queriesData?.total_items ?? 0;

  const handleFilterChange = (
    key: keyof IncidentFilter,
    value: string | number | boolean | undefined,
  ) => {
    setFilter((prev) => ({
      ...prev,
      [key]: value,
      page: 1,
    }));
  };

  const clearFilters = () => {
    setFilter({
      page: 1,
      limit: 10,
      record_type: "query",
      assignee_id: listType === "assigned" ? user?.id : undefined,
      reporter_id: listType === "created" ? user?.id : undefined,
    });
    setStatusFilter(null);
    setSearchParams({});
  };

  const hasActiveFilters = !!(
    filter.search ||
    filter.workflow_id ||
    filter.current_state_id ||
    (filter.classification_ids && filter.classification_ids.length > 0) ||
    filter.source ||
    filter.assignee_id ||
    (filter.department_ids && filter.department_ids.length > 0)
  );

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (error) {
    return (
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[hsl(var(--destructive)/0.1)] rounded-2xl flex items-center justify-center mb-4">
            <XCircle className="w-8 h-8 text-[hsl(var(--destructive))]" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("queries.failedToLoad")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6 text-center max-w-sm">
            {t("queries.errorLoading")}
          </p>
          <Button
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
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
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-lg bg-primary/10">
              <HelpCircle className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {statusFilter
                ? `${statusFilter} ${t("queries.title")}`
                : pageTitle}
            </h1>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {statusFilter
              ? `${t("queries.showingStatus")}: ${statusFilter}`
              : pageDescription}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            isLoading={isFetching}
            leftIcon={
              !isFetching ? <RefreshCw className="w-4 h-4" /> : undefined
            }
          >
            {t("common.refresh")}
          </Button>
          {canCreateQuery && (
            <Button
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setShowCreateModal(true)}
            >
              {t("queries.createQuery")}
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
            <input
              type="text"
              placeholder={t("queries.searchPlaceholder")}
              value={filter.search || ""}
              onChange={(e) =>
                handleFilterChange("search", e.target.value || undefined)
              }
              className="w-full pl-12 pr-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-[hsl(var(--background))] transition-all text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
            />
          </div>
          <div className="flex items-center gap-2">
            {!isScopedList && (
              <Button
                variant={showFilters ? "secondary" : "outline"}
                size="sm"
                leftIcon={<Filter className="w-4 h-4" />}
                onClick={() => setShowFilters(!showFilters)}
              >
                {t("common.filters")}
                {hasActiveFilters && (
                  <span className="ml-1 w-2 h-2 rounded-full bg-primary" />
                )}
              </Button>
            )}
            {hasActiveFilters && canViewAllQueries && !isScopedList && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t("common.clear")}
              </Button>
            )}
            {/* Column Configuration */}
            <div className="relative" ref={columnConfigRef}>
              <Button
                variant={showColumnConfig ? "secondary" : "outline"}
                size="sm"
                leftIcon={<Settings2 className="w-4 h-4" />}
                onClick={() => setShowColumnConfig(!showColumnConfig)}
              >
                {t("common.columns")}
                <span className="ml-1 text-xs text-[hsl(var(--muted-foreground))]">
                  ({visibleColumnCount})
                </span>
              </Button>
              {showColumnConfig && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-xl z-50 overflow-hidden">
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
                        onClick={() => toggleColumn(col.id)}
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
                              ? "bg-primary border-primary"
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
                          {col.label}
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
                      onClick={() => setColumns(defaultColumns)}
                      className="text-xs text-primary hover:text-primary/90 font-medium"
                    >
                      {t("common.resetToDefaults")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expanded Filters */}
        {showFilters && !isScopedList && (
          <div className="mt-4 pt-4 border-t border-[hsl(var(--border))] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.workflow")}
              </label>
              <select
                value={filter.workflow_id || ""}
                onChange={(e) =>
                  handleFilterChange("workflow_id", e.target.value || undefined)
                }
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
                  handleFilterChange(
                    "current_state_id",
                    e.target.value || undefined,
                  )
                }
                disabled={!canViewAllQueries && hasUrlFilter}
                className={cn(
                  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary",
                  !canViewAllQueries &&
                    hasUrlFilter &&
                    "opacity-60 cursor-not-allowed",
                )}
              >
                <option value="">{t("common.allStates")}</option>
                {uniqueStates.map((state: WorkflowState) => (
                  <option key={state.id} value={state.id}>
                    {getLocalizedName(state)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.source")}
              </label>
              <select
                value={filter.source || ""}
                onChange={(e) =>
                  handleFilterChange("source", e.target.value || undefined)
                }
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">{t("common.allChannels")}</option>
                <option value="phone">{t("channels.phone")}</option>
                <option value="email">{t("channels.email")}</option>
                <option value="web">{t("channels.web")}</option>
                <option value="mobile">{t("channels.mobile")}</option>
                <option value="in_person">{t("channels.inPerson")}</option>
                <option value="Chatbot">{t("channels.chatbot")}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.assignee")}
              </label>
              <select
                value={filter.assignee_id || ""}
                onChange={(e) =>
                  handleFilterChange("assignee_id", e.target.value || undefined)
                }
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
            <MultiTreeSelect
              data={departmentsData?.data || []}
              selectedIds={filter.department_ids || []}
              onSelectionChange={(ids) =>
                setFilter((prev) => ({
                  ...prev,
                  department_ids: ids.length ? ids : undefined,
                  page: 1,
                }))
              }
              label={t("common.department")}
              placeholder={t("common.allDepartments")}
              leafOnly
            />
            <MultiTreeSelect
              data={classificationsData?.data || []}
              selectedIds={filter.classification_ids || []}
              onSelectionChange={(ids) =>
                setFilter((prev) => ({
                  ...prev,
                  classification_ids: ids.length ? ids : undefined,
                  page: 1,
                }))
              }
              label={t("common.classification")}
              placeholder={t("common.allClassifications")}
              leafOnly
            />
            <MultiTreeSelect
              data={locationsData?.data || []}
              selectedIds={filter.location_ids || []}
              onSelectionChange={(ids) =>
                setFilter((prev) => ({
                  ...prev,
                  location_ids: ids.length ? ids : undefined,
                  page: 1,
                }))
              }
              label={t("common.location")}
              placeholder={t("common.allLocations")}
              leafOnly
            />
            <div>
              <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                {t("common.priority")}
              </label>
              <select
                value={filter.priority ?? ""}
                onChange={(e) =>
                  handleFilterChange(
                    "priority",
                    e.target.value === "" ? undefined : Number(e.target.value),
                  )
                }
                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
              >
                <option value="">{t("common.allPriorities")}</option>
                <option value="1">{t("priorities.critical")}</option>
                <option value="2">{t("priorities.high")}</option>
                <option value="3">{t("priorities.medium")}</option>
                <option value="4">{t("priorities.low")}</option>
                <option value="5">{t("priorities.veryLow")}</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Queries Table */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-primary/10 rounded-2xl mb-4">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("queries.loading")}
            </p>
          </div>
        ) : queries.length === 0 ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--muted))] rounded-2xl mb-4">
              <HelpCircle className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("queries.noQueriesFound")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))] mb-6">
              {hasActiveFilters
                ? t("queries.tryAdjustingFilters")
                : t("queries.noQueriesYet")}
            </p>
            {hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                {t("common.clearFilters")}
              </Button>
            ) : canCreateQuery ? (
              <Button
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => setShowCreateModal(true)}
                className="bg-linear-to-r from-primary/90 to-accent/90 hover:from-primary hover:to-accent"
              >
                {t("queries.createFirstQuery")}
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
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))]">
                    {isColumnVisible("query") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("queries.query")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("source") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.source")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("created_by") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("queries.createdBy")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("source_incident") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("queries.sourceIncident")}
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
                    {isColumnVisible("created_at") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.created")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("evaluation") && (
                      <th className="px-6 py-4 text-start">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("queries.evaluations")}
                        </span>
                      </th>
                    )}
                    {isColumnVisible("actions") && (
                      <th className="px-6 py-4 text-end">
                        <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {t("common.actions")}
                        </span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))]">
                  {queries.map((query: Incident) => (
                    <tr
                      key={query.id}
                      className="hover:bg-[hsl(var(--muted)/0.5)] transition-colors cursor-pointer"
                      onClick={() => navigate(`/queries/${query.id}`)}
                    >
                      {isColumnVisible("query") && (
                        <td className="px-6 py-4">
                          <div className="max-w-xs">
                            <p className="text-xs font-medium text-primary mb-0.5">
                              {query.incident_number}
                            </p>
                            <p className="text-sm font-semibold text-[hsl(var(--foreground))] truncate">
                              {query.title}
                            </p>
                          </div>
                        </td>
                      )}
                      {isColumnVisible("source") && (
                        <td className="px-6 py-4">
                          {query.source ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary capitalize">
                              {t(
                                sourceTranslationKeys[query.source] ||
                                  query.source,
                              )}
                            </span>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                        </td>
                      )}
                      {isColumnVisible("created_by") && (
                        <td className="px-6 py-4 ">
                          {query.reporter ? (
                            <div>
                              <p className="text-sm font-medium text-[hsl(var(--foreground))] whitespace-nowrap">
                                {query.reporter.first_name}{" "}
                                {query.reporter.last_name}
                              </p>
                              {query.reporter.phone && (
                                <p className="mt-0.5">
                                  <CallablePhone
                                    number={query.reporter.phone}
                                    className="text-xs"
                                  />
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                        </td>
                      )}
                      {isColumnVisible("source_incident") && (
                        <td className="px-6 py-4">
                          {query.source_incident ? (
                            <Link
                              to={`/incidents/${query.source_incident_id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              {query.source_incident.incident_number}
                            </Link>
                          ) : query.source_incident_id ? (
                            <Link
                              to={`/incidents/${query.source_incident_id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              {t("queries.viewSource")}
                            </Link>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                        </td>
                      )}
                      {isColumnVisible("state") && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          {query.current_state ? (
                            <span
                              className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                              style={{
                                backgroundColor: query.current_state.color
                                  ? `${query.current_state.color}20`
                                  : "hsl(var(--muted))",
                                color:
                                  query.current_state.color ||
                                  "hsl(var(--foreground))",
                              }}
                            >
                              {getLocalizedName(query.current_state)}
                            </span>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                          <SatisfactionBadge
                            flag={query.satisfaction_flag}
                            className="mt-1 flex"
                          />
                        </td>
                      )}
                      {isColumnVisible("assignee") && (
                        <td className="px-6 py-4">
                          {query.assignee ? (
                            <div className="flex items-center gap-2">
                              {query.assignee.avatar ? (
                                <img
                                  src={query.assignee.avatar}
                                  alt={query.assignee.username}
                                  className="w-6 h-6 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-6 h-6 rounded-full bg-linear-to-br from-primary to-accent flex items-center justify-center">
                                  <span className="text-white text-xs font-semibold">
                                    {query.assignee.first_name?.[0] ||
                                      query.assignee.username[0]}
                                  </span>
                                </div>
                              )}
                              <span className="text-sm text-[hsl(var(--foreground))]">
                                {query.assignee.first_name ||
                                  query.assignee.username}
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
                          {query.department ? (
                            <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                              <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                              {query.department.name}
                            </div>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                        </td>
                      )}
                      {isColumnVisible("created_at") && (
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))] whitespace-nowrap">
                            <Calendar className="w-4 h-4 text-[hsl(var(--muted-foreground))] " />
                            {formatDate(query.created_at)}
                          </div>
                        </td>
                      )}
                      {isColumnVisible("evaluation") && (
                        <td className="px-6 py-4">
                          {query.current_state?.state_type === "terminal" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-green-500/10 text-green-600">
                              <CheckCircle2 className="w-3 h-3" />
                              {query.evaluation_count || 0}
                            </span>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              -
                            </span>
                          )}
                        </td>
                      )}
                      {isColumnVisible("actions") && (
                        <td className="px-6 py-4 text-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Eye className="w-4 h-4" />}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/queries/${query.id}`);
                            }}
                          >
                            {t("common.view")}
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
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
                {t("queries.queries")}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page || 1) - 1),
                    }))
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
                        onClick={() =>
                          setFilter((prev) => ({ ...prev, page: pageNum }))
                        }
                        className={cn(
                          "w-10 h-10 rounded-lg text-sm font-semibold transition-all",
                          currentPage === pageNum
                            ? "bg-linear-to-br from-primary to-accent text-white shadow-lg shadow-primary/30"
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
                    setFilter((prev) => ({
                      ...prev,
                      page: Math.min(totalPages, (prev.page || 1) + 1),
                    }))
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

      {/* Create Query Modal */}
      <CreateQueryModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => {
          setShowCreateModal(false);
          refetch();
        }}
      />
    </div>
  );
};
