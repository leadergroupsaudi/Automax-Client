import React, { useMemo, useState } from "react";
import { EoProgressMeter } from "./EoProgressSummary";
import { EoTaskProgressCards } from "./EoTaskProgressCards";
import { EoObstacleLog } from "./EoObstacleLog";
import { EO_OBSTACLE_TYPE_KEY } from "../../lib/eoObstacle";
import { eoCreateBlocked } from "../../lib/eoAssignment";
import { eoPercentOf, eoProgressOf } from "../../lib/eoProgress";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCw,
} from "lucide-react";
import {
  useEoChildren,
  useEoEffectiveFields,
  useEoTasksAcross,
} from "../../hooks/useEoRecords";
import { flattenRecordValues } from "../../lib/eoFields";
import { EoFieldValue } from "./EoFieldValue";
import {
  EO_ASSIGNMENT_TYPE_KEY,
  EoAssignmentReceiptStatus,
  EoConfirmReceiptButton,
} from "./EoAssignmentReceipt";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { EoStateBadge } from "./EoStateBadge";
import type {
  EoLinkType,
  EoRecordType,
  EoWorkflowState,
} from "../../types/eoRecord";

interface EoChildTypePanelProps {
  recordId: string;
  childType: EoRecordType;
  linkType: EoLinkType;
  canCreate: boolean;
  createBlockedReason?: string;
  createOwnerBlocked?: boolean;
  canTransition?: boolean;
  typeById: Map<string, EoRecordType>;
  stateMap: Map<string, EoWorkflowState>;
  taskScope?: { decisionId: string; planId?: string };
}

/**
 * One tab's worth of children: only the records of `childType` under
 * `recordId`, with their own pager and an "Add <type>" action. Mount with a
 * key of record id + type id so paging resets when either changes.
 */
export const EoChildTypePanel: React.FC<EoChildTypePanelProps> = ({
  recordId,
  childType,
  linkType,
  canCreate,
  createBlockedReason: statusBlockedReason,
  createOwnerBlocked = false,
  canTransition = false,
  typeById,
  stateMap,
  taskScope,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const { showDate } = useCalendarDate();
  const [childrenPage, setChildrenPage] = useState(1);
  const childrenQuery = useEoChildren(recordId, childrenPage, childType.id);
  const isAssignments = childType.key === EO_ASSIGNMENT_TYPE_KEY;
  const isPlans = childType.key === "eo_execution_plan";
  const isTasks = childType.key === "eo_task";
  const isObstacles = childType.key === EO_OBSTACLE_TYPE_KEY;
  const assignmentTypeId = useMemo(
    () => [...typeById.values()].find((rt) => rt.key === "eo_assignment")?.id,
    [typeById],
  );
  const across = useEoTasksAcross(
    isTasks || isObstacles ? taskScope?.decisionId : undefined,
    assignmentTypeId,
    childType.id,
    isTasks ? taskScope?.planId : undefined,
  );
  const { fields: childFields } = useEoEffectiveFields(
    isAssignments ? childType.id : undefined,
  );
  const bodyField = childFields.find((f) => f.key === "assigned_body");
  const receiptField = childFields.find((f) => f.key === "receipt_date");
  const ownerBlocked =
    createOwnerBlocked &&
    !(
      isTasks &&
      across.assignments.some((a) => !eoCreateBlocked(a, childType.key))
    );
  const createBlockedReason = ownerBlocked
    ? isTasks
      ? t(
          "eo.detail.addTaskOwnerOnly",
          "Only the assignment owner can add tasks.",
        )
      : t(
          "eo.detail.addOwnerOnly",
          "Only the owner or their department can add this.",
        )
    : statusBlockedReason;
  const typeName =
    localize(childType as unknown as Record<string, unknown>, "name") ||
    childType.name;

  const addLabel = isObstacles
    ? t("eo.obstacle.report", "Report obstacle")
    : t("eo.detail.addChildOfType", {
        name: typeName,
        defaultValue: "Add {{name}}",
      });

  // Defensive: if the server ignores the type filter, still show only this type.
  const children = useMemo(
    () =>
      (childrenQuery.data?.data ?? []).filter(
        (c) => c.record_type_id === childType.id,
      ),
    [childrenQuery.data, childType.id],
  );
  const scopedTasks = useMemo(() => {
    const byId = new Map(children.map((c) => [c.id, c]));
    for (const task of across.tasks) byId.set(task.id, task);
    return [...byId.values()];
  }, [children, across.tasks]);
  const childrenTotal = childrenQuery.data?.total_items;
  const childrenPages = Math.max(1, childrenQuery.data?.total_pages ?? 1);
  const childrenIsEmpty =
    childrenTotal === 0 && scopedTasks.length === 0 && !across.isLoading;
  const childrenPastTheEnd =
    children.length === 0 &&
    scopedTasks.length === 0 &&
    typeof childrenTotal === "number" &&
    childrenTotal > 0;
  const childrenUnreadable =
    children.length === 0 &&
    scopedTasks.length === 0 &&
    typeof childrenTotal !== "number";

  return (
    <div className="p-5" id="eo-children-panel" data-child-type={childType.key}>
      {canCreate && (
        <div className="flex items-center justify-end gap-3 mb-4">
          {linkType.blocks_parent_closure && (
            <span className="text-xs text-amber-700 dark:text-amber-400">
              {t(
                "eo.detail.addChild.blocks",
                "Blocks this record from closing until it is closed",
              )}
            </span>
          )}
          {createBlockedReason ? (
            <button
              type="button"
              aria-disabled="true"
              title={createBlockedReason}
              onClick={() => toast.error(createBlockedReason)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 opacity-50 cursor-not-allowed"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {addLabel}
            </button>
          ) : (
            <Link
              to={`/eo/${childType.key}/new?parent=${encodeURIComponent(
                recordId,
              )}&link=${encodeURIComponent(linkType.key)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {addLabel}
            </Link>
          )}
        </div>
      )}
      {childrenQuery.isLoading ? (
        <div className="flex items-center justify-center py-10">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
        </div>
      ) : (
        <>
          {childrenQuery.isError && (
            // A FAILED READ IS NOT AN EMPTY RECORD. It is announced as
            // the network problem it is, and it carries the retry the
            // empty state has no need of. A failure arriving on top of
            // rows already on screen keeps the rows and says so.
            <div
              role="alert"
              className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4 mb-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                    {t(
                      "eo.detail.children.failed",
                      "The children could not be loaded",
                    )}
                  </h3>
                  <p className="mt-1 text-sm text-red-700 dark:text-red-200">
                    {children.length > 0
                      ? t(
                          "eo.detail.children.failedStale",
                          "What is shown below was read earlier and may be out of date.",
                        )
                      : t(
                          "eo.detail.children.failedHint",
                          "This is a problem reaching the server — it does not mean this record has no children.",
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void childrenQuery.refetch()}
                    disabled={childrenQuery.isFetching}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-600 dark:border-red-400 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <RotateCw
                      className={`w-4 h-4 ${childrenQuery.isFetching ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    {t("common.retry", "Retry")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {childrenIsEmpty && !childrenQuery.isError && (
            // Only ever reached on a SUCCESSFUL read whose TOTAL is
            // zero: a childless record is `{data: [], total_items: 0}`.
            <p className="text-sm text-slate-600 dark:text-slate-300 py-6 text-center">
              {isObstacles
                ? t("eo.obstacle.none", "No obstacles have been reported.")
                : t("eo.detail.noChildrenOfType", {
                    name: typeName,
                    defaultValue: "No {{name}} records yet.",
                  })}
            </p>
          )}

          {childrenPastTheEnd && !childrenQuery.isError && (
            // A position, not a verdict on the record — and a way back
            // out of it, because the pager lives in the branch below.
            <div className="py-6 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t(
                  "eo.detail.children.pastTheEnd",
                  "This page is past the end of the list. This record's children are on the earlier pages.",
                )}
              </p>
              <button
                type="button"
                onClick={() => setChildrenPage(1)}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-500 dark:border-slate-400 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <ChevronLeft
                  className="w-4 h-4 rtl:-rotate-180"
                  aria-hidden="true"
                />
                {t("eo.detail.children.firstPage", "Go to the first page")}
              </button>
            </div>
          )}

          {childrenUnreadable && !childrenQuery.isError && (
            // A successful read that carried neither rows nor a total.
            // Nothing about the record follows from it, so it must not
            // borrow the empty sentence — and it must not be a blank
            // panel either, which says the same thing in silence.
            <div
              role="alert"
              className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="w-5 h-5 mt-0.5 text-amber-700 dark:text-amber-400 flex-shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm text-amber-900 dark:text-amber-200">
                    {t(
                      "eo.detail.children.unreadable",
                      "The server's answer could not be read, so this page cannot say whether this record has children.",
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void childrenQuery.refetch()}
                    disabled={childrenQuery.isFetching}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-700 dark:border-amber-400 text-sm font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <RotateCw
                      className={`w-4 h-4 ${childrenQuery.isFetching ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    {t("common.retry", "Retry")}
                  </button>
                </div>
              </div>
            </div>
          )}

          {isTasks && scopedTasks.length > 0 && (
            <EoTaskProgressCards tasks={scopedTasks} stateMap={stateMap} />
          )}

          {isObstacles && scopedTasks.length > 0 && (
            <EoObstacleLog
              obstacles={scopedTasks}
              obstacleTypeId={childType.id}
              assignments={across.assignments}
              stateMap={stateMap}
            />
          )}

          {!isTasks && !isObstacles && children.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800">
                    <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t("eo.table.reference", "Reference")}
                    </th>
                    <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                      {isTasks
                        ? t("eo.table.taskName", "Task")
                        : t("eo.table.subject", "Subject")}
                    </th>
                    <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t("eo.table.state", "State")}
                    </th>
                    {isTasks && (
                      <>
                        <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400 min-w-[10rem]">
                          {t("eo.detail.plannedPercent", "Planned %")}
                        </th>
                        <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400 min-w-[10rem]">
                          {t("eo.detail.actualPercent", "Actual %")}
                        </th>
                      </>
                    )}
                    {(isPlans || isAssignments) && (
                      <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400 min-w-[10rem]">
                        {isPlans
                          ? t("eo.progress.plan", "Plan %")
                          : t("eo.progress.assignment", "Assignment %")}
                      </th>
                    )}
                    {isPlans && (
                      <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                        {t("eo.detail.planVersion", "Version")}
                      </th>
                    )}
                    {isAssignments && (
                      <>
                        <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                          {t("eo.detail.assignedBody", "Body")}
                        </th>
                        <th className="px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400">
                          {t("eo.detail.receipt", "Receipt")}
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {children.map((child) => {
                    const childType = typeById.get(child.record_type_id);
                    const childValues =
                      isAssignments || isPlans || isTasks
                        ? flattenRecordValues(child)
                        : {};
                    const childState = child.state_id
                      ? stateMap.get(child.state_id)
                      : undefined;
                    const rejectedOn =
                      isPlans && childState?.code === "rejected"
                        ? child.closed_at?.slice(0, 10)
                        : null;
                    const childName =
                      localize(
                        child as unknown as Record<string, unknown>,
                        "subject",
                      ) ||
                      child.subject_en ||
                      child.subject_ar ||
                      child.reference;
                    return (
                      <tr
                        key={child.id}
                        className="border-b border-slate-100 dark:border-slate-700/30"
                      >
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/eo/${childType?.key ?? "records"}/${child.id}`}
                            className="text-sm font-semibold whitespace-nowrap text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                          >
                            {child.reference || child.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-sm text-slate-900 dark:text-white">
                          {localize(
                            child as unknown as Record<string, unknown>,
                            "subject",
                          ) ||
                            child.subject_en ||
                            child.subject_ar ||
                            (isTasks &&
                            typeof childValues.task_text === "string"
                              ? childValues.task_text
                              : "") ||
                            "-"}
                        </td>
                        <td className="px-4 py-2.5">
                          <EoStateBadge
                            state={
                              child.state_id
                                ? stateMap.get(child.state_id)
                                : undefined
                            }
                          />
                        </td>
                        {isTasks &&
                          ["planned_percent", "completion_rate"].map((key) => {
                            return (
                              <td
                                key={key}
                                className="px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300"
                              >
                                <EoProgressMeter
                                  value={eoPercentOf(childValues[key])}
                                />
                              </td>
                            );
                          })}
                        {(isPlans || isAssignments) && (
                          <td className="px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300">
                            <EoProgressMeter
                              value={eoProgressOf(
                                isPlans ? "eo_execution_plan" : "eo_assignment",
                                childValues,
                              )}
                            />
                          </td>
                        )}
                        {isPlans && (
                          <td className="px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300">
                            <div>
                              {t("eo.detail.planVersionN", {
                                n: String(childValues.version ?? "-"),
                                defaultValue: "Version {{n}}",
                              })}
                              {rejectedOn &&
                                ` – ${t("eo.detail.planRejectedOn", {
                                  date: showDate(rejectedOn, rejectedOn),
                                  defaultValue: "Rejected on {{date}}",
                                })}`}
                            </div>
                            {childState?.code === "rejected" &&
                              typeof childValues.rejection_reason ===
                                "string" &&
                              childValues.rejection_reason && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 whitespace-pre-line">
                                  {childValues.rejection_reason}
                                </p>
                              )}
                          </td>
                        )}
                        {isAssignments && (
                          <>
                            <td className="px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300">
                              {bodyField ? (
                                <EoFieldValue
                                  field={bodyField}
                                  value={childValues.assigned_body}
                                  compact
                                  recordId={child.id}
                                />
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <EoAssignmentReceiptStatus
                                  assignment={child}
                                  receiptDate={childValues.receipt_date}
                                  dateField={receiptField}
                                />
                                {canTransition &&
                                  !childValues.receipt_date &&
                                  !child.closed_at && (
                                    <EoConfirmReceiptButton
                                      assignment={child}
                                      recordName={`${child.reference} — ${childName}`}
                                      fields={childFields}
                                    />
                                  )}
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {childrenPages > 1 && (
                <div className="flex items-center justify-between gap-3 px-1 pt-4">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {t("eo.detail.childrenPageOf", {
                      current: childrenPage,
                      total: childrenPages,
                      defaultValue: "Page {{current}} of {{total}}",
                    })}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setChildrenPage((p) => Math.max(1, p - 1))}
                      disabled={childrenPage <= 1}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:-rotate-180" />
                      {t("common.previous", "Previous")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setChildrenPage((p) => Math.min(childrenPages, p + 1))
                      }
                      disabled={childrenPage >= childrenPages}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {t("common.next", "Next")}
                      <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default EoChildTypePanel;
