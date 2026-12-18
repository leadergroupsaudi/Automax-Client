import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  ScrollText,
  RefreshCw,
} from "lucide-react";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import { integrationApi } from "../../api/integration";
import type {
  IntegrationExecutionLog,
  IntegrationLogsResponse,
} from "../../api/integration";
import type { ApiResponse } from "../../types";
import type { AxiosResponse } from "axios";
import { useCalendarDate } from "../../hooks/useCalendarDate";

const STATUS_CONFIG: Record<
  string,
  { icon: React.FC<{ className?: string }>; color: string; bg: string }
> = {
  success: {
    icon: CheckCircle,
    color: "text-green-600",
    bg: "bg-green-500/10",
  },
  failed: {
    icon: XCircle,
    color: "text-[hsl(var(--destructive))]",
    bg: "bg-[hsl(var(--destructive))]/10",
  },
  running: {
    icon: Loader2,
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
  timeout: {
    icon: Clock,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
  },
  pending: {
    icon: Clock,
    color: "text-[hsl(var(--muted-foreground))]",
    bg: "bg-[hsl(var(--muted))]",
  },
};

const TRIGGER_LABELS: Record<string, string> = {
  state_enter: "State Enter",
  state_exit: "State Exit",
  transition: "Transition",
  test: "Manual Test",
};

const prettyJSON = (s: string) => {
  if (!s) return "";
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
};

const LogDetails: React.FC<{ log: IntegrationExecutionLog }> = ({ log }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    {log.error_message && (
      <div className="col-span-2">
        <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1.5">
          Error
        </p>
        <div className="px-3 py-2 bg-[hsl(var(--destructive))]/8 border border-[hsl(var(--destructive))]/20 rounded-lg">
          <p className="text-xs font-mono text-[hsl(var(--destructive))]">
            {log.error_message}
          </p>
        </div>
      </div>
    )}
    {log.request_payload && (
      <div>
        <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1.5">
          Request Payload
        </p>
        <pre className="text-xs font-mono bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg p-3 overflow-x-auto max-h-40 text-[hsl(var(--foreground))]">
          {prettyJSON(log.request_payload)}
        </pre>
      </div>
    )}
    {log.response_body && (
      <div>
        <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1.5">
          Response
          {log.status_code > 0 && (
            <span className="ms-2 font-normal normal-case text-[hsl(var(--muted-foreground))]">
              HTTP {log.status_code}
            </span>
          )}
        </p>
        <pre className="text-xs font-mono bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg p-3 overflow-x-auto max-h-40 text-[hsl(var(--foreground))]">
          {prettyJSON(log.response_body)}
        </pre>
      </div>
    )}
  </div>
);

function ExecutedAt({ at }: { at: string }) {
  const { showDate } = useCalendarDate();
  return (
    <span className="whitespace-pre-line">
      {showDate(
        new Date(at).toLocaleString(undefined, { calendar: "gregory" }),
        at,
        true,
      )}
    </span>
  );
}

const LOG_COLUMNS: DataTableColumn<IntegrationExecutionLog>[] = [
  {
    id: "status",
    header: "Status",
    accessor: (log) => log.status,
    hideable: false,
    className: "py-3",
    cell: (log) => {
      const cfg = STATUS_CONFIG[log.status] ?? STATUS_CONFIG.pending;
      const Icon = cfg.icon;
      return (
        <div className="flex items-center gap-2">
          <Icon
            className={`w-4 h-4 ${cfg.color} ${log.status === "running" ? "animate-spin" : ""}`}
          />
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.color} capitalize`}
          >
            {log.status}
          </span>
        </div>
      );
    },
  },
  {
    id: "incident_number",
    header: "Incident",
    accessor: (log) => log.incident_number,
    className: "py-3 font-mono font-medium",
  },
  {
    id: "script",
    header: "Script",
    accessor: (log) => log.script_name || log.integration_script_id,
    className: "py-3",
    cell: (log) => (
      <span className="line-clamp-1">
        {log.script_name || log.integration_script_id}
      </span>
    ),
  },
  {
    id: "trigger_type",
    header: "Trigger Type",
    accessor: (log) => TRIGGER_LABELS[log.trigger_type] ?? log.trigger_type,
    className: "py-3",
    cell: (log) => (
      <span className="text-xs px-2 py-0.5 bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-full">
        {TRIGGER_LABELS[log.trigger_type] ?? log.trigger_type}
      </span>
    ),
  },
  {
    id: "trigger",
    header: "Trigger",
    accessor: (log) => log.trigger_ref_name,
    className: "py-3 text-[hsl(var(--muted-foreground))]",
    cell: (log) => log.trigger_ref_name || "—",
  },
  {
    id: "duration",
    header: "Duration",
    accessor: (log) => log.duration_ms,
    align: "end",
    className: "py-3 text-xs text-[hsl(var(--muted-foreground))]",
    cell: (log) => (log.duration_ms > 0 ? `${log.duration_ms}ms` : "—"),
  },
  {
    id: "executed_at",
    header: "Executed At",
    accessor: (log) => log.executed_at,
    className: "py-3 text-xs text-[hsl(var(--muted-foreground))]",
    cell: (log) => <ExecutedAt at={log.executed_at} />,
  },
];

interface IntegrationLogsPageProps {
  scriptId?: string;
  incidentId?: string;
  title?: string;
}

export const IntegrationLogsPage: React.FC<IntegrationLogsPageProps> = ({
  scriptId,
  incidentId,
  title = "Integration Execution Logs",
}) => {
  const [page, setPage] = useState(0);
  const limit = 50;

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["integration-logs", scriptId, incidentId, page],
    queryFn: (): Promise<
      AxiosResponse<ApiResponse<IntegrationLogsResponse>>
    > =>
      scriptId
        ? integrationApi.listScriptLogs(scriptId, limit, page * limit)
        : incidentId
          ? integrationApi.listIncidentLogs(incidentId, limit, page * limit)
          : Promise.resolve({
              data: { data: { logs: [], total: 0, limit, offset: 0 } },
            } as unknown as AxiosResponse<
              ApiResponse<IntegrationLogsResponse>
            >),
    enabled: !!(scriptId || incidentId),
  });

  const logsData = data?.data?.data;
  const logs: IntegrationExecutionLog[] = logsData?.logs ?? [];
  const total = logsData?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[hsl(var(--muted))] flex items-center justify-center">
            <ScrollText className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">
              {title}
            </h2>
            {total > 0 && (
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                {total} execution{total !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[hsl(var(--border))] rounded-lg hover:bg-[hsl(var(--muted))] transition-colors text-[hsl(var(--muted-foreground))]"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      <DataTable<IntegrationExecutionLog>
        data={logs}
        columns={LOG_COLUMNS}
        isLoading={isLoading}
        isFetching={isFetching}
        caption={title}
        renderExpandedRow={(log) => <LogDetails log={log} />}
        pagination={{
          // DataTable pages are 1-based; this page's state is 0-based.
          page: page + 1,
          pageSize: limit,
          totalItems: total,
          onPageChange: (p) => setPage(p - 1),
        }}
        enableColumnVisibility={false}
        emptyState={{
          icon: <ScrollText className="w-6 h-6" />,
          title: "No executions yet",
        }}
      />
    </div>
  );
};
