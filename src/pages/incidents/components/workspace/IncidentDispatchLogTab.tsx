import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { dispatcherApi, type DispatchLog } from "@/api/dispatcher";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const driverActions = new Set(["accepted", "completed", "rejected"]);

function logUser(log: DispatchLog): string {
  return log.user_name || log.accepted_by_name || "—";
}

function logSource(log: DispatchLog): string {
  if (log.source) return log.source;
  return driverActions.has((log.action || "").toLowerCase())
    ? "Driver"
    : "Dispatcher";
}

function logStatus(log: DispatchLog): string {
  const raw = log.action || log.to_status || "";
  return raw
    ? raw.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
    : "—";
}

function logWhen(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString(undefined, { calendar: "gregory" });
}

function groupKey(log: DispatchLog): string {
  return `${log.fire_station_id || log.fire_station_name || ""}|${log.resource_id || log.unit_name || ""}`;
}

function groupHeader(log: DispatchLog): string {
  const station = log.fire_station_name || "—";
  const unit = log.unit_name || "";
  return unit ? `${station} - ${unit}` : station;
}

/** Incident Dispatch Log: one block per unit, then each action on that unit. */
export function IncidentDispatchLogTab({ incidentId }: { incidentId: string }) {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const {
    data: logs = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["dispatch-logs", incidentId],
    queryFn: () => dispatcherApi.listLogs(incidentId),
    enabled: !!incidentId,
  });

  const groups = useMemo(() => {
    const order: string[] = [];
    const byKey = new Map<
      string,
      { key: string; header: string; rows: DispatchLog[] }
    >();
    const sorted = [...logs].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
    for (const log of sorted) {
      const key = groupKey(log);
      let group = byKey.get(key);
      if (!group) {
        group = { key, header: groupHeader(log), rows: [] };
        byKey.set(key, group);
        order.push(key);
      }
      group.rows.push(log);
    }
    return order.map((key) => byKey.get(key)!);
  }, [logs]);

  if (isLoading) {
    return (
      <p className="text-center text-[hsl(var(--muted-foreground))] py-8">
        {t("common.loading", "Loading...")}
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-center text-rose-600 py-8">
        {t("dispatcher.dispatchLogsFailed", "Failed to load dispatch logs")}
      </p>
    );
  }
  if (groups.length === 0) {
    return (
      <p className="text-center text-[hsl(var(--muted-foreground))] py-8">
        {t("dispatcher.noDispatchLogs", "No dispatch logs for this incident")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div
          key={group.key}
          className="border border-[hsl(var(--border))] rounded-lg overflow-hidden"
        >
          <div className="px-3 py-2 text-sm font-semibold bg-[hsl(var(--muted)/0.45)]">
            {group.header}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[hsl(var(--border))] text-start text-xs text-[hsl(var(--muted-foreground))]">
                  <th className="px-3 py-2 text-start font-medium">
                    {t("common.status", "Status")}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("dispatcher.logDateTime", "Date and Time")}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("common.user", "User")}
                  </th>
                  <th className="px-3 py-2 text-start font-medium">
                    {t("dispatcher.logSource", "Source")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((log) => (
                  <tr
                    key={log.id}
                    className="border-b border-[hsl(var(--border))] last:border-0"
                  >
                    <td className="px-3 py-2">{logStatus(log)}</td>
                    <td className="px-3 py-2 whitespace-pre">
                      {showDate(logWhen(log.created_at), log.created_at, true)}
                    </td>
                    <td className="px-3 py-2">{logUser(log)}</td>
                    <td className="px-3 py-2">{logSource(log)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
