import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  AlertCircle,
  Archive,
  CalendarClock,
  GitBranch,
  Paperclip,
  Pencil,
} from "lucide-react";
import {
  useEoRecord,
  useEoRecordTypes,
  useEoEffectiveFields,
  useEoTransitions,
  useEoStateMap,
  useUpdateEoRecord,
} from "../../hooks/useEoRecords";
import { toast } from "sonner";
import {
  EoDelayReasonModal,
  type EoDelayKey,
  type EoDelayValues,
} from "../../components/eo/EoDelayReasonModal";
import { useEoHistory } from "../../hooks/useEoHistory";
import { usePermissions } from "../../hooks/usePermissions";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EoFieldValue } from "../../components/eo/EoFieldValue";
import { EoStateBadge } from "../../components/eo/EoStateBadge";
import { EoRecordFacts } from "../../components/eo/EoRecordFacts";
import { EoRecordHistory } from "../../components/eo/EoRecordHistory";
import { EoExecutionTracker } from "../../components/eo/EoExecutionTracker";
import { EoTransitionModal } from "../../components/eo/EoTransitionModal";
import { EoChildTypePanel } from "../../components/eo/EoChildTypePanel";
import { EoChildTabButton } from "../../components/eo/EoChildTabButton";
import { useEoLinkTypes } from "../../hooks/useEoTypes";
import { eoChildLinkOptions } from "../../lib/eoLinks";
import { EoParentLink } from "../../components/eo/EoParentLink";
import { EoRecordAttachments } from "../../components/eo/EoRecordAttachments";
import { useEoRecordTracker } from "../../hooks/useEoTracker";
import type {
  EoTrackerCommitment,
  EoTrackerStatus,
} from "../../types/eoTracker";
import { EoRecordHierarchy } from "../../components/eo/EoRecordHierarchy";
import {
  eoAttachmentCount,
  eoErrorMessage,
  eoFieldErrorMap,
  flattenRecordValues,
} from "../../lib/eoFields";
import { eoIsBlocked } from "../../lib/eoBlocking";
import { eoAssignmentPeople } from "../../lib/eoAssignment";

type TabKey =
  | "details"
  | "attachments"
  | "hierarchy"
  | "history"
  | "tracker"
  // One tab per child type this record can take: `child:<record type id>`.
  | `child:${string}`;

export const EoRecordDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { typeKey, id } = useParams<{ typeKey: string; id: string }>();
  const { canEoRecordType } = usePermissions();
  const localize = useLocalizedField();

  const [tab, setTab] = useState<TabKey>("details");
  const [showTransitions, setShowTransitions] = useState(false);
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

  const { fields } = useEoEffectiveFields(record?.record_type_id);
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
              } => !!o.childType && !o.childType.is_abstract,
            )
        : [],
    [linkTypesQuery.data, record, typeById],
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
  const displayFields = useMemo(
    () =>
      fields.filter(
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
          ),
      ),
    [fields, values],
  );

  // PUT /eo-records/:id asks for eo:update AND eo:<key>:update.
  const archived = record?.archived === true;
  const canUpdate = canEoRecordType(recordType?.key, "update") && !archived;
  // POST /eo-records/:id/transition asks for eo:transition AND the type's
  // UPDATE code — a transition is a write. There is no eo:<key>:transition.
  const canTransition =
    canEoRecordType(recordType?.key, "transition") && !archived;

  const registerPath = typeKey ? `/eo/${typeKey}` : "/eo/records";

  const assignmentPeople = eoAssignmentPeople(recordType?.key, values);
  const updateRecord = useUpdateEoRecord();
  const textOf = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const takesDelay =
    fields.some((f) => f.key === "delay_reason") &&
    fields.some((f) => f.key === "corrective_action");
  const delayMissing =
    !!record?.late &&
    takesDelay &&
    (!textOf(values.delay_reason) || !textOf(values.corrective_action));
  const asksDelay = delayMissing && canUpdate;
  const [delayOpen, setDelayOpen] = useState(false);
  const [delayPromptedFor, setDelayPromptedFor] = useState<string | null>(null);
  const [delayDraft, setDelayDraft] = useState<EoDelayValues>({
    delay_reason: "",
    corrective_action: "",
  });
  const [delayErrors, setDelayErrors] = useState<
    Partial<Record<EoDelayKey, string>>
  >({});
  const openDelay = () => {
    setDelayDraft({
      delay_reason: textOf(values.delay_reason),
      corrective_action: textOf(values.corrective_action),
    });
    setDelayErrors({});
    setDelayOpen(true);
  };
  if (asksDelay && record && delayPromptedFor !== record.id) {
    setDelayPromptedFor(record.id);
    openDelay();
  }
  const saveDelay = async () => {
    if (!record) return;
    const next: Partial<Record<EoDelayKey, string>> = {};
    if (!delayDraft.delay_reason.trim()) {
      next.delay_reason = t(
        "eo.form.lateReasonRequired",
        "This item is past its due date. Give the reason for the delay.",
      );
    }
    if (!delayDraft.corrective_action.trim()) {
      next.corrective_action = t(
        "eo.form.lateActionRequired",
        "This item is past its due date. Give the corrective action: what will be done to finish it.",
      );
    }
    if (Object.keys(next).length > 0) {
      setDelayErrors(next);
      return;
    }
    try {
      await updateRecord.mutateAsync({
        id: record.id,
        data: {
          record_type_id: record.record_type_id,
          values: {
            delay_reason: delayDraft.delay_reason.trim(),
            corrective_action: delayDraft.corrective_action.trim(),
          },
        },
      });
      setDelayOpen(false);
      toast.success(
        t("eo.delayReason.saved", "The reason for the delay is saved."),
      );
    } catch (error: unknown) {
      const apiErrors = eoFieldErrorMap(error);
      const own = {
        delay_reason: apiErrors.delay_reason,
        corrective_action: apiErrors.corrective_action,
      };
      if (own.delay_reason || own.corrective_action) {
        setDelayErrors(own);
        return;
      }
      toast.error(
        eoErrorMessage(
          error,
          t(
            "eo.delayReason.failed",
            "The reason could not be saved. Try again.",
          ),
        ),
      );
    }
  };

  if (recordQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (recordQuery.error || !record) {
    return (
      <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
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
    `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
      tab === key
        ? "border-blue-600 text-blue-600 dark:text-blue-400"
        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
    }`;

  return (
    <div className="space-y-6 animate-fade-in">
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
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                {subject}
              </h1>
              <EoStateBadge
                state={
                  record.state_id ? stateMap.get(record.state_id) : undefined
                }
              />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              {record.reference}
            </p>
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
              {canTransition &&
                (noMoves ? (
                  <button
                    type="button"
                    aria-disabled="true"
                    aria-describedby="eo-no-moves-reason"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-500 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-not-allowed"
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("eo.detail.move", "Move")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowTransitions(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      runnableCount > 0
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "border border-slate-500 dark:border-slate-500 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                    }`}
                  >
                    <GitBranch className="w-4 h-4" aria-hidden="true" />
                    {t("eo.detail.move", "Move")}
                    {runnableCount > 0 && (
                      <span className="ms-1 inline-flex items-center px-1.5 rounded-full bg-white/20 text-xs tabular-nums">
                        {runnableCount}
                      </span>
                    )}
                  </button>
                ))}
              {canUpdate && typeKey && (
                <Link
                  to={`/eo/${typeKey}/${record.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-sm font-medium transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                  {t("common.edit")}
                </Link>
              )}
            </div>
            {canTransition && noMoves && (
              <p
                id="eo-no-moves-reason"
                className="text-xs text-slate-700 dark:text-slate-300 sm:text-end"
              >
                {t(
                  "eo.detail.noMoves",
                  "No step is available from this state.",
                )}
              </p>
            )}
          </div>
        </div>
        <EoRecordFacts
          record={record}
          state={record.state_id ? stateMap.get(record.state_id) : undefined}
          stateMap={stateMap}
          typeById={typeById}
        />
      </div>

      {delayMissing && (
        <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-900/20 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <CalendarClock className="w-5 h-5 shrink-0 text-red-600 dark:text-red-400" />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-medium text-red-800 dark:text-red-300">
                {t("eo.delayReason.title", "This item is late")}
              </h3>
              <p className="mt-0.5 text-sm text-red-700 dark:text-red-400">
                {canUpdate
                  ? t(
                      "eo.delayReason.missing",
                      "The reason for the delay and the corrective action are required before it can be updated.",
                    )
                  : t(
                      "eo.delayReason.missingOther",
                      "The reason for the delay and the corrective action have not been given yet.",
                    )}
              </p>
            </div>
            {canUpdate && (
              <button
                type="button"
                onClick={openDelay}
                className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-center rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                {t("eo.delayReason.give", "Give the reason")}
              </button>
            )}
          </div>
        </div>
      )}

      {archived && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4">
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

      {/* Tabs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        <div className="flex border-b border-slate-200 dark:border-slate-700/60 px-3">
          <button
            onClick={() => setTab("details")}
            className={tabClass("details")}
          >
            {t("eo.detail.tabs.details", "Details")}
          </button>
          <button
            onClick={() => setTab("attachments")}
            className={`${tabClass("attachments")} inline-flex items-center gap-1.5`}
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
            {t("eo.detail.tabs.attachments", "Attachments")}
            {attachmentCount > 0 && (
              <span className="ms-0.5 inline-flex items-center px-1.5 rounded-full bg-slate-500/10 text-xs tabular-nums">
                {attachmentCount}
              </span>
            )}
          </button>
          {childTabs.length > 0 && (
            <div
              className="flex items-stretch mx-2 my-1.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-500/10 ring-1 ring-indigo-200/70 dark:ring-indigo-400/20"
              role="group"
              aria-label={t("eo.detail.tabs.childGroup", "Child records")}
            >
              {childTabs.map((c) => (
                <EoChildTabButton
                  key={c.childType.id}
                  recordId={record.id}
                  childType={c.childType}
                  active={tab === `child:${c.childType.id}`}
                  onClick={() => setTab(`child:${c.childType.id}`)}
                />
              ))}
            </div>
          )}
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
              <span className="ms-2 inline-flex items-center px-1.5 rounded-full bg-slate-500/10 text-xs tabular-nums">
                {historyTotal}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("tracker")}
            className={tabClass("tracker")}
          >
            {t("eo.detail.tabs.tracker", "Executive Tracker")}
          </button>
        </div>

        {tab === "tracker" ? (
          <div className="p-6">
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
        ) : tab === "history" ? (
          <div className="p-6">
            <EoRecordHistory
              query={historyQuery}
              page={historyPage}
              onPageChange={setHistoryPage}
              fields={fields}
            />
          </div>
        ) : tab === "attachments" ? (
          <div className="p-6">
            <EoRecordAttachments
              record={record}
              fields={fields}
              values={values}
              canUpdate={canUpdate}
            />
          </div>
        ) : tab === "hierarchy" ? (
          <div className="p-6">
            <EoRecordHierarchy recordId={record.id} stateMap={stateMap} />
          </div>
        ) : tab === "details" ? (
          <div className="p-6">
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
              {/*
                First in the grid, because where a record sits in the hierarchy
                frames everything under it. Absent entirely on a root record —
                an empty "Parent: none" row is noise on the three types that
                can never have one.
              */}
              {record?.parent_record_id && (
                <EoParentLink parentId={record.parent_record_id} />
              )}
              {displayFields.map((field) => (
                <div
                  key={field.key}
                  className={
                    field.kind === "long_text" ? "md:col-span-2" : undefined
                  }
                >
                  <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    {localize(
                      field as unknown as Record<string, unknown>,
                      "label",
                    ) || field.key}
                  </dt>
                  <dd>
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
          </div>
        ) : activeChild ? (
          <EoChildTypePanel
            key={`${record.id}:${activeChild.childType.id}`}
            recordId={record.id}
            childType={activeChild.childType}
            linkType={activeChild.linkType}
            canCreate={
              canEoRecordType(activeChild.childType.key, "create") && !archived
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
            canUpdate && typeKey
              ? `/eo/${typeKey}/${record.id}/edit`
              : undefined
          }
          usersOfBody={assignmentPeople.usersOfBody}
          defaults={assignmentPeople.defaults}
          isOpen={showTransitions}
          onClose={() => setShowTransitions(false)}
        />
      )}

      {canUpdate && takesDelay && (
        <EoDelayReasonModal
          isOpen={delayOpen}
          dueDate={record.due_date}
          now={recordQuery.dataUpdatedAt}
          values={delayDraft}
          errors={delayErrors}
          submitting={updateRecord.isPending}
          onChange={(patch) => {
            setDelayDraft((prev) => ({ ...prev, ...patch }));
            setDelayErrors((prev) => ({
              ...prev,
              ...Object.fromEntries(
                Object.keys(patch).map((k) => [k, undefined]),
              ),
            }));
          }}
          onCancel={() => setDelayOpen(false)}
          onConfirm={() => void saveDelay()}
        />
      )}
    </div>
  );
};

export default EoRecordDetailPage;
