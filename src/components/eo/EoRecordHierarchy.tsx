import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  RotateCw,
} from "lucide-react";
import { useEoRecordTree } from "../../hooks/useEoTracker";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { EoStateBadge } from "./EoStateBadge";
import { EoProgressMeter } from "./EoProgressSummary";
import type { EoWorkflowState } from "../../types/eoRecord";
import type { EoTreeNode } from "../../types/eoTracker";

interface EoRecordHierarchyProps {
  recordId: string;
  stateMap: Map<string, EoWorkflowState>;
}

const headerCell =
  "px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";
const bodyCell = "px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300";

// due_date is a date sent as midnight UTC, so print the UTC day.
const formatDate = (value: string | null | undefined, lang: string) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(lang, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

const TreeRow: React.FC<{
  node: EoTreeNode;
  stateMap: Map<string, EoWorkflowState>;
}> = ({ node, stateMap }) => {
  const { t, i18n } = useTranslation();
  const localize = useLocalizedField();
  const { showDate } = useCalendarDate();
  const [expanded, setExpanded] = useState(true);

  const fields = node as unknown as Record<string, unknown>;
  const subject =
    localize(fields, "subject") || node.subject_en || node.subject_ar;
  const body = node.body ?? undefined;
  const state = node.state_id ? stateMap.get(node.state_id) : undefined;
  const hasChildren = node.children.length > 0;

  return (
    <>
      <tr
        data-depth={node.depth}
        className="border-b border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20"
      >
        <td className="px-4 py-2.5 min-w-[280px]">
          <div
            className="flex items-start gap-1.5"
            style={{ paddingInlineStart: `${node.depth * 24}px` }}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                aria-expanded={expanded}
                aria-label={
                  expanded
                    ? t("eo.detail.hierarchy.collapse", "Collapse")
                    : t("eo.detail.hierarchy.expand", "Expand")
                }
                className="mt-0.5 p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                {expanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
                )}
              </button>
            ) : (
              <span className="w-5 flex-shrink-0" />
            )}
            <div className="min-w-0">
              {node.depth === 0 ? (
                <span className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  {node.reference}
                </span>
              ) : (
                <Link
                  to={`/eo/${node.record_type_key}/${node.id}`}
                  className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                >
                  {node.reference || node.id.slice(0, 8)}
                </Link>
              )}
              <p className="text-sm text-slate-900 dark:text-white">
                {subject || "-"}
              </p>
            </div>
          </div>
        </td>
        <td className={`${bodyCell} whitespace-nowrap`}>
          {localize(fields, "record_type_name") || node.record_type_key}
        </td>
        <td className={`${bodyCell} whitespace-nowrap`}>
          {node.responsible?.name || "—"}
        </td>
        <td className={`${bodyCell} whitespace-nowrap`}>
          {body
            ? localize(body as unknown as Record<string, unknown>, "name") ||
              body.name
            : "—"}
        </td>
        <td className={`${bodyCell} whitespace-pre`}>
          {showDate(
            formatDate(node.due_date, i18n.language),
            node.due_date?.slice(0, 10),
          )}
        </td>
        <td className="px-4 py-2.5 whitespace-nowrap">
          {state ? (
            <EoStateBadge state={state} />
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
              {localize(fields, "state_name") || "—"}
            </span>
          )}
        </td>
        <td className="px-4 py-2.5 w-40">
          {node.completion_rate == null ? (
            <span className="text-sm text-slate-500 dark:text-slate-400">
              —
            </span>
          ) : (
            <EoProgressMeter value={node.completion_rate} />
          )}
        </td>
      </tr>
      {expanded &&
        node.children.map((child) => (
          <TreeRow key={child.id} node={child} stateMap={stateMap} />
        ))}
    </>
  );
};

export const EoRecordHierarchy: React.FC<EoRecordHierarchyProps> = ({
  recordId,
  stateMap,
}) => {
  const { t } = useTranslation();
  const treeQuery = useEoRecordTree(recordId);
  const tree = treeQuery.data?.data;

  if (treeQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (treeQuery.isError || !tree) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
              {t(
                "eo.detail.hierarchy.failed",
                "The hierarchy could not be loaded",
              )}
            </h3>
            <button
              type="button"
              onClick={() => void treeQuery.refetch()}
              disabled={treeQuery.isFetching}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-600 dark:border-red-400 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RotateCw
                className={`w-4 h-4 ${treeQuery.isFetching ? "animate-spin" : ""}`}
              />
              {t("common.retry", "Retry")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tree.truncated && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          {t(
            "eo.detail.hierarchy.truncated",
            "Not everything under this record is shown. Open a record further down to see the rest.",
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800">
              <th className={headerCell}>
                {t("eo.detail.hierarchy.record", "Record")}
              </th>
              <th className={headerCell}>{t("eo.table.type", "Type")}</th>
              <th className={headerCell}>
                {t("eo.detail.hierarchy.owner", "Owner")}
              </th>
              <th className={headerCell}>
                {t("eo.detail.hierarchy.body", "Body")}
              </th>
              <th className={headerCell}>
                {t("eo.table.dueDate", "Due date")}
              </th>
              <th className={headerCell}>{t("eo.table.state", "State")}</th>
              <th className={headerCell}>
                {t("eo.detail.hierarchy.completion", "Completion")}
              </th>
            </tr>
          </thead>
          <tbody>
            <TreeRow node={tree.root} stateMap={stateMap} />
          </tbody>
        </table>
      </div>

      {tree.root.children.length === 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-300 py-4 text-center">
          {t(
            "eo.detail.hierarchy.empty",
            "Nothing has been created under this record yet.",
          )}
        </p>
      )}
    </div>
  );
};

export default EoRecordHierarchy;
