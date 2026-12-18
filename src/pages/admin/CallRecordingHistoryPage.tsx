import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { format, parseISO, subDays, isValid } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  Search,
  Play,
  Download,
  Lock,
  X,
  ShieldAlert,
  History,
  AlertCircle,
  RefreshCw,
  Filter,
} from "lucide-react";
import {
  callRecordingApi,
  userApi,
  type CallRecordingHistoryEntry,
  type RecordingActivity,
} from "../../api/admin";
import Select from "@/components/ui/SelectInput";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { DatePickerWithRange } from "@/ui/date-range-picker";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const PAGE_SIZE = 20;
const DATE_PARAM_FORMAT = "yyyy-MM-dd";
const ALL_TIME = "all";
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

/** URL params captured by a saved view (everything except page/limit). */
const VIEW_FILTER_KEYS = [
  "activity",
  "user_id",
  "call_log_id",
  "call_uuid",
  "q",
  "range",
  "from",
  "to",
] as const;
type HistoryViewFilters = Partial<
  Record<(typeof VIEW_FILTER_KEYS)[number], string>
>;

type ActivityFilter = "all" | RecordingActivity;

const isActivity = (v: string | null): v is RecordingActivity =>
  v === "listened" || v === "downloaded";

const parseDateParam = (v: string | null) => {
  if (!v) return undefined;
  const d = parseISO(v);
  return isValid(d) ? d : undefined;
};

const defaultRange = (): DateRange => {
  const today = new Date();
  return { from: subDays(today, 6), to: today };
};

export const CallRecordingHistoryPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const [searchParams, setSearchParams] = useSearchParams();

  // ---- URL-backed filter state (deep-linkable, survives refresh/back) ----
  const activityParam = searchParams.get("activity");
  const activity: ActivityFilter = isActivity(activityParam)
    ? activityParam
    : "all";
  const userId = searchParams.get("user_id") || "all";
  const callLogId = searchParams.get("call_log_id") || "";
  const callUuidLabel = searchParams.get("call_uuid") || "";
  const searchParam = searchParams.get("q") || "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limitParam = Number(searchParams.get("limit"));
  const pageSize = PAGE_SIZE_OPTIONS.includes(limitParam)
    ? limitParam
    : PAGE_SIZE;
  const rangeParam = searchParams.get("range");
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  // Date range: explicit from/to wins; "range=all" means no date filter.
  // Default is the last 7 days, except when deep-linked to a single call,
  // where the whole history of that call is the useful view.
  const dateRange: DateRange | undefined = useMemo(() => {
    if (rangeParam === ALL_TIME) return undefined;
    const from = parseDateParam(fromParam);
    const to = parseDateParam(toParam);
    if (from && to) return { from, to };
    if (callLogId) return undefined;
    return defaultRange();
  }, [rangeParam, fromParam, toParam, callLogId]);

  const updateParams = (
    changes: Record<string, string | null | undefined>,
    { resetPage = true }: { resetPage?: boolean } = {},
  ) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([k, v]) => {
          if (v === null || v === undefined || v === "") next.delete(k);
          else next.set(k, v);
        });
        if (resetPage) next.delete("page");
        return next;
      },
      { replace: true },
    );
  };

  // ---- Debounced search ----
  const [searchInput, setSearchInput] = useState(searchParam);
  const debouncedSearch = useDebounce(searchInput.trim(), 400);
  useEffect(() => {
    if (debouncedSearch !== searchParam) {
      updateParams({ q: debouncedSearch });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);
  // Keep the input in sync if the URL changes (e.g. back/forward).
  useEffect(() => {
    setSearchInput((cur) => (cur.trim() === searchParam ? cur : searchParam));
  }, [searchParam]);

  // ---- Data ----
  const queryParams = {
    page,
    limit: pageSize,
    activity: activity === "all" ? undefined : activity,
    user_id: userId === "all" ? undefined : userId,
    call_log_id: callLogId || undefined,
    search: searchParam || undefined,
    start_date: dateRange?.from
      ? format(dateRange.from, DATE_PARAM_FORMAT)
      : undefined,
    end_date: dateRange?.to
      ? format(dateRange.to, DATE_PARAM_FORMAT)
      : undefined,
  };

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["call-recording-history", queryParams],
    queryFn: () => callRecordingApi.getHistory(queryParams),
    placeholderData: keepPreviousData,
    retry: (count, err: any) =>
      err?.response?.status !== 403 &&
      err?.response?.status !== 401 &&
      count < 1,
  });

  const { data: userData } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => userApi.list(1, 1000),
    retry: false,
  });

  const userOptions = useMemo(
    () => [
      {
        label: t("callCentre.recordingHistory.filters.allUsers"),
        value: "all",
      },
      ...(userData?.data?.map((user: any) => ({
        label:
          [user.first_name, user.last_name].filter(Boolean).join(" ") ||
          user.username,
        value: user.id,
      })) ?? []),
    ],
    [userData, t],
  );

  const activityOptions = [
    {
      label: t("callCentre.recordingHistory.filters.allActivity"),
      value: "all",
    },
    {
      label: t("callCentre.recordingHistory.activity.listened"),
      value: "listened",
    },
    {
      label: t("callCentre.recordingHistory.activity.downloaded"),
      value: "downloaded",
    },
  ];

  const entries = data?.data ?? [];
  const totalItems = data?.total_items ?? 0;
  const totalPages = data?.total_pages ?? 0;
  const counts = data?.counts;
  const status = (error as any)?.response?.status;
  const isForbidden = status === 403;

  // If filters shrink the result set below the current page, step back.
  useEffect(() => {
    if (data && totalPages > 0 && page > totalPages) {
      updateParams({ page: String(totalPages) }, { resetPage: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, totalPages, page]);

  const locale = i18n.language;

  const tabs: { key: ActivityFilter; label: string; count?: number }[] = [
    {
      key: "all",
      label: t("callCentre.recordingHistory.tabs.all"),
      count: counts?.all,
    },
    {
      key: "listened",
      label: t("callCentre.recordingHistory.tabs.listened"),
      count: counts?.listened,
    },
    {
      key: "downloaded",
      label: t("callCentre.recordingHistory.tabs.downloaded"),
      count: counts?.downloaded,
    },
  ];

  const setActivity = (value: string) =>
    updateParams({ activity: value === "all" || !value ? null : value });

  const handleDateRangeChange = (range: DateRange | undefined) => {
    if (range?.from && range?.to) {
      updateParams({
        range: null,
        from: format(range.from, DATE_PARAM_FORMAT),
        to: format(range.to, DATE_PARAM_FORMAT),
      });
    } else {
      updateParams({ range: ALL_TIME, from: null, to: null });
    }
  };

  // Saved views store the URL filter params (minus page/limit).
  const viewFilterSignature = VIEW_FILTER_KEYS.map(
    (k) => searchParams.get(k) ?? "",
  ).join("\u0000");
  const savedFilters = useMemo<HistoryViewFilters>(() => {
    const f: HistoryViewFilters = {};
    VIEW_FILTER_KEYS.forEach((k) => {
      const v = searchParams.get(k);
      if (v) f[k] = v;
    });
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewFilterSignature]);

  // Filters and page size go into ONE URL update: setSearchParams(prev => …)
  // reads the last rendered URL, so two calls in a row would drop the first.
  const applyView = ({
    filters: f,
    pageSize: viewPageSize,
  }: {
    filters: HistoryViewFilters | undefined;
    pageSize?: number;
  }) => {
    const changes: Record<string, string | null> = {};
    VIEW_FILTER_KEYS.forEach((k) => {
      changes[k] = f?.[k] || null;
    });
    if (viewPageSize && PAGE_SIZE_OPTIONS.includes(viewPageSize)) {
      changes.limit = viewPageSize === PAGE_SIZE ? null : String(viewPageSize);
    }
    updateParams(changes);
  };

  const columns = useMemo<DataTableColumn<CallRecordingHistoryEntry>[]>(
    () => [
      {
        id: "created_at",
        header: t("callCentre.recordingHistory.columns.dateTime"),
        accessor: (e) => e.created_at,
        hideable: false,
        className: "whitespace-nowrap",
        cell: (e) => (
          <>
            <div className="font-medium whitespace-pre">
              {showDate(
                new Date(e.created_at).toLocaleDateString(locale, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  calendar: "gregory",
                }),
                e.created_at,
              )}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {new Date(e.created_at).toLocaleTimeString(locale, {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              })}
            </div>
          </>
        ),
      },
      {
        id: "call_uuid",
        header: t("callCentre.recordingHistory.columns.callId"),
        accessor: (e) => e.call_uuid,
        className: "whitespace-nowrap",
        cell: (e) => (
          <span className="font-mono" dir="ltr">
            {e.call_uuid || "-"}
          </span>
        ),
      },
      {
        id: "incident",
        header: t("callCentre.recordingHistory.columns.incident"),
        accessor: (e) => e.incident_number,
        className: "whitespace-nowrap",
        cell: (e) =>
          e.incident_id && e.incident_number ? (
            <Link
              to={`/incidents/${e.incident_id}`}
              className="text-blue-600 dark:text-blue-400 hover:underline"
              dir="ltr"
            >
              {e.incident_number}
            </Link>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        id: "activity",
        header: t("callCentre.recordingHistory.columns.activity"),
        accessor: (e) => e.activity,
        className: "whitespace-nowrap",
        cell: (e) => {
          const isListened = e.activity === "listened";
          return (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold",
                isListened
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
              )}
            >
              {isListened ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {isListened
                ? t("callCentre.recordingHistory.activity.listened")
                : t("callCentre.recordingHistory.activity.downloaded")}
            </span>
          );
        },
      },
      {
        id: "user",
        header: t("callCentre.recordingHistory.columns.user"),
        accessor: (e) => e.user_name || e.username,
        className: "whitespace-nowrap",
        cell: (e) => {
          const displayName = e.user_name || e.username || "—";
          return (
            <div className="flex items-center gap-3" title={e.username}>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-accent text-white flex items-center justify-center text-sm font-semibold shrink-0">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span className="font-medium">{displayName}</span>
              {e.user_role && (
                <span className="text-muted-foreground">{e.user_role}</span>
              )}
            </div>
          );
        },
      },
    ],
    [t, locale, showDate],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">
          {t("callCentre.recordingHistory.title")}
        </h1>
        <p className="text-muted-foreground mt-1">
          {t("callCentre.recordingHistory.subtitle")}
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label={t("callCentre.recordingHistory.title")}
        className="flex items-end gap-2 border-b border-border overflow-x-auto"
      >
        {tabs.map((tab) => {
          const active = activity === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={active}
              onClick={() => setActivity(tab.key)}
              className={cn(
                "relative flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors",
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "min-w-[2rem] px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums",
                  active
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {tab.count ?? "–"}
              </span>
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-end">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("callCentre.recordingHistory.filters.search")}
            aria-label={t("callCentre.recordingHistory.filters.search")}
            className="w-full h-[42px] ps-10 pe-3 rounded-lg border border-border bg-card text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
          />
        </div>
        <div className="w-full lg:w-48">
          <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-1">
            {t("callCentre.recordingHistory.filters.activity")}
          </span>
          <Select
            options={activityOptions}
            value={activity}
            onChange={setActivity}
          />
        </div>
        <div className="w-full lg:w-56">
          <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-1">
            {t("callCentre.recordingHistory.filters.user")}
          </span>
          <Select
            searchable
            clearable
            options={userOptions}
            value={userId}
            onChange={(v) =>
              updateParams({ user_id: v && v !== "all" ? v : null })
            }
          />
        </div>
        <div className="w-full lg:w-auto">
          <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-1">
            {t("callCentre.recordingHistory.filters.dateRange")}
          </span>
          <DatePickerWithRange
            value={dateRange}
            onChange={handleDateRangeChange}
          />
        </div>
      </div>

      {/* Active call filter chip */}
      {callLogId && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 ps-3 pe-1 py-1 rounded-full bg-primary/10 text-primary text-sm">
            <Filter className="w-3.5 h-3.5" />
            <span>
              {t("callCentre.recordingHistory.filteredByCall")}{" "}
              <span className="font-mono" dir="ltr">
                {callUuidLabel || entries[0]?.call_uuid || callLogId}
              </span>
            </span>
            <button
              onClick={() =>
                updateParams({ call_log_id: null, call_uuid: null })
              }
              className="p-1 rounded-full hover:bg-primary/20"
              title={t("callCentre.recordingHistory.clearFilter")}
              aria-label={t("callCentre.recordingHistory.clearFilter")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
      )}

      {/* Table */}
      {isForbidden ? (
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden p-12 text-center">
          <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold mb-2">
            {t("users.accessDenied")}
          </h3>
          <p className="text-muted-foreground">
            {t("users.contactYourAdministratorForAccess")}
          </p>
        </div>
      ) : error && !data ? (
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden p-12 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">
            {(error as any)?.response?.data?.error ||
              t("callCentre.recordingHistory.loadError")}
          </p>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors text-sm font-medium"
          >
            <RefreshCw
              className={cn("w-4 h-4", isFetching && "animate-spin")}
            />
            {t("callCentre.recordingHistory.retry")}
          </button>
        </div>
      ) : (
        <DataTable<CallRecordingHistoryEntry, HistoryViewFilters>
          data={entries}
          columns={columns}
          isLoading={isLoading}
          isFetching={isFetching}
          caption={t("callCentre.recordingHistory.title")}
          toolbar={
            <p className="text-sm text-muted-foreground">
              {t("callCentre.recordingHistory.newestFirst")}
            </p>
          }
          pagination={{
            page,
            pageSize,
            totalItems,
            onPageChange: (p) =>
              updateParams(
                { page: p > 1 ? String(p) : null },
                { resetPage: false },
              ),
            onPageSizeChange: (limit) =>
              updateParams({
                limit: limit === PAGE_SIZE ? null : String(limit),
              }),
            pageSizeOptions: PAGE_SIZE_OPTIONS,
          }}
          savedViews={{
            storageKey: "callRecordingHistory.savedViews",
            filters: savedFilters,
            onApplyView: applyView,
          }}
          emptyState={{
            icon: <History className="w-6 h-6" />,
            title: t("callCentre.recordingHistory.empty"),
          }}
        />
      )}

      {/* Lock note */}
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="w-4 h-4 shrink-0" />
        {t("callCentre.recordingHistory.lockNote")}
      </p>
    </div>
  );
};

export default CallRecordingHistoryPage;
