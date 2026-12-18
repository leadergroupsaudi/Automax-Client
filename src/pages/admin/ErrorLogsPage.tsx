import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertOctagon,
  ChevronDown,
  Filter,
  Inbox,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "../../components/ui";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import { errorLogApi } from "../../api/errorLogs";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import {
  FormatDateTime,
  MODULES,
  SEVERITIES,
  SeverityColors,
  STATUSES,
  StatusColors,
} from "../../constants/errorLog";
import type { ErrorLog, ErrorLogFilter } from "../../types";
import { CalendarDateInput } from "../../components/ui/CalendarDateInput";
import { useCalendarDate } from "../../hooks/useCalendarDate";

const PAGE_LIMIT = 20;

const inputClass =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]";

export const ErrorLogsPage: React.FC = () => {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  // Allows deep links such as /admin/error-logs?search=ERR-000123 (from a critical alert)
  const [filter, setFilter] = useState<ErrorLogFilter>({
    page: 1,
    limit: PAGE_LIMIT,
    search: new URLSearchParams(window.location.search).get("search") || "",
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["error-logs", filter],
    queryFn: () => errorLogApi.List(filter),
  });

  const { data: usersData } = useQuery({
    queryKey: ["error-log-users"],
    queryFn: () => errorLogApi.Users(),
  });

  const hasActiveFilters = Boolean(
    filter.search ||
    filter.module ||
    filter.severity ||
    filter.status ||
    filter.user_id ||
    filter.start_date ||
    filter.end_date,
  );

  const ClearFilters = () => setFilter({ page: 1, limit: PAGE_LIMIT });

  // Server-side export: the backend applies the same filters to every page.
  const HandleExport = async () => {
    try {
      const blob = await errorLogApi.Export(filter);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `error_logs_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t("errorLogs.exportFailed", "Failed to export error logs"));
    }
  };

  // Saved views store the filters, not the page position.
  const savedFilters = useMemo(() => {
    const { page: _page, limit: _limit, ...rest } = filter;
    return Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined && v !== ""),
    ) as ErrorLogFilter;
  }, [filter]);

  const columns = useMemo<DataTableColumn<ErrorLog>[]>(
    () => [
      {
        id: "error_code",
        header: t("errorLogs.errorId", "Error ID"),
        accessor: (e) => e.error_code,
        hideable: false,
        className: "font-medium text-[hsl(var(--primary))] whitespace-nowrap",
      },
      {
        id: "occurred_at",
        header: t("errorLogs.dateTime", "Date/Time"),
        accessor: (e) => e.occurred_at,
        cell: (e) => (
          <span dir="ltr">
            {showDate(FormatDateTime(e.occurred_at), e.occurred_at, true)}
          </span>
        ),
        className: "whitespace-pre",
      },
      {
        id: "module",
        header: t("errorLogs.module", "Module"),
        accessor: (e) => e.module,
        cell: (e) => t(`errorLogs.modules.${e.module}`, e.module),
      },
      {
        id: "action",
        header: t("errorLogs.action", "Action"),
        accessor: (e) => e.action,
      },
      {
        id: "message",
        header: t("errorLogs.message", "Error Message"),
        accessor: (e) => e.message,
        className: "max-w-xs truncate",
      },
      {
        id: "severity",
        header: t("errorLogs.severity", "Severity"),
        accessor: (e) => e.severity,
        cell: (e) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${SeverityColors[e.severity] || ""}`}
          >
            {t(`errorLogs.severities.${e.severity}`, e.severity)}
          </span>
        ),
      },
      {
        id: "user",
        header: t("errorLogs.user", "User"),
        accessor: (e) => e.user,
      },
      {
        id: "related",
        header: t("errorLogs.relatedRecord", "Related Record"),
        accessor: (e) => e.related_label || e.related_id,
      },
      {
        id: "status",
        header: t("errorLogs.status", "Status"),
        accessor: (e) => e.status,
        cell: (e) => (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${StatusColors[e.status] || ""}`}
          >
            {t(`errorLogs.statuses.${e.status}`, e.status)}
          </span>
        ),
      },
    ],
    [t, showDate],
  );

  const SelectFilter = (
    label: string,
    key: "module" | "severity" | "status",
    options: string[],
    labelPrefix: string,
  ) => (
    <div>
      <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
        {label}
      </label>
      <div className="relative">
        <select
          value={filter[key] || ""}
          onChange={(e) =>
            setFilter({ ...filter, [key]: e.target.value, page: 1 })
          }
          className={`${inputClass} appearance-none`}
        >
          <option value="">{t("errorLogs.all", "All")}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {t(`errorLogs.${labelPrefix}.${o}`, o)}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
              <AlertOctagon className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("errorLogs.title", "Error Log")}
            </h1>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ms-12">
            {t(
              "errorLogs.subtitle",
              "System errors recorded automatically. Review, resolve and export them.",
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Inbox className="w-4 h-4" />}
            onClick={() =>
              navigate("/call-centre/communications?status=failed")
            }
          >
            {t("errorLogs.deliveryFailures", "SMS / Email Delivery Failures")}
          </Button>
        </div>
      </div>

      {/* Search + filters */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute start-4 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
              <input
                type="text"
                placeholder={t(
                  "errorLogs.searchPlaceholder",
                  "Search by Error ID, message, user or related record",
                )}
                value={filter.search || ""}
                onChange={(e) =>
                  setFilter({ ...filter, search: e.target.value, page: 1 })
                }
                className="w-full ps-12 pe-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={showFilters ? "default" : "outline"}
                size="sm"
                leftIcon={<Filter className="w-4 h-4" />}
                onClick={() => setShowFilters(!showFilters)}
              >
                {t("common.filters", "Filters")}
              </Button>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={ClearFilters}>
                  {t("errorLogs.clearFilters", "Clear all filters")}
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
                {t("common.refresh", "Refresh")}
              </Button>
            </div>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 pt-4 border-t border-[hsl(var(--border))]">
              {SelectFilter(
                t("errorLogs.module", "Module"),
                "module",
                MODULES,
                "modules",
              )}
              {SelectFilter(
                t("errorLogs.severity", "Severity"),
                "severity",
                SEVERITIES,
                "severities",
              )}
              {SelectFilter(
                t("errorLogs.status", "Status"),
                "status",
                STATUSES,
                "statuses",
              )}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("errorLogs.user", "User")}
                </label>
                <div className="relative">
                  <select
                    value={filter.user_id || ""}
                    onChange={(e) =>
                      setFilter({ ...filter, user_id: e.target.value, page: 1 })
                    }
                    className={`${inputClass} appearance-none`}
                  >
                    <option value="">{t("errorLogs.all", "All")}</option>
                    {usersData?.data?.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("errorLogs.fromDate", "From date")}
                </label>
                <CalendarDateInput
                  type="date"
                  value={filter.start_date || ""}
                  onChange={(e) =>
                    setFilter({
                      ...filter,
                      start_date: e.target.value,
                      page: 1,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("errorLogs.toDate", "To date")}
                </label>
                <CalendarDateInput
                  type="date"
                  value={filter.end_date || ""}
                  onChange={(e) =>
                    setFilter({ ...filter, end_date: e.target.value, page: 1 })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <DataTable<ErrorLog, ErrorLogFilter>
        data={data?.data}
        columns={columns}
        isLoading={isLoading}
        isFetching={isFetching}
        onRowClick={(e) => navigate(`/admin/error-logs/${e.id}`)}
        caption={t("errorLogs.title", "Error Log")}
        pagination={{
          page: filter.page || 1,
          pageSize: filter.limit || PAGE_LIMIT,
          totalItems: data?.total_items ?? 0,
          onPageChange: (p) => setFilter((f) => ({ ...f, page: p })),
          onPageSizeChange: (limit) =>
            setFilter((f) => ({ ...f, limit, page: 1 })),
          pageSizeOptions: [10, 20, 50, 100],
        }}
        savedViews={{
          storageKey: "errorLogs.savedViews",
          filters: savedFilters,
          onApplyFilters: (f) =>
            setFilter((prev) => ({ ...f, page: 1, limit: prev.limit })),
        }}
        export={
          hasPermission(PERMISSIONS.ERROR_LOGS_EXPORT)
            ? {
                fileName: "error_logs",
                formats: ["csv"],
                onExport: HandleExport,
              }
            : undefined
        }
        emptyState={{
          title: t("errorLogs.noneFound", "No errors found"),
          description: hasActiveFilters
            ? t("errorLogs.tryAdjusting", "Try adjusting your filters")
            : t("errorLogs.willAppearHere", "System errors will appear here"),
        }}
      />
    </div>
  );
};

export default ErrorLogsPage;
