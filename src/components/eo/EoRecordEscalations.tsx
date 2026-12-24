import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Download, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { eoRecordApi } from "../../api/eoRecords";
import { PERMISSIONS } from "../../constants/permissions";
import { useEoRecordEscalations } from "../../hooks/useEoRecords";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { usePermissions } from "../../hooks/usePermissions";
import type { EoRecordEscalation } from "../../types/eoRecord";

interface EoRecordEscalationsProps {
  recordId: string;
  reference: string;
}

const headerCell =
  "px-4 py-2.5 whitespace-nowrap ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";

const smallText = "text-xs text-slate-500 dark:text-slate-400";

const actionButton =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 enabled:hover:bg-slate-50 dark:enabled:hover:bg-slate-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

export const EoRecordEscalations: React.FC<EoRecordEscalationsProps> = ({
  recordId,
  reference,
}) => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const { hasPermission } = usePermissions();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const query = useEoRecordEscalations(recordId);
  const escalations: EoRecordEscalation[] = query.data?.data ?? [];

  const day = (value: string, timeZone?: string) =>
    showDate(
      new Date(value).toLocaleDateString(i18n.language, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone,
      }),
      value,
    );

  const time = (value: string) =>
    new Date(value).toLocaleTimeString(i18n.language, {
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // the reply is often too fast to see, so keep the icon turning for a moment
    const [result] = await Promise.all([
      query.refetch(),
      new Promise((resolve) => setTimeout(resolve, 600)),
    ]);
    setIsRefreshing(false);
    if (result.isSuccess) {
      toast.success(
        t("eo.detail.escalations.refreshed", "Escalation log refreshed"),
      );
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await eoRecordApi.exportEscalations(recordId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `escalation-log-${reference}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(
        t(
          "escalation.breachLog.exportFailed",
          "Failed to export escalation log",
        ),
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-end gap-2 px-4 py-3">
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className={actionButton}
        >
          <RefreshCw
            className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
          />
          {isRefreshing
            ? t("common.loading", "Loading…")
            : t("common.refresh", "Refresh")}
        </button>
        {hasPermission(PERMISSIONS.ESCALATION_LOGS_EXPORT) && (
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className={actionButton}
          >
            <Download className="w-4 h-4" />
            {isExporting
              ? t("common.exporting", "Exporting...")
              : t("escalation.breachLog.export", "Export Excel")}
          </button>
        )}
      </div>

      {query.isLoading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("common.loading", "Loading…")}
        </div>
      ) : query.isError ? (
        <p className="text-center text-sm text-rose-600 py-10">
          {t("escalation.breachLog.loadError", "Failed to load escalation log")}
        </p>
      ) : escalations.length === 0 ? (
        <div className="px-4 pt-6 pb-12 text-center">
          <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-slate-400" />
          <h3 className="mb-1 font-semibold text-slate-900 dark:text-white">
            {t("escalation.breachLog.noRecords", "No escalation records found")}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t(
              "escalation.breachLog.noRecordsHint",
              "Every escalation event, including failed deliveries, will appear here.",
            )}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800">
                <th className={headerCell}>
                  {t("escalation.breachLog.escalatedAt", "Escalated At")}
                </th>
                <th className={headerCell}>
                  {t("escalation.breachLog.reason", "Reason")}
                </th>
                <th className={headerCell}>
                  {t("escalation.breachLog.level", "Level")}
                </th>
                <th className={headerCell}>
                  {t("escalation.breachLog.personTold", "Recipient")}
                </th>
                <th className={headerCell}>
                  {t("escalation.breachLog.channelResults", "Delivery")}
                </th>
                <th className={headerCell}>
                  {t("escalation.breachLog.status", "Status")}
                </th>
              </tr>
            </thead>
            <tbody>
              {escalations.map((e) => {
                const recipient = e.recipient_name || "—";
                const failed = e.status === "failed";
                return (
                  <tr
                    key={e.id}
                    className="border-b border-slate-100 dark:border-slate-700/30 last:border-b-0 align-top text-sm text-slate-700 dark:text-slate-300"
                  >
                    <td className="px-4 py-3 whitespace-pre">
                      {day(e.escalated_at)}
                      <div className={smallText}>{time(e.escalated_at)}</div>
                    </td>
                    <td className="px-4 py-3">
                      {t("eo.header.overdueBy", {
                        count: e.days_late,
                        defaultValue: "Overdue by {{count}} days",
                      })}
                      <div className={`whitespace-pre ${smallText}`}>
                        {t("eo.table.dueDate", "Due date")}:{" "}
                        {day(e.due_date, "UTC")}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <span dir="ltr">
                        {e.from_level ?? "—"} → {e.to_level}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-linear-to-br from-primary to-accent flex items-center justify-center text-primary-foreground font-bold text-xs shrink-0">
                          {recipient.charAt(0).toUpperCase()}
                        </div>
                        {recipient}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {e.channel === "notification"
                        ? t("eo.detail.escalations.inApp", "In-app")
                        : e.channel}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                          failed
                            ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        }`}
                      >
                        {failed
                          ? t("escalation.breachLog.statusFailed", "Failed")
                          : t("escalation.breachLog.statusSent", "Sent")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
