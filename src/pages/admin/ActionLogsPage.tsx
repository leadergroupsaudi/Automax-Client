/* eslint-disable no-unused-vars */
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Search,
  RefreshCw,
  Filter,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Globe,
  Calendar,
  X,
  Eye,
  ChevronDown,
  BarChart3,
} from "lucide-react";
import { Button, MultiSelect } from "../../components/ui";
import {
  DataTable,
  type DataTableColumn,
  type SortingState,
} from "../../components/ui/DataTable";
import { actionLogApi, roleApi } from "../../api/admin";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import type { ActionLog, ActionLogFilter, Role } from "../../types";
import { cn } from "@/lib/utils";
import { CalendarDateInput } from "@/components/ui/CalendarDateInput";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const actionColors: Record<string, string> = {
  create: "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]",
  update: "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]",
  delete: "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]",
  login: "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]",
  logout: "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
  view: "bg-[hsl(var(--secondary)/0.1)] text-[hsl(var(--secondary-foreground))]",
  status_change: "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]",
  role_assignment:
    "bg-[hsl(var(--secondary)/0.1)] text-[hsl(var(--secondary-foreground))]",
  department_assignment:
    "bg-[hsl(var(--secondary)/0.1)] text-[hsl(var(--secondary-foreground))]",
  location_assignment:
    "bg-[hsl(var(--secondary)/0.1)] text-[hsl(var(--secondary-foreground))]",
  classification_assignment:
    "bg-[hsl(var(--secondary)/0.1)] text-[hsl(var(--secondary-foreground))]",
};

const statusColors: Record<string, string> = {
  success: "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]",
  failed: "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]",
};

// const formatValue = (val: any) => {
//   if (val === null || val === undefined) return "null";

//   if (Array.isArray(val)) {
//     if (val.length === 0) return "[]";
//     return val.join(", ");
//   }

//   if (typeof val === "object") {
//     return JSON.stringify(val);
//   }

//   return String(val);
// };

// const getChangedValues = (oldValue?: string, newValue?: string) => {
//   try {
//     const oldObj = JSON.parse(oldValue || "{}");
//     const newObj = JSON.parse(newValue || "{}");

//     const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

//     const oldChanges: string[] = [];
//     const newChanges: string[] = [];

//     allKeys.forEach((key) => {
//       const oldVal = oldObj[key];
//       const newVal = newObj[key];

//       if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
//         oldChanges.push(`${key}: ${formatValue(oldVal)}`);
//         newChanges.push(`${key}: ${formatValue(newVal)}`);
//       }
//     });

//     return {
//       oldText: oldChanges.join(", "),
//       newText: newChanges.join(", "),
//     };
//   } catch {
//     return { oldText: "", newText: "" };
//   }
// };

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleString(undefined, { calendar: "gregory" });

export const ActionLogsPage: React.FC = () => {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const { hasPermission } = usePermissions();
  const [filter, setFilter] = useState<ActionLogFilter>({
    page: 1,
    limit: 20,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [selectedLog, setSelectedLog] = useState<ActionLog | null>(null);

  // While the details modal is open, freeze the page behind it. The layout's
  // <main> is the scroll container (not <body>), so lock both.
  useEffect(() => {
    if (!selectedLog) return;
    const main = document.querySelector("main");
    const prevBody = document.body.style.overflow;
    const prevMain = main?.style.overflow;
    document.body.style.overflow = "hidden";
    if (main) main.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedLog(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      if (main) main.style.overflow = prevMain ?? "";
      document.removeEventListener("keydown", onKey);
    };
  }, [selectedLog]);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "action-logs", filter],
    queryFn: () => actionLogApi.list(filter),
  });

  const { data: statsData } = useQuery({
    queryKey: ["admin", "action-logs", "stats"],
    queryFn: () => actionLogApi.getStats(),
    enabled: showStats,
  });

  const { data: filterOptionsData } = useQuery({
    queryKey: ["admin", "action-logs", "filter-options"],
    queryFn: () => actionLogApi.getFilterOptions(),
  });

  const { data: rolesData } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => roleApi.list(),
  });

  const roles: Role[] = rolesData?.data || [];

  const clearFilters = () => {
    setFilter({ page: 1, limit: 20 });
  };

  const hasActiveFilters = Boolean(
    filter.action ||
    filter.role_ids?.length ||
    filter.module ||
    filter.status ||
    filter.search ||
    filter.start_date ||
    filter.end_date ||
    filter.sort,
  );

  // const handleExport = async (format: 'csv' | 'excel') => {
  //   try {
  //     const blob = await actionLogApi.export(filter, format);

  //     // Create download link
  //     const url = window.URL.createObjectURL(blob);
  //     const link = document.createElement('a');
  //     link.href = url;
  //     link.setAttribute('download', `audit_logs_${new Date().toISOString().split('T')[0]}.${format === 'csv' ? 'csv' : 'xlsx'}`);
  //     document.body.appendChild(link);
  //     link.click();
  //     link.remove();
  //     window.URL.revokeObjectURL(url);
  //   } catch (error) {
  //     console.error('Export failed:', error);
  //     // You could show an error toast here
  //   }
  // };

  // Export every log matching the current filters/sort — not just the page
  // on screen. The API caps a page at 100 rows, so fetch all pages (a few
  // at a time) and keep them in order.
  const fetchAllForExport = async (): Promise<ActionLog[]> => {
    const PAGE_SIZE = 100;
    const CONCURRENCY = 6;
    const base: ActionLogFilter = { ...filter, limit: PAGE_SIZE };
    const first = await actionLogApi.list({ ...base, page: 1 });
    const pages: ActionLog[][] = [first.data ?? []];
    const totalPages = first.total_pages ?? 1;
    for (let start = 2; start <= totalPages; start += CONCURRENCY) {
      const batch = Array.from(
        { length: Math.min(CONCURRENCY, totalPages - start + 1) },
        (_, i) => start + i,
      );
      const results = await Promise.all(
        batch.map((page) => actionLogApi.list({ ...base, page })),
      );
      results.forEach((r, i) => (pages[batch[i] - 1] = r.data ?? []));
    }
    return pages.flat();
  };

  // Saved views store the filters, not the page position.
  const savedFilters = useMemo(() => {
    const { page: _page, limit: _limit, ...rest } = filter;
    return Object.fromEntries(
      Object.entries(rest).filter(
        ([, v]) =>
          v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0),
      ),
    ) as ActionLogFilter;
  }, [filter]);

  // The API sorts by time only; map the Time column to the `sort` param.
  const sorting = useMemo<SortingState | null>(
    () =>
      filter.sort ? { id: "created_at", desc: filter.sort === "desc" } : null,
    [filter.sort],
  );

  const columns = useMemo<DataTableColumn<ActionLog>[]>(
    () => [
      {
        id: "created_at",
        header: t("actionLogs.time"),
        accessor: (log) => log.created_at,
        exportValue: (log) => formatDate(log.created_at),
        sortable: true,
        hideable: false,
        cell: (log) => (
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
            <span
              dir="ltr"
              className="text-sm text-[hsl(var(--foreground))] whitespace-pre"
            >
              {showDate(formatDate(log.created_at), log.created_at, true)}
            </span>
          </div>
        ),
      },
      {
        id: "user",
        header: t("users.user"),
        accessor: (log) =>
          `${log.user?.first_name || ""} ${log.user?.last_name || ""}`,
        cell: (log) => (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center">
              <span className="text-[hsl(var(--primary-foreground))] text-xs font-semibold">
                {log.user?.first_name?.[0] || log.user?.username?.[0] || "U"}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                {log.user?.first_name} {log.user?.last_name}
              </p>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                @{log.user?.username}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "action",
        header: t("actionLogs.action"),
        accessor: (log) => log.action,
        cell: (log) => (
          <span
            className={cn(
              "px-2.5 py-1 text-xs font-semibold rounded-lg capitalize",
              actionColors[log.action] ||
                "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
            )}
          >
            {t(`actionLogs.actionTypes.${log.action}`, {
              defaultValue: log.action,
            })}
          </span>
        ),
      },
      {
        id: "module",
        header: t("actionLogs.module"),
        accessor: (log) => log.module,
        cell: (log) => (
          <span className="text-sm text-[hsl(var(--foreground))] capitalize">
            {log.module}
          </span>
        ),
      },
      {
        id: "description",
        header: t("common.description"),
        accessor: (log) => log.description,
        cell: (log) => (
          <p className="text-sm text-[hsl(var(--foreground))] max-w-xs truncate">
            {log.description}
          </p>
        ),
      },
      {
        id: "status",
        header: t("common.status"),
        accessor: (log) => log.status,
        cell: (log) => (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full",
              statusColors[log.status] ||
                "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
            )}
          >
            {log.status === "success" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            {t(`actionLogs.statuses.${log.status}`, {
              defaultValue: log.status,
            })}
          </span>
        ),
      },
      {
        id: "actions",
        header: t("actionLogs.actions"),
        hideable: false,
        exportable: false,
        align: "end",
        cell: (log) => (
          <button
            onClick={() => setSelectedLog(log)}
            className="p-2 hover:bg-[hsl(var(--muted))] rounded-lg transition-colors"
            title={t("users.viewDetails")}
          >
            <Eye className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
          </button>
        ),
      },
    ],
    [t, showDate],
  );

  if (error) {
    return (
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[hsl(var(--destructive)/0.1)] rounded-2xl flex items-center justify-center mb-4">
            <XCircle className="w-8 h-8 text-[hsl(var(--destructive))]" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("actionLogs.failedToLoadActionLogs")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6 text-center max-w-sm">
            {t("actionLogs.thereWasAnErrorLoadingTheAction")}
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
            <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
              <Activity className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("reports.dataSources.actionLogs")}
            </h1>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {t("actionLogs.trackAndMonitorAllUserActionsIn")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<BarChart3 className="w-4 h-4" />}
            onClick={() => setShowStats(!showStats)}
          >
            {showStats ? t("actionLogs.hideStats") : t("actionLogs.showStats")}
          </Button>
        </div>
      </div>

      {/* Stats Panel */}
      {showStats && statsData?.data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
                <Activity className="w-5 h-5 text-[hsl(var(--primary))]" />
              </div>
              <div>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("actionLogs.totalActions")}
                </p>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {statsData.data.total_actions.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[hsl(var(--accent)/0.1)]">
                <Calendar className="w-5 h-5 text-[hsl(var(--accent-foreground))]" />
              </div>
              <div>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("actionLogs.todaySActions")}
                </p>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {statsData.data.today_actions.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[hsl(var(--success)/0.1)]">
                <CheckCircle2 className="w-5 h-5 text-[hsl(var(--success))]" />
              </div>
              <div>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("actionLogs.successRate")}
                </p>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {statsData.data.success_rate.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[hsl(var(--secondary)/0.1)]">
                <BarChart3 className="w-5 h-5 text-[hsl(var(--secondary-foreground))]" />
              </div>
              <div>
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("actionLogs.modules")}
                </p>
                <p className="text-2xl font-bold text-[hsl(var(--foreground))]">
                  {Object.keys(statsData.data.actions_by_module).length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
              <input
                type="text"
                placeholder={t("actionLogs.searchByDescriptionOrIpAddress")}
                value={filter.search || ""}
                onChange={(e) =>
                  setFilter({ ...filter, search: e.target.value, page: 1 })
                }
                className="w-full pl-12 pr-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={showFilters ? "default" : "outline"}
                size="sm"
                leftIcon={<Filter className="w-4 h-4" />}
                onClick={() => setShowFilters(!showFilters)}
              >
                {t("common.filters")}
                {hasActiveFilters && (
                  <span className="ml-1 px-1.5 py-0.5 text-xs bg-[hsl(var(--primary-foreground))] text-[hsl(var(--primary))] rounded-full">
                    !
                  </span>
                )}
              </Button>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  {t("common.clear")}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => refetch()}
                isLoading={isFetching}
                leftIcon={
                  !isFetching ? <RefreshCw className="w-4 h-4" /> : undefined
                }
              >
                {t("common.refresh")}
              </Button>
            </div>
          </div>

          {/* Expanded Filters */}
          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[hsl(var(--border))]">
              {/* Module Filter */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("actionLogs.module")}
                </label>
                <div className="relative">
                  <select
                    value={filter.module || ""}
                    onChange={(e) =>
                      setFilter({ ...filter, module: e.target.value, page: 1 })
                    }
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] appearance-none"
                  >
                    <option value="">{t("actionLogs.allModules")}</option>
                    {filterOptionsData?.data?.modules?.map((module) => (
                      <option key={module} value={module}>
                        {module}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
                </div>
              </div>

              {/* Action Filter */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("actionLogs.action")}
                </label>
                <div className="relative">
                  <select
                    value={filter.action || ""}
                    onChange={(e) =>
                      setFilter({ ...filter, action: e.target.value, page: 1 })
                    }
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] appearance-none"
                  >
                    <option value="">{t("actionLogs.allActions")}</option>
                    {filterOptionsData?.data?.actions?.map((action) => (
                      <option key={action} value={action}>
                        {action}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
                </div>
              </div>

              {/* Role Filter */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("actionLogs.role")}
                </label>
                <MultiSelect
                  options={roles.map((role) => ({
                    value: role.id,
                    label: role.name,
                  }))}
                  value={filter.role_ids || []}
                  onChange={(roleIds) =>
                    setFilter({ ...filter, role_ids: roleIds, page: 1 })
                  }
                  placeholder={t("actionLogs.allRoles")}
                  searchable
                  showSelectAll
                  showFooter
                  maxTagCount={1}
                  size="sm"
                />
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.status")}
                </label>
                <div className="relative">
                  <select
                    value={filter.status || ""}
                    onChange={(e) =>
                      setFilter({ ...filter, status: e.target.value, page: 1 })
                    }
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] appearance-none"
                  >
                    <option value="">
                      {t("goals.detail.evidence.allStatuses")}
                    </option>
                    <option value="success">{t("common.success")}</option>
                    <option value="failed">{t("common.failed")}</option>
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
                </div>
              </div>

              {/* Start Date */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("goals.create.fields.startDate")}
                </label>
                <CalendarDateInput
                  type="date"
                  value={filter.start_date || ""}
                  onChange={(e) =>
                    setFilter({
                      ...filter,
                      start_date: e.target.value,
                      sort: e.target.value ? "asc" : filter.sort,
                      page: 1,
                    })
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                />
              </div>

              {/* End Date */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("actionLogs.endDate")}
                </label>
                <CalendarDateInput
                  type="date"
                  value={filter.end_date || ""}
                  onChange={(e) =>
                    setFilter({ ...filter, end_date: e.target.value, page: 1 })
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                />
              </div>

              {/* Sort Order */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("common.sort")}
                </label>
                <div className="relative">
                  <select
                    value={filter.sort || "desc"}
                    onChange={(e) =>
                      setFilter({
                        ...filter,
                        sort: e.target.value as "asc" | "desc",
                        page: 1,
                      })
                    }
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] appearance-none"
                  >
                    <option value="desc">{t("common.newest")}</option>
                    <option value="asc">{t("common.oldest")}</option>
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Logs Table */}
      <DataTable<ActionLog, ActionLogFilter>
        data={data?.data}
        columns={columns}
        isLoading={isLoading}
        isFetching={isFetching}
        caption={t("reports.dataSources.actionLogs")}
        sorting={sorting}
        onSortingChange={(s) =>
          setFilter((f) => ({
            ...f,
            sort: s ? (s.desc ? "desc" : "asc") : undefined,
            page: 1,
          }))
        }
        manualSorting
        pagination={{
          page: filter.page || 1,
          pageSize: filter.limit || 20,
          totalItems: data?.total_items ?? 0,
          onPageChange: (page) => setFilter((f) => ({ ...f, page })),
          onPageSizeChange: (limit) =>
            setFilter((f) => ({ ...f, limit, page: 1 })),
          pageSizeOptions: [10, 20, 50, 100],
        }}
        savedViews={{
          storageKey: "actionLogs.savedViews",
          filters: savedFilters,
          onApplyFilters: (f) =>
            setFilter((prev) => ({ ...f, page: 1, limit: prev.limit })),
        }}
        export={
          hasPermission(PERMISSIONS.ACTION_LOGS_EXPORT)
            ? {
                fileName: "Action_Logs",
                formats: ["xlsx"],
                fetchAllRows: fetchAllForExport,
              }
            : undefined
        }
        emptyState={{
          icon: <Activity className="w-6 h-6" />,
          title: t("actionLogs.noActionLogsFound"),
          description: hasActiveFilters
            ? t("actionLogs.tryAdjustingFilters")
            : t("actionLogs.userActionsWillAppearHere"),
        }}
      />

      {/* Detail Modal */}
      {selectedLog &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4 overscroll-contain"
          >
            <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                    <Activity className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                      {t("actionLogs.actionLogDetails")}
                    </h3>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      {showDate(
                        formatDate(selectedLog.created_at),
                        selectedLog.created_at,
                        true,
                      )}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="overflow-y-auto overscroll-contain max-h-[calc(90vh-140px)] p-6 space-y-6">
                {/* User Info - Who performed the action */}
                <div className="flex items-center gap-4 p-4 bg-[hsl(var(--muted)/0.5)] rounded-xl border border-[hsl(var(--border))]">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center shadow-lg">
                    <User className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("actionLogs.actionPerformedBy")}
                    </p>
                    <p className="font-semibold text-[hsl(var(--foreground))] text-lg">
                      {selectedLog.user?.first_name &&
                      selectedLog.user?.last_name
                        ? `${selectedLog.user.first_name} ${selectedLog.user.last_name}`
                        : selectedLog.user?.username || t("users.unknownUser")}
                    </p>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        {selectedLog.user?.email || t("common.notAvailable")}
                      </p>
                      {selectedLog.user?.username && (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                          {/* {selectedLog.user.username} */}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Details */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("actionLogs.action")}
                    </p>
                    <span
                      className={cn(
                        "px-3 py-1.5 text-sm font-semibold rounded-lg capitalize inline-block",
                        actionColors[selectedLog.action] ||
                          "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                      )}
                    >
                      {t(`actionLogs.actionTypes.${selectedLog.action}`, {
                        defaultValue: selectedLog.action,
                      })}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("common.status")}
                    </p>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-full",
                        statusColors[selectedLog.status] ||
                          "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                      )}
                    >
                      {selectedLog.status === "success" ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      {t(`actionLogs.statuses.${selectedLog.status}`, {
                        defaultValue: selectedLog.status,
                      })}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("actionLogs.module")}
                    </p>
                    <p className="text-sm text-[hsl(var(--foreground))] capitalize">
                      {selectedLog.module}
                    </p>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                    {t("common.description")}
                  </p>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {selectedLog.description}
                  </p>
                </div>

                {/* Resource ID */}
                {selectedLog.resource_id && (
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("actionLogs.resourceId")}
                    </p>
                    <p className="text-sm text-[hsl(var(--foreground))] font-mono bg-[hsl(var(--muted))] px-3 py-2 rounded-lg">
                      {selectedLog.resource_id}
                    </p>
                  </div>
                )}

                {/* IP & User Agent */}
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Globe className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                      <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
                        {t("actionLogs.ipAddress")}
                      </p>
                    </div>
                    <p className="text-sm text-[hsl(var(--foreground))] font-mono">
                      {selectedLog.ip_address}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("users.userAgent")}
                    </p>
                    <p className="text-sm text-[hsl(var(--foreground))] text-wrap break-all bg-[hsl(var(--muted)/0.5)] px-3 py-2 rounded-lg">
                      {selectedLog.user_agent}
                    </p>
                  </div>
                </div>

                {/* Error Message */}
                {selectedLog.error_msg && (
                  <div>
                    <p className="text-xs font-medium text-[hsl(var(--destructive))] mb-1">
                      {t("actionLogs.errorMessage")}
                    </p>
                    <p className="text-sm text-[hsl(var(--destructive))] bg-[hsl(var(--destructive)/0.1)] px-3 py-2 rounded-lg">
                      {selectedLog.error_msg}
                    </p>
                  </div>
                )}

                {/* Old/New Values - Diff View */}
                {(() => {
                  const hasOldValue =
                    selectedLog.old_value &&
                    selectedLog.old_value.trim() !== "";
                  const hasNewValue =
                    selectedLog.new_value &&
                    selectedLog.new_value.trim() !== "";
                  const shouldShowChanges = hasOldValue || hasNewValue;

                  if (!shouldShowChanges) {
                    return null;
                  }

                  return (
                    <div>
                      <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] mb-2">
                        {t("actionLogs.changes")}
                      </p>
                      <div className="bg-[hsl(var(--muted)/0.5)] rounded-xl border border-[hsl(var(--border))] overflow-hidden">
                        <div className="grid grid-cols-3 gap-0 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-4 py-2">
                          <div className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">
                            {t("actionLogs.field")}
                          </div>
                          <div className="text-xs font-semibold text-[hsl(var(--destructive))]">
                            {t("goals.metricImport.detail.itemsTable.oldValue")}
                          </div>
                          <div className="text-xs font-semibold text-[hsl(var(--success))]">
                            {t("goals.metricImport.detail.itemsTable.newValue")}
                          </div>
                        </div>
                        <div className="divide-y divide-[hsl(var(--border))]">
                          {(() => {
                            try {
                              // Parse old and new values, handling empty/null cases
                              const oldData =
                                selectedLog.old_value &&
                                selectedLog.old_value.trim() !== ""
                                  ? JSON.parse(selectedLog.old_value)
                                  : {};
                              const newData =
                                selectedLog.new_value &&
                                selectedLog.new_value.trim() !== ""
                                  ? JSON.parse(selectedLog.new_value)
                                  : {};

                              const allKeys = new Set([
                                ...Object.keys(oldData),
                                ...Object.keys(newData),
                              ]);

                              // Debug log for troubleshooting
                              console.log("Action Log Debug:", {
                                action: selectedLog.action,
                                module: selectedLog.module,
                                old_value_raw: selectedLog.old_value,
                                new_value_raw: selectedLog.new_value,
                                oldData,
                                newData,
                                keys: Array.from(allKeys),
                              });

                              const rows: React.ReactNode[] = [];

                              // Helper to format values nicely
                              const formatValue = (val: any) => {
                                if (val === null || val === undefined)
                                  return "-";
                                if (typeof val === "boolean")
                                  return val ? t("common.yes") : t("common.no");
                                if (typeof val === "number")
                                  return val.toString();
                                if (Array.isArray(val)) {
                                  // Handle arrays of objects (classifications, locations, roles, etc.)
                                  if (val.length === 0) return "-";
                                  const formatted = val.map((item: any) => {
                                    if (typeof item === "string") return item;
                                    if (typeof item === "number")
                                      return item.toString();
                                    // Extract name from objects
                                    return (
                                      item?.name ||
                                      item?.code ||
                                      item?.id ||
                                      JSON.stringify(item)
                                    );
                                  });
                                  return formatted.join(", ");
                                }
                                if (typeof val === "object") {
                                  // Handle single objects
                                  return (
                                    val?.name ||
                                    val?.code ||
                                    val?.id ||
                                    JSON.stringify(val)
                                  );
                                }
                                return String(val);
                              };

                              allKeys.forEach((key) => {
                                const oldValue = oldData[key];
                                const newValue = newData[key];

                                console.log(`Field ${key}:`, {
                                  oldValue,
                                  newValue,
                                  oldStr: JSON.stringify(oldValue),
                                  newStr: JSON.stringify(newValue),
                                  hasChanged:
                                    JSON.stringify(oldValue) !==
                                    JSON.stringify(newValue),
                                });

                                const hasChanged =
                                  JSON.stringify(oldValue) !==
                                  JSON.stringify(newValue);

                                if (!hasChanged) return;

                                rows.push(
                                  <div
                                    key={key}
                                    className="grid grid-cols-3 gap-0 px-4 py-2 hover:bg-[hsl(var(--muted)/0.5)] transition-colors"
                                  >
                                    <div className="text-sm font-medium text-[hsl(var(--foreground))] capitalize">
                                      {key.replace(/_/g, " ")}
                                    </div>
                                    <div className="text-sm text-[hsl(var(--destructive))] font-mono break-words">
                                      {formatValue(oldValue)}
                                    </div>
                                    <div className="text-sm text-[hsl(var(--success))] font-mono break-words">
                                      {formatValue(newValue)}
                                    </div>
                                  </div>,
                                );
                              });

                              return rows.length > 0 ? (
                                rows
                              ) : (
                                <div className="px-4 py-3 text-sm text-[hsl(var(--muted-foreground))] text-center">
                                  {t("actionLogs.noChangesDetected")}
                                </div>
                              );
                            } catch {
                              return (
                                <div className="px-4 py-3 text-sm text-[hsl(var(--muted-foreground))]">
                                  {t("actionLogs.unableToParseChangeData")}
                                </div>
                              );
                            }
                          })()}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
                <Button variant="ghost" onClick={() => setSelectedLog(null)}>
                  {t("common.close")}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
