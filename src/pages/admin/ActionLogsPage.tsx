/* eslint-disable no-unused-vars */
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
  Download,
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
import { actionLogApi, roleApi } from "../../api/admin";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import type { ActionLog, ActionLogFilter, Role } from "../../types";
import { cn } from "@/lib/utils";
import { loadExcelJS } from "@/utils/loadExcelJS";
import { EmptyState } from "@/components/common/EmptyState";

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

const exportToCSV = (logs: ActionLog[], t: (key: string) => string) => {
  const headers = [
    t("actionLogs.time"),
    t("users.user"),
    // t("auth.username"),
    t("actionLogs.action"),
    t("actionLogs.module"),
    t("common.description"),
    // t("actionLogs.oldValue"),
    // t("actionLogs.newValue"),
    t("common.status"),
    // t("actionLogs.ipAddress"),
  ];

  const rows = logs.map((log) => [
    new Date(log?.created_at).toLocaleString(),
    `${log.user?.first_name || ""} ${log?.user?.last_name || ""}`,
    // log?.user?.username || "",
    log?.action,
    log?.module,
    log?.description,
    // log?.old_value
    //   ? getChangedValues(log.old_value, log.new_value).oldText
    //   : "",
    // log?.new_value
    //   ? getChangedValues(log.old_value, log.new_value).newText
    //   : "",
    log?.status,
    // log?.ip_address,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) =>
      row
        .map((field) => `"${String(field ?? "").replace(/"/g, '""')}"`)
        .join(","),
    )
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `Action_Logs_${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};

const exportToExcel = async (logs: ActionLog[], t: (key: string) => string) => {
  const formattedData = logs.map((log) => ({
    [t("actionLogs.time")]: new Date(log?.created_at).toLocaleString(),
    [t("users.user")]:
      `${log?.user?.first_name || ""} ${log?.user?.last_name || ""}`,
    // [t("auth.username")]: log?.user?.username,
    [t("actionLogs.action")]: log?.action,
    [t("actionLogs.module")]: log?.module,
    [t("common.description")]: log?.description,
    // [t("actionLogs.oldValue")]: log?.old_value
    //   ? getChangedValues(log.old_value, log.new_value).oldText
    //   : "",
    // [t("actionLogs.newValue")]: log?.new_value
    //   ? getChangedValues(log.old_value, log.new_value).newText
    //   : "",
    [t("common.status")]: log?.status,
    // [t("actionLogs.ipAddress")]: log?.ip_address,
  }));

  const workbook = new (await loadExcelJS()).Workbook();
  const worksheet = workbook.addWorksheet(t("reports.dataSources.actionLogs"));

  const headers = Object.keys(formattedData[0] ?? {});

  worksheet.columns = headers.map((header, index) => ({
    header,
    key: header,
    width: [22, 22, 18, 15, 18, 40, 40, 40, 14, 20][index] ?? 20,
  }));

  formattedData.forEach((item) => {
    worksheet.addRow(item);
  });

  const excelBuffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob([excelBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `Action_Logs_${new Date().toISOString().split("T")[0]}.xlsx`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};

export const ActionLogsPage: React.FC = () => {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const [filter, setFilter] = useState<ActionLogFilter>({
    page: 1,
    limit: 20,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [selectedLog, setSelectedLog] = useState<ActionLog | null>(null);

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

  const totalPages = data?.total_pages ?? 1;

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

  const [isExporting, setIsExporting] = useState(false);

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

  const handleExport = async (format: "csv" | "excel") => {
    if (!data?.data || data.data.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const logs = await fetchAllForExport();
      if (format === "csv") {
        exportToCSV(logs, t);
      } else {
        await exportToExcel(logs, t);
      }
    } catch (err) {
      console.error("Export failed:", err);
      toast.error(t("actionLogs.exportFailed"));
    } finally {
      setIsExporting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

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
          {/* {hasPermission(PERMISSIONS.ACTION_LOGS_EXPORT) && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => handleExport("csv")}
            >
              {t("actionLogs.exportCsv")}
            </Button>
          )} */}
          {hasPermission(PERMISSIONS.ACTION_LOGS_EXPORT) && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => handleExport("excel")}
              disabled={isExporting}
            >
              {isExporting
                ? t("common.exporting")
                : t("actionLogs.exportExcel")}
            </Button>
          )}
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
                <input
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
                <input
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
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--primary)/0.1)] rounded-2xl mb-4">
              <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("actionLogs.loadingActionLogs")}
            </p>
          </div>
        ) : data?.data?.length === 0 ? (
          <EmptyState
            bare
            icon={
              <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--muted))] rounded-2xl">
                <Activity className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
              </div>
            }
            title={t("actionLogs.noActionLogsFound")}
            message={
              hasActiveFilters
                ? t("actionLogs.tryAdjustingFilters")
                : t("actionLogs.userActionsWillAppearHere")
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))]">
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("actionLogs.time")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.user")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("actionLogs.action")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("actionLogs.module")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("common.description")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("common.status")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-end">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("actionLogs.actions")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))]">
                  {data?.data?.map((log: ActionLog) => (
                    <tr
                      key={log.id}
                      className="hover:bg-[hsl(var(--muted)/0.5)] transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                          <span
                            dir="ltr"
                            className="text-sm text-[hsl(var(--foreground))] whitespace-nowrap"
                          >
                            {formatDate(log.created_at)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center">
                            <span className="text-[hsl(var(--primary-foreground))] text-xs font-semibold">
                              {log.user?.first_name?.[0] ||
                                log.user?.username?.[0] ||
                                "U"}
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
                      </td>
                      <td className="px-6 py-4">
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
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-[hsl(var(--foreground))] capitalize">
                          {log.module}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-[hsl(var(--foreground))] max-w-xs truncate">
                          {log.description}
                        </p>
                      </td>
                      <td className="px-6 py-4">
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
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="p-2 hover:bg-[hsl(var(--muted))] rounded-lg transition-colors"
                          title={t("users.viewDetails")}
                        >
                          <Eye className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                        </button>
                      </td>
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
                  {((filter.page || 1) - 1) * (filter.limit || 20) + 1}
                </span>{" "}
                {t("common.to")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {Math.min(
                    (filter.page || 1) * (filter.limit || 20),
                    data?.total_items || 0,
                  )}
                </span>{" "}
                {t("common.of")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {data?.total_items || 0}
                </span>{" "}
                {t("actionLogs.logs")}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setFilter({
                      ...filter,
                      page: Math.max(1, (filter.page || 1) - 1),
                    })
                  }
                  disabled={(filter.page || 1) === 1}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    const currentPage = filter.page || 1;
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
                        onClick={() => setFilter({ ...filter, page: pageNum })}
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
                    setFilter({
                      ...filter,
                      page: Math.min(totalPages, (filter.page || 1) + 1),
                    })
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

      {/* Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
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
                    {formatDate(selectedLog.created_at)}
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
            <div className="overflow-y-auto max-h-[calc(90vh-140px)] p-6 space-y-6">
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
                    {selectedLog.user?.first_name && selectedLog.user?.last_name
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
                  selectedLog.old_value && selectedLog.old_value.trim() !== "";
                const hasNewValue =
                  selectedLog.new_value && selectedLog.new_value.trim() !== "";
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
                              if (val === null || val === undefined) return "-";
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
        </div>
      )}
    </div>
  );
};
