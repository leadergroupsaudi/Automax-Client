import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, FolderTree, ChevronRight } from "lucide-react";
import type { EoTreeNode } from "../../types/eoTracker";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EmptyState } from "@/components/common/EmptyState";

interface Props {
  root?: EoTreeNode;
  totalNodes?: number;
  truncated?: boolean;
  isLoading?: boolean;
  error?: unknown;
}

/**
 * Renders a record's descendant tree returned by GET /eo-records/:id/tree.
 * One nested <ul>, indentation per level, each node links to its own detail
 * page. Handles the catalogue-side filtering silently: children the caller
 * cannot see are simply absent.
 */
export const EoRecordTree: React.FC<Props> = ({
  root,
  totalNodes,
  truncated,
  isLoading,
  error,
}) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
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
            "eo.tree.loadError",
            "Could not load the record hierarchy. Please try again.",
          )}
        </p>
      </div>
    );
  }

  if (!root) {
    return (
      <EmptyState
        bare
        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40"
        icon={
          <FolderTree className="w-6 h-6 text-slate-300 dark:text-slate-600" />
        }
        message={t("eo.tree.empty", "No descendants to show.")}
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 p-4">
      <div className="flex items-center justify-between mb-3 text-xs text-slate-500 dark:text-slate-400">
        <span>
          {t("eo.tree.totalNodes", "Nodes")}: {totalNodes ?? 1}
        </span>
        {truncated && (
          <span className="text-amber-600 dark:text-amber-400">
            {t(
              "eo.tree.truncated",
              "Results truncated — some deeper records are not shown.",
            )}
          </span>
        )}
      </div>
      <TreeNode node={root} isRoot />
    </div>
  );
};

const TreeNode: React.FC<{ node: EoTreeNode; isRoot?: boolean }> = ({
  node,
  isRoot,
}) => {
  const localize = useLocalizedField();
  const subject =
    localize(node as unknown as Record<string, unknown>, "subject") ||
    node.subject_en ||
    node.subject_ar ||
    "—";
  const typeName =
    localize(node as unknown as Record<string, unknown>, "record_type_name") ||
    node.record_type_name ||
    node.record_type_key;
  const stateName =
    localize(node as unknown as Record<string, unknown>, "state_name") ||
    node.state_name ||
    "";

  return (
    <div className={isRoot ? "" : "mt-2"}>
      <div className="flex items-start gap-2">
        {!isRoot && (
          <ChevronRight className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-2">
            <Link
              to={`/eo/${node.record_type_key}/${node.id}`}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              {node.reference}
            </Link>
            <span className="text-xs text-slate-400">{typeName}</span>
            {stateName && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                {stateName}
              </span>
            )}
          </div>
          <div className="text-sm text-slate-700 dark:text-slate-200 mt-0.5 truncate">
            {subject}
          </div>
        </div>
      </div>
      {node.children && node.children.length > 0 && (
        <ul className="ml-4 pl-3 border-l border-slate-200 dark:border-slate-700 mt-2 space-y-1">
          {node.children.map((child) => (
            <li key={child.id}>
              <TreeNode node={child} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
