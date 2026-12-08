import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, FileText } from "lucide-react";
import type {
  EoTrackerCommitment,
  EoTrackerStatus,
} from "../../types/eoTracker";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EO_TRACKER_STATUS_I18N } from "../../lib/eoTrackerFilters";
import { EmptyState } from "@/components/common/EmptyState";

const STATUS_STYLES: Record<EoTrackerStatus, string> = {
  not_started:
    "bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200",
  in_progress:
    "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  done: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
};

const formatDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

const rowStatus = (row: EoTrackerCommitment): EoTrackerStatus => {
  if (row.status && row.status in STATUS_STYLES) return row.status;
  if (row.closed_at || row.state_code === "closed") return "done";
  if (row.overdue) return "overdue";
  return "in_progress";
};

interface Props {
  rows: EoTrackerCommitment[];
  isLoading?: boolean;
  error?: unknown;
  emptyMessage?: string;
  /** When true the "Record" (parent) column is hidden — useful on a per-record view. */
  hideOrigin?: boolean;
}

/**
 * Shared commitments table. Powers the Executive Tracker page and the record
 * detail page's tracker tab. Data shape matches GET /eo-records/tracker items
 * and the commitments nested inside GET /eo-records/:id/tracker.
 */
export const EoExecutionTracker: React.FC<Props> = ({
  rows,
  isLoading,
  error,
  emptyMessage,
  hideOrigin = false,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
        <p className="text-sm text-red-800 dark:text-red-300">
          {t(
            "eo.tracker.loadError",
            "Could not load the execution tracker. Please try again.",
          )}
        </p>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        bare
        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40"
        icon={
          <FileText className="w-6 h-6 text-slate-300 dark:text-slate-600" />
        }
        message={
          emptyMessage || t("eo.tracker.empty", "No commitments to show yet.")
        }
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.reference", "Reference")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.subject", "Subject")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.body", "Body")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.responsible", "Responsible")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.due", "Due date")}
              </th>
              <th className="text-left font-semibold px-4 py-3">
                {t("eo.tracker.col.status", "Status")}
              </th>
              {!hideOrigin && (
                <th className="text-left font-semibold px-4 py-3">
                  {t("eo.tracker.col.comesFrom", "Record")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const subject =
                localize(
                  row as unknown as Record<string, unknown>,
                  "subject",
                ) ||
                row.subject_en ||
                row.subject_ar ||
                "—";
              const typeName =
                localize(
                  row as unknown as Record<string, unknown>,
                  "record_type_name",
                ) ||
                row.record_type_name ||
                row.record_type_key;
              const bodyName = row.body
                ? localize(
                    row.body as unknown as Record<string, unknown>,
                    "name",
                  ) ||
                  row.body.name ||
                  "—"
                : "—";
              const stateName =
                localize(
                  row as unknown as Record<string, unknown>,
                  "state_name",
                ) ||
                row.state_name ||
                "—";
              const originName = row.comes_from
                ? localize(
                    row.comes_from as unknown as Record<string, unknown>,
                    "type_name",
                  ) || row.comes_from.type_name
                : "";
              return (
                <tr
                  key={row.id}
                  className="border-t border-slate-100 dark:border-slate-700/60 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <Link
                      to={`/eo/${row.record_type_key}/${row.id}`}
                      className="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {row.reference}
                    </Link>
                    <div className="text-xs text-slate-400">{typeName}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-200 max-w-md">
                    <div className="truncate" title={subject}>
                      {subject}
                    </div>
                    <div className="text-xs text-slate-400">{stateName}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {bodyName}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {row.responsible?.name || "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {formatDate(row.due_date)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[rowStatus(row)]}`}
                    >
                      {t(
                        EO_TRACKER_STATUS_I18N[rowStatus(row)].key,
                        EO_TRACKER_STATUS_I18N[rowStatus(row)].fallback,
                      )}
                    </span>
                  </td>
                  {!hideOrigin && (
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.comes_from ? (
                        <Link
                          to={`/eo/${row.comes_from.type_key}/${row.comes_from.record_id}`}
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {row.comes_from.reference}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {row.comes_from && (
                        <div className="text-xs text-slate-400">
                          {originName}
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
