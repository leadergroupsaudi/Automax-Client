import React, { useMemo, useState } from "react";
import {
  EO_PROGRESS_LEVELS,
  EO_PROGRESS_TASK_LEVELS,
} from "../../lib/eoProgress";
import { Link, useParams } from "react-router-dom";
import { EoTypeIcon } from "../../components/eo/EoTypeIcon";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  AlertCircle,
  Archive,
  GitBranch,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import {
  useEoChildren,
  useEoRecord,
  useEoTaskPlanOnlyKeys,
  useEoTaskPlanState,
  useEoTasksAcross,
  useEoRecordTypes,
  useEoEffectiveFields,
  useEoTransitions,
  useEoStateMap,
  useEoLinkedRecords,
} from "../../hooks/useEoRecords";
import { useEoHistory } from "../../hooks/useEoHistory";
import { usePermissions } from "../../hooks/usePermissions";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EoFieldValue } from "../../components/eo/EoFieldValue";
import { EoStateBadge } from "../../components/eo/EoStateBadge";
import { EoRecordFacts } from "../../components/eo/EoRecordFacts";
import { EoProgressSummary } from "../../components/eo/EoProgressSummary";
import { EoRecordComments } from "../../components/eo/EoRecordComments";
import { EoRecordEscalations } from "../../components/eo/EoRecordEscalations";
import { EoRecordHistory } from "../../components/eo/EoRecordHistory";
import { EoExecutionTracker } from "../../components/eo/EoExecutionTracker";
import { EoTransitionModal } from "../../components/eo/EoTransitionModal";
import { EoClosureReview } from "../../components/eo/EoClosureReview";
import { EoChildTypePanel } from "../../components/eo/EoChildTypePanel";
import { EoLinkedRecordsPanel } from "../../components/eo/EoLinkedRecordsPanel";
import { EoChildTabButton } from "../../components/eo/EoChildTabButton";
import { useEoLinkTypes } from "../../hooks/useEoTypes";
import { EO_PLAN_POINT_KEYS } from "../../lib/eoPlanStages";
import { eoChildLinkOptions } from "../../lib/eoLinks";
import { EoParentLink } from "../../components/eo/EoParentLink";
import { EoRecordAttachments } from "../../components/eo/EoRecordAttachments";
import { useEoRecordTracker } from "../../hooks/useEoTracker";
import type {
  EoTrackerCommitment,
  EoTrackerStatus,
} from "../../types/eoTracker";
import { EoRecordHierarchy } from "../../components/eo/EoRecordHierarchy";
import { eoAttachmentCount, flattenRecordValues } from "../../lib/eoFields";
import { eoIsBlocked } from "../../lib/eoBlocking";
import {
  EO_OBSTACLE_ACTION_CODE,
  EO_OBSTACLE_TYPE_KEY,
  eoObstacleClosed,
  eoTakesObstacle,
} from "../../lib/eoObstacle";
import {
  EO_DIRECTIVE_PEOPLE_KEYS,
  eoAssignmentPeople,
  eoCreateBlocked,
  eoPlanCreateBlock,
  type EoPlanCreateBlock,
} from "../../lib/eoAssignment";

const EO_CLOSURE_KEYS = new Set([
  "implementation_outcome",
  "actual_completion_date",
  "final_deliverables",
  "completion_evidence",
  "closure_notes",
]);
const EO_CLOSURE_STATES = new Set(["completed", "closure_rejected", "closed"]);

type TabKey =
  | "details"
  | "attachments"
  | "hierarchy"
  | "history"
  | "comments"
  | "escalations"
  | "tracker"
  | "closure"
  // One tab per child type this record can take: `child:<record type id>`.
  | `child:${string}`;

const CHILD_TAB_ORDER = [
  "eo_execution_plan",
  "eo_assignment",
  "eo_task",
  EO_OBSTACLE_TYPE_KEY,
];
const childTabRank = (key: string) => {
  const i = CHILD_TAB_ORDER.indexOf(key);
  return i === -1 ? CHILD_TAB_ORDER.length : i;
};

const EO_PREVIOUS_LINK_KEY = "eo_directive_previous";

export const EoRecordDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { typeKey, id } = useParams<{ typeKey: string; id: string }>();
  const { canEoRecordType, hasPermission } = usePermissions();
  const localize = useLocalizedField();

  const [tab, setTab] = useState<TabKey>("details");
  const [showEmpty, setShowEmpty] = useState(false);
  const [showTransitions, setShowTransitions] = useState(false);
  const [presetTransition, setPresetTransition] = useState<
    string | undefined
  >();
  const [historyPage, setHistoryPage] = useState(1);

  /** A page number belongs to the record it was chosen on; reset on change. */
  const [pagedRecordId, setPagedRecordId] = useState(id);
  if (pagedRecordId !== id) {
    setPagedRecordId(id);
    setHistoryPage(1);
  }

  const recordQuery = useEoRecord(id ?? "");
  const record = recordQuery.data?.data;

  const typesQuery = useEoRecordTypes();
  const allTypes = useMemo(
    () => typesQuery.data?.data ?? [],
    [typesQuery.data],
  );
  const typeById = useMemo(
    () => new Map(allTypes.map((rt) => [rt.id, rt])),
    [allTypes],
  );
  const recordType = record ? typeById.get(record.record_type_id) : undefined;
  const taskScope =
    record && recordType?.key === "eo_directive"
      ? { decisionId: record.id }
      : record?.parent_record_id && recordType?.key === "eo_execution_plan"
        ? { decisionId: record.parent_record_id, planId: record.id }
        : undefined;
  const scopedTaskCount = useEoTasksAcross(
    taskScope?.decisionId,
    allTypes.find((rt) => rt.key === "eo_assignment")?.id,
    allTypes.find((rt) => rt.key === "eo_task")?.id,
    taskScope?.planId,
  ).tasks.length;

  const obstaclesAcross = useEoTasksAcross(
    recordType?.key === "eo_directive" ? record?.id : undefined,
    allTypes.find((rt) => rt.key === "eo_assignment")?.id,
    allTypes.find((rt) => rt.key === EO_OBSTACLE_TYPE_KEY)?.id,
  );

  const { fields } = useEoEffectiveFields(record?.record_type_id);
  const { fields: assignmentFields } = useEoEffectiveFields(
    recordType?.key === "eo_directive"
      ? allTypes.find((rt) => rt.key === "eo_assignment")?.id
      : undefined,
  );
  const transitionsQuery = useEoTransitions(id ?? "");
  const linkTypesQuery = useEoLinkTypes();

  /**
   * Every child type this record may take (and the user may create) gets its
   * own tab, instead of one mixed "Children" tab.
   */
  const childTabs = useMemo(
    () =>
      record
        ? eoChildLinkOptions(linkTypesQuery.data?.data, record.record_type_id)
            .map((o) => ({ ...o, childType: typeById.get(o.childTypeId) }))
            .filter(
              (
                o,
              ): o is typeof o & {
                childType: NonNullable<typeof o.childType>;
              } =>
                !!o.childType &&
                !o.childType.is_abstract &&
                o.childType.is_active !== false &&
                !(
                  o.childType.key === "eo_execution_plan" &&
                  record.values?.record_kind === "directive"
                ),
            )
            .sort(
              (a, b) =>
                childTabRank(a.childType.key) - childTabRank(b.childType.key),
            )
        : [],
    [linkTypesQuery.data, record, typeById],
  );
  const isDirective = recordType?.key === "eo_directive";
  const assignmentTypeId = allTypes.find(
    (rt) => rt.key === "eo_assignment",
  )?.id;
  const assignmentsQuery = useEoChildren(
    isDirective && assignmentTypeId ? (id ?? "") : "",
    1,
    assignmentTypeId,
  );
  const activeChild = tab.startsWith("child:")
    ? childTabs.find((c) => `child:${c.childType.id}` === tab)
    : undefined;
  // A tab the new record does not have falls back to Details.
  if (
    tab.startsWith("child:") &&
    !activeChild &&
    linkTypesQuery.isSuccess &&
    !typesQuery.isLoading
  ) {
    setTab("details");
  }
  // Read whether or not the tab is open, the way the children read is: the
  // tab's badge is the server's `total_items`, and a count nothing has
  // fetched is a count the page cannot substantiate.
  const historyQuery = useEoHistory(id ?? "", historyPage);
  // Tracker query is lazy: only the record id when the tracker tab is open.
  // `useEoRecordTracker` already passes enabled: !!recordId, so undefined on
  // the other tabs keeps it idle.
  const trackerRecordId = tab === "tracker" ? id : undefined;
  const trackerQuery = useEoRecordTracker(trackerRecordId);

  const workflowIds = useMemo(
    () =>
      Array.from(
        new Set(
          allTypes.map((rt) => rt.workflow_id).filter((w): w is string => !!w),
        ),
      ),
    [allTypes],
  );
  const stateMap = useEoStateMap(workflowIds);

  // Memoised because `?? []` is a fresh array every render, which would make
  // every derived memo below it recompute on each one.
  const transitions = useMemo(
    () => transitionsQuery.data?.data ?? [],
    [transitionsQuery.data],
  );

  /**
   * How many of the offered steps can actually be run, and whether this
   * record offers none at all.
   *
   * THE BADGE COUNTS THE RUNNABLE ONES. It used to count every offered step,
   * so a record with one step that an open child blocks advertised "1" on a
   * button that led to a move the server would refuse.
   *
   * `noMoves` is gated on the query having SUCCEEDED, not on the array being
   * empty: an in-flight read also has no transitions, and telling an officer
   * "no step is available" while the answer is still on the wire is the same
   * class of lie in the other direction.
   */
  const runnableCount = useMemo(
    () => transitions.filter((tr) => !eoIsBlocked(tr)).length,
    [transitions],
  );
  const noMoves = transitionsQuery.isSuccess && transitions.length === 0;

  /**
   * The history badge, on the same terms as the children badge: the server's
   * own total, omitted rather than guessed when the read has not produced one
   * — which is also what keeps a FAILED read from advertising "0 entries", a
   * number that would say "nothing has happened" in the one case where the
   * page does not know.
   */
  const historyTotal = historyQuery.data?.total_items;

  // One field space across the columns and the `values` bag.
  const values = useMemo(
    () => (record ? flattenRecordValues(record) : {}),
    [record],
  );

  const planBlockMessage = (block: EoPlanCreateBlock | null) =>
    block === "directive"
      ? t(
          "eo.detail.planBlocked.directive",
          "A directive does not need an execution plan.",
        )
      : block === "noPlan"
        ? t(
            "eo.detail.planBlocked.noPlan",
            "This decision was registered with Plan = No plan, so it does not take an execution plan.",
          )
        : block === "draft"
          ? t(
              "eo.detail.planBlocked.draft",
              "The decision is still a draft. Move it to Send for plan preparation before adding a plan.",
            )
          : block === "rejected"
            ? t(
                "eo.detail.planBlocked.rejected",
                "The plan was rejected. Open it, edit it and resubmit it. A new plan is not needed.",
              )
            : block === "state"
              ? t(
                  "eo.detail.planBlocked.state",
                  "A plan can be added only while the decision is in Send to Plan Adding.",
                )
              : undefined;

  // Counted from the saved ids, so the badge needs no file read.
  const attachmentCount = useMemo(
    () => eoAttachmentCount(fields, values),
    [fields, values],
  );

  /**
   * Fields worth printing: everything with a definition, minus the keys the
   * header already shows (reference, state) and the two structural ids that
   * would otherwise render as raw UUIDs.
   */
  const taskPlanOnly = useEoTaskPlanOnlyKeys(
    recordType?.key,
    record?.parent_record_id,
  );
  const progressKeys = useMemo(
    () =>
      new Set<string>(
        (recordType?.key === "eo_task"
          ? EO_PROGRESS_TASK_LEVELS
          : (EO_PROGRESS_LEVELS[recordType?.key ?? ""] ?? [])
        ).map((l) => l.key),
      ),
    [recordType?.key],
  );
  const displayFields = useMemo(() => {
    const shown = fields.filter(
      (f) =>
        ![
          "reference",
          "state_id",
          "record_type_id",
          "parent_record_id",
        ].includes(f.key) &&
        !(
          f.key === "plan_required" &&
          "record_kind" in values &&
          values.record_kind !== "decision"
        ) &&
        !(taskPlanOnly.has(f.key) && !values.parent_plan) &&
        !progressKeys.has(f.key) &&
        !(isDirective && EO_CLOSURE_KEYS.has(f.key)) &&
        !(
          isDirective &&
          EO_PLAN_POINT_KEYS.has(f.key) &&
          values.plan_required !== "plan"
        ),
    );
    const lead = isDirective
      ? EO_DIRECTIVE_PEOPLE_KEYS
      : recordType?.key === EO_OBSTACLE_TYPE_KEY
        ? ["obstacle_type"]
        : [];
    return [
      ...lead.flatMap((key) => shown.filter((f) => f.key === key)),
      ...shown.filter((f) => !lead.includes(f.key)),
    ];
  }, [
    fields,
    values,
    taskPlanOnly,
    isDirective,
    progressKeys,
    recordType?.key,
  ]);
  const filledFields = useMemo(
    () =>
      displayFields.filter((f) => {
        if (isDirective && EO_DIRECTIVE_PEOPLE_KEYS.includes(f.key))
          return true;
        const v = values[f.key];
        return (
          v !== undefined &&
          v !== null &&
          v !== "" &&
          !(Array.isArray(v) && v.length === 0)
        );
      }),
    [displayFields, values, isDirective],
  );
  const closureFields = useMemo(
    () => (isDirective ? fields.filter((f) => EO_CLOSURE_KEYS.has(f.key)) : []),
    [fields, isDirective],
  );
  const recordStateCode = record?.state_id
    ? stateMap.get(record.state_id)?.code
    : undefined;
  const closureOpen =
    (!!recordStateCode && EO_CLOSURE_STATES.has(recordStateCode)) ||
    (assignmentsQuery.data?.data ?? []).some(
      (a) => Number(flattenRecordValues(a).completion_rate) >= 100,
    );

  // PUT /eo-records/:id asks for eo:update AND eo:<key>:update.
  const archived = record?.archived === true;
  const editBlocked = record?.edit_blocked === true;
  const isObstacle = recordType?.key === EO_OBSTACLE_TYPE_KEY;
  const obstacleClosed = eoObstacleClosed(
    recordType?.key,
    record,
    recordStateCode,
  );
  const obstacleAction = isObstacle
    ? transitions.find((tr) => tr.code === EO_OBSTACLE_ACTION_CODE)
    : undefined;
  const showMove =
    (!isObstacle ||
      transitions.some((tr) => tr.code !== EO_OBSTACLE_ACTION_CODE)) &&
    !(
      recordType?.key === "eo_execution_plan" &&
      recordStateCode === "rejected" &&
      transitions.every((tr) => tr.code === "resubmit")
    );
  const directObstacles = useEoChildren(
    isDirective ? (record?.id ?? "") : "",
    1,
    allTypes.find((rt) => rt.key === EO_OBSTACLE_TYPE_KEY)?.id,
  ).data?.total_items;
  const obstacleCount =
    obstaclesAcross.tasks.length + (isDirective ? (directObstacles ?? 0) : 0);
  const previousLinked = useEoLinkedRecords(
    isDirective ? (id ?? "") : "",
    EO_PREVIOUS_LINK_KEY,
  ).data?.data;
  const openAssignments = obstaclesAcross.assignments.filter((a) =>
    eoTakesObstacle(a.state_id ? stateMap.get(a.state_id)?.code : undefined),
  );
  const obstacleBlocked = isDirective
    ? openAssignments.length === 0
    : !eoTakesObstacle(recordStateCode);
  const createOwnerBlocked = (childTypeKey: string) =>
    isDirective && childTypeKey === EO_OBSTACLE_TYPE_KEY
      ? openAssignments.length > 0 &&
        openAssignments.every((a) => eoCreateBlocked(a, childTypeKey))
      : eoCreateBlocked(record, childTypeKey);
  const canUpdate =
    canEoRecordType(recordType?.key, "update") &&
    !archived &&
    !obstacleClosed &&
    !editBlocked;
  const taskPlan = useEoTaskPlanState(
    recordType?.key === "eo_task" ? record : undefined,
  );
  const isRejectedPlan =
    recordType?.key === "eo_execution_plan" && recordStateCode === "rejected";
  const editLockedReason =
    recordType?.key === "eo_task" && taskPlan.code === "submitted"
      ? t(
          "eo.detail.editLocked.taskPlanSubmitted",
          "The plan of this task has been submitted for approval, so the task cannot be edited until the plan is approved or returned.",
        )
      : recordType?.key === "eo_task" && recordStateCode === "rejected"
        ? t(
            "eo.detail.editLocked.taskPlanRejected",
            "This task belongs to a plan that was replaced by a newer version, so it is read-only.",
          )
        : recordType?.key === "eo_execution_plan" &&
            recordStateCode === "submitted"
          ? t(
              "eo.detail.editLocked.planSubmitted",
              "This plan has been submitted for approval, so it cannot be edited until it is approved or rejected.",
            )
          : isRejectedPlan && values.is_active === false
            ? t(
                "eo.detail.editLocked.planReplaced",
                "This plan was replaced by a newer version and is kept read-only.",
              )
            : isRejectedPlan && !hasPermission("eo:plans:resubmit")
              ? t(
                  "eo.detail.editLocked.planRejected",
                  "This plan was rejected. Only a user with the Resubmit Rejected Plan permission can edit and resubmit it.",
                )
              : null;
  const resubmitStep = isRejectedPlan
    ? transitions.find((tr) => tr.code === "resubmit")
    : undefined;
  // POST /eo-records/:id/transition asks for eo:transition AND the type's
  // UPDATE code — a transition is a write. There is no eo:<key>:transition.
  const canTransition =
    canEoRecordType(recordType?.key, "transition") && !archived;

  const registerPath = typeKey ? `/eo/${typeKey}` : "/eo/records";

  const assignmentPeople = eoAssignmentPeople(recordType?.key, values);
  if (recordQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (recordQuery.error || !record) {
    return (
      <div className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <div>
            <h3 className="text-sm font-medium text-red-800 dark:text-red-300">
              {t("eo.detail.notFound", "Record not found")}
            </h3>
            <p className="mt-1 text-sm text-red-700 dark:text-red-400">
              {t(
                "eo.detail.notFoundHint",
                "It may have been removed, or you may not be allowed to see it.",
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const subject =
    localize(record as unknown as Record<string, unknown>, "subject") ||
    record.subject_en ||
    record.subject_ar ||
    record.reference;

  const tabClass = (key: TabKey) =>
    `inline-flex shrink-0 items-center gap-1.5 relative whitespace-nowrap px-2.5 py-3 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 ${
      tab === key
        ? "font-medium text-blue-600 dark:text-blue-400 after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-blue-600 dark:after:bg-blue-400"
        : "text-slate-600 dark:text-slate-400 enabled:hover:text-slate-900 dark:enabled:hover:text-slate-200"
    }`;
  const tabDivider = (
    <span
      aria-hidden="true"
      className="mx-2 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700"
    />
  );

  return (
    <div className="space-y-4">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link
          to={registerPath}
          className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-rotate-180" />
          {recordType
            ? localize(
                recordType as unknown as Record<string, unknown>,
                "name",
              ) || recordType.name
            : t("eo.title", "Executive Office register")}
        </Link>
      </div>

      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs px-5 py-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <EoTypeIcon typeKey={recordType?.key} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {record.reference}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="min-w-0 break-words text-xl font-semibold text-slate-900 dark:text-white">
                  {subject}
                </h1>
                <EoStateBadge
                  state={
                    record.state_id ? stateMap.get(record.state_id) : undefined
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5 flex-shrink-0">
            <div className="flex items-center gap-2">
              {/*
                THE MOVE CONTROL TELLS THE TRUTH BEFORE IT IS PRESSED.

                A record with no step at all out of its current state — 23 of
                the 48 in the pilot register — used to carry the same primary
                call to action as every other record, which opened a modal
                that said "nothing". So when the read has come back empty the
                control is muted and marked unavailable, and the reason sits
                beside it as ordinary text.

                IT IS `aria-disabled`, NOT `disabled`. A disabled button is
                removed from the tab order, so a keyboard or screen-reader
                user could never reach it to be told why — the officer most in
                need of the explanation would be the one who could not get it.
                This one stays focusable, announces itself as unavailable, and
                is described by the sentence below it. Nothing opens, because
                there is no handler to open it.
              */}
              {canTransition && obstacleAction && (
                <button
                  type="button"
                  onClick={() => {
                    setPresetTransition(obstacleAction.id);
                    setShowTransitions(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                >
                  {t("eo.obstacle.recordAction", "Action")}
                </button>
              )}
              {canTransition &&
                showMove &&
                !(editBlocked && noMoves) &&
                (noMoves ? (
                  <button
                    type="button"
                    aria-disabled="true"
                    aria-describedby="eo-no-moves-reason"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-500 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-not-allowed"
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("eo.detail.move", "Send")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPresetTransition(undefined);
                      setShowTransitions(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      runnableCount > 0
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "border border-slate-500 dark:border-slate-500 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                    }`}
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("eo.detail.move", "Send")}
                    {runnableCount > 0 && (
                      <span className="ms-1 inline-flex items-center px-1.5 rounded-full bg-white/20 text-xs tabular-nums">
                        {runnableCount}
                      </span>
                    )}
                  </button>
                ))}
              {canUpdate && typeKey && editLockedReason && (
                <button
                  type="button"
                  aria-disabled="true"
                  title={editLockedReason}
                  onClick={() => toast.error(editLockedReason)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg text-sm font-medium cursor-not-allowed"
                >
                  <Pencil className="w-4 h-4" />
                  {t("common.edit")}
                </button>
              )}
              {canUpdate && typeKey && !editLockedReason && (
                <Link
                  to={`/eo/${typeKey}/${record.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-sm font-medium transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  {t("common.edit")}
                </Link>
              )}
              {canTransition && resubmitStep && (
                <button
                  type="button"
                  onClick={() => {
                    setPresetTransition(resubmitStep.id);
                    setShowTransitions(true);
                  }}
                  title={t(
                    "eo.detail.resubmitPlanHint",
                    "Sends this plan back for approval. Edit the plan and its tasks first.",
                  )}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  {t("eo.detail.resubmitPlan", "Resubmit")}
                </button>
              )}
            </div>
            {canTransition && showMove && noMoves && (
              <p
                id="eo-no-moves-reason"
                className="text-xs text-slate-700 dark:text-slate-300 sm:text-end"
              >
                {editBlocked
                  ? t(
                      "eo.detail.ownerOnly",
                      "Only the owner can work on this record.",
                    )
                  : t(
                      "eo.detail.noMoves",
                      "No step is available from this state.",
                    )}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-x-10 gap-y-4 border-t border-slate-100 dark:border-slate-700/60 pt-4">
          <EoRecordFacts
            record={record}
            state={record.state_id ? stateMap.get(record.state_id) : undefined}
            stateMap={stateMap}
            typeById={typeById}
          />
          <EoProgressSummary
            typeKey={recordType?.key}
            values={values}
            fields={fields.filter(
              (f) => !(taskPlanOnly.has(f.key) && !values.parent_plan),
            )}
          />
        </div>
      </div>

      {archived && (
        <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4">
          <div className="flex items-center gap-3">
            <Archive className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {t("eo.detail.archivedTitle")}
              </h3>
              <p className="mt-0.5 text-sm text-amber-700 dark:text-amber-400">
                {t("eo.detail.archivedHint")}
              </p>
            </div>
          </div>
        </div>
      )}

      {obstacleClosed && !archived && (
        <p
          role="status"
          className="rounded-lg border border-slate-200 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-sm text-slate-700 dark:text-slate-300"
        >
          {t(
            "eo.obstacle.closedHint",
            "This obstacle is closed and read-only.",
          )}
        </p>
      )}

      {/* Tabs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs overflow-hidden">
        <div
          className="flex items-center overflow-x-auto scrollbar-hide border-b border-slate-200 dark:border-slate-700/60 px-2.5"
          onClick={(e) =>
            (e.target as HTMLElement)
              .closest("button")
              ?.scrollIntoView({ block: "nearest", inline: "nearest" })
          }
        >
          <button
            onClick={() => setTab("details")}
            className={tabClass("details")}
          >
            {t("eo.detail.tabs.details", "Details")}
          </button>
          <button
            onClick={() => setTab("attachments")}
            className={tabClass("attachments")}
          >
            {t("eo.detail.tabs.attachments", "Attachments")}
            {attachmentCount > 0 && (
              <span className="text-xs tabular-nums opacity-70">
                {attachmentCount}
              </span>
            )}
          </button>
          {(childTabs.length > 0 || closureFields.length > 0) && tabDivider}
          {childTabs.length > 0 && (
            <div
              className="flex shrink-0 items-center"
              role="group"
              aria-label={t("eo.detail.tabs.childGroup", "Child records")}
            >
              {childTabs.map((c) => (
                <EoChildTabButton
                  key={c.childType.id}
                  recordId={record.id}
                  childType={c.childType}
                  count={
                    taskScope && c.childType.key === "eo_task"
                      ? scopedTaskCount
                      : isDirective && c.childType.key === EO_OBSTACLE_TYPE_KEY
                        ? obstacleCount
                        : c.linkType.key === EO_PREVIOUS_LINK_KEY
                          ? previousLinked?.length
                          : undefined
                  }
                  label={
                    c.childType.key === EO_OBSTACLE_TYPE_KEY
                      ? t("eo.detail.tabs.obstacles", "Delays and Obstacles")
                      : undefined
                  }
                  active={tab === `child:${c.childType.id}`}
                  className={tabClass(`child:${c.childType.id}`)}
                  onClick={() => setTab(`child:${c.childType.id}`)}
                />
              ))}
            </div>
          )}
          {closureFields.length > 0 && (
            <button
              onClick={() => closureOpen && setTab("closure")}
              disabled={!closureOpen}
              title={
                closureOpen
                  ? undefined
                  : t(
                      "eo.detail.closureLocked",
                      "Opens once an assignment's tasks reach 100%.",
                    )
              }
              className={`${tabClass("closure")} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {t("eo.detail.tabs.closure", "Closure Requirements")}
            </button>
          )}
          {tabDivider}
          <button
            onClick={() => setTab("hierarchy")}
            className={tabClass("hierarchy")}
          >
            {t("eo.detail.tabs.hierarchy", "Hierarchy")}
          </button>
          <button
            onClick={() => setTab("history")}
            className={tabClass("history")}
          >
            {t("eo.detail.tabs.history", "History")}
            {typeof historyTotal === "number" && historyTotal > 0 && (
              <span className="text-xs tabular-nums opacity-70">
                {historyTotal}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("comments")}
            className={tabClass("comments")}
          >
            {t("eo.detail.tabs.comments", "Comments")}
          </button>
          <button
            onClick={() => setTab("escalations")}
            className={tabClass("escalations")}
          >
            {t("eo.detail.tabs.escalations", "Escalation Log")}
          </button>
          <button
            onClick={() => setTab("tracker")}
            className={tabClass("tracker")}
          >
            {t("eo.detail.tabs.tracker", "Executive Tracker")}
          </button>
        </div>

        {tab === "tracker" ? (
          <div className="p-5">
            {(() => {
              const tr = trackerQuery.data?.data;
              const withStatus = (
                item: EoTrackerCommitment,
              ): EoTrackerCommitment => {
                const st = item.state_id
                  ? stateMap.get(item.state_id)
                  : undefined;
                const status: EoTrackerStatus =
                  item.closed_at || st?.state_type === "terminal"
                    ? "done"
                    : item.overdue
                      ? "overdue"
                      : !st || st.state_type === "initial"
                        ? "not_started"
                        : "in_progress";
                return {
                  ...item,
                  status: item.status ?? status,
                  tasks: item.tasks?.map(withStatus),
                };
              };
              const rows = (
                tr
                  ? [
                      ...(tr.stages ?? []).flatMap((s) => s.assignments ?? []),
                      ...(tr.assignments_without_stage ?? []),
                      ...(tr.direct_tasks ?? []),
                    ]
                  : []
              ).map((item) => withStatus(item as EoTrackerCommitment));
              return (
                <EoExecutionTracker
                  rows={rows}
                  isLoading={trackerQuery.isLoading}
                  error={trackerQuery.error}
                  hideOrigin
                />
              );
            })()}
          </div>
        ) : tab === "comments" ? (
          <div className="p-5">
            <EoRecordComments
              recordId={record.id}
              canComment={
                canEoRecordType(recordType?.key, "update") && !archived
              }
              typeById={typeById}
            />
          </div>
        ) : tab === "escalations" ? (
          <EoRecordEscalations
            recordId={record.id}
            reference={record.reference}
          />
        ) : tab === "history" ? (
          <div className="p-5">
            <EoRecordHistory
              query={historyQuery}
              page={historyPage}
              onPageChange={setHistoryPage}
              fields={fields}
            />
          </div>
        ) : tab === "attachments" ? (
          <div className="p-5">
            <EoRecordAttachments
              record={record}
              fields={fields}
              values={values}
              canUpdate={canUpdate}
            />
          </div>
        ) : tab === "closure" ? (
          <div className="p-5 space-y-4">
            {!recordStateCode || !EO_CLOSURE_STATES.has(recordStateCode) ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t(
                  "eo.detail.closureHint",
                  "Use Move → Request closure to submit the outcome, deliverables and evidence.",
                )}
              </p>
            ) : null}
            <dl className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-x-8 gap-y-4">
              {closureFields.map((field) => (
                <div
                  key={field.key}
                  className={
                    field.kind === "long_text" ? "col-span-full" : undefined
                  }
                >
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {localize(
                      field as unknown as Record<string, unknown>,
                      "label",
                    ) || field.key}
                  </dt>
                  <dd className="text-sm">
                    <EoFieldValue
                      field={field}
                      value={values[field.key]}
                      recordId={record.id}
                    />
                  </dd>
                </div>
              ))}
            </dl>
            <EoClosureReview
              record={record}
              recordName={`${record.reference} — ${subject}`}
              fields={fields}
              assignments={obstaclesAcross.assignments}
              assignmentFields={assignmentFields}
              stateMap={stateMap}
              transitions={canTransition ? transitions : []}
              transitionsQuery={transitionsQuery}
            />
          </div>
        ) : tab === "hierarchy" ? (
          <div className="p-5">
            <EoRecordHierarchy recordId={record.id} stateMap={stateMap} />
          </div>
        ) : tab === "details" ? (
          <div className="p-5">
            <dl className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-x-8 gap-y-4">
              {/*
                First in the grid, because where a record sits in the hierarchy
                frames everything under it. Absent entirely on a root record —
                an empty "Parent: none" row is noise on the three types that
                can never have one.
              */}
              {record?.parent_record_id && (
                <EoParentLink parentId={record.parent_record_id} />
              )}
              {(showEmpty ? displayFields : filledFields).map((field) => (
                <div
                  key={field.key}
                  className={
                    field.kind === "long_text" ? "col-span-full" : undefined
                  }
                >
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {localize(
                      field as unknown as Record<string, unknown>,
                      "label",
                    ) || field.key}
                  </dt>
                  <dd className="text-sm">
                    <EoFieldValue
                      field={field}
                      value={values[field.key]}
                      recordId={record.id}
                    />
                  </dd>
                </div>
              ))}
              {displayFields.length === 0 && (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t("eo.detail.noFields", "This type defines no fields.")}
                </p>
              )}
            </dl>
            {filledFields.length < displayFields.length && (
              <button
                type="button"
                aria-expanded={showEmpty}
                onClick={() => setShowEmpty((v) => !v)}
                className="mt-5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {showEmpty
                  ? t("eo.detail.hideEmpty", "Hide empty fields")
                  : t("eo.detail.showEmpty", {
                      n: displayFields.length - filledFields.length,
                      defaultValue: "Show empty fields ({{n}})",
                    })}
              </button>
            )}
          </div>
        ) : activeChild?.linkType.key === EO_PREVIOUS_LINK_KEY ? (
          <EoLinkedRecordsPanel
            key={`${record.id}:linked`}
            recordId={record.id}
            linkTypeKey={activeChild.linkType.key}
            typeKey={activeChild.childType.key}
            stateMap={stateMap}
          />
        ) : activeChild ? (
          <EoChildTypePanel
            taskScope={taskScope}
            key={`${record.id}:${activeChild.childType.id}`}
            recordId={record.id}
            childType={activeChild.childType}
            linkType={activeChild.linkType}
            canCreate={
              canEoRecordType(activeChild.childType.key, "create") && !archived
            }
            createOwnerBlocked={createOwnerBlocked(activeChild.childType.key)}
            createBlockedReason={
              activeChild.childType.key === EO_OBSTACLE_TYPE_KEY
                ? obstacleBlocked
                  ? isDirective
                    ? t(
                        "eo.obstacle.noneActive",
                        "An obstacle can be reported once an assignment is Active.",
                      )
                    : t(
                        "eo.obstacle.notActive",
                        "An obstacle can be reported only while this assignment is Active.",
                      )
                  : undefined
                : activeChild.childType.key === "eo_task" && isDirective
                  ? t(
                      "eo.detail.taskUnderAssignment",
                      "Tasks are added under an assignment. Open the Assignment tab, open the assignment and add the task there.",
                    )
                  : planBlockMessage(
                      eoPlanCreateBlock(
                        activeChild.childType.key,
                        record.state_id
                          ? stateMap.get(record.state_id)?.code
                          : undefined,
                        values,
                      ),
                    )
            }
            canTransition={
              canEoRecordType(activeChild.childType.key, "transition") &&
              !archived
            }
            typeById={typeById}
            stateMap={stateMap}
          />
        ) : null}
      </div>

      {canTransition && (
        <EoTransitionModal
          recordId={record.id}
          recordName={`${record.reference} — ${subject}`}
          transitions={transitions}
          transitionsQuery={transitionsQuery}
          fields={fields}
          editPath={
            canUpdate && typeKey && !editLockedReason
              ? `/eo/${typeKey}/${record.id}/edit`
              : undefined
          }
          usersOfBody={assignmentPeople.usersOfBody}
          defaults={assignmentPeople.defaults}
          presetTransitionId={presetTransition}
          title={
            presetTransition
              ? isObstacle
                ? t("eo.obstacle.recordAction", "Action")
                : t("eo.detail.resubmitPlan", "Resubmit")
              : undefined
          }
          successMessage={
            presetTransition
              ? isObstacle
                ? t(
                    "eo.obstacle.actionSaved",
                    "Action recorded. The obstacle is closed.",
                  )
                : t(
                    "eo.detail.planResubmitted",
                    "The plan was sent back for approval.",
                  )
              : undefined
          }
          isOpen={showTransitions}
          onClose={() => setShowTransitions(false)}
        />
      )}
    </div>
  );
};

export default EoRecordDetailPage;
