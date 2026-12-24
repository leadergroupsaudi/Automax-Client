import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { X, ArrowRight, AlertCircle, Loader2, RotateCw } from "lucide-react";
import { toast } from "sonner";
import {
  eoKeys,
  useEoRecord,
  useExecuteEoTransition,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import {
  eoErrorMessage,
  eoFieldErrorMap,
  eoRefusalMessage,
  isStampedField,
  eoFieldRequiredNow,
  flattenRecordValues,
} from "../../lib/eoFields";
import {
  eoBlockedRefusal,
  eoTransitionBlock,
  type EoBlock,
} from "../../lib/eoBlocking";
import { EoBlockedReason } from "./EoBlockedReason";
import { EoFieldInput } from "./EoFieldInput";
import type { TransitionFieldChange } from "../../types";
import type {
  EoAvailableTransition,
  EoFieldDefinition,
  EoTransitionRequest,
  EoValues,
} from "../../types/eoRecord";

interface EoTransitionModalProps {
  recordId: string;
  recordName: string;
  transitions: EoAvailableTransition[];
  /**
   * The read that produced `transitions`, so an EMPTY ARRAY can be told from
   * a FAILED READ.
   *
   * The page already gates its own "No step is available from this state."
   * on `transitionsQuery.isSuccess`, because claiming no step exists while
   * the answer is still on the wire is a lie in the other direction. The
   * modal branched on bare `transitions.length === 0` and so made exactly
   * that claim on BOTH a failed read and a read still in flight: a sentence
   * about the workflow when the truth was about the network. `isLoading` is
   * carried for the second of those — the Move control is pressable before
   * the first answer lands.
   */
  transitionsQuery: Pick<
    UseQueryResult<unknown, unknown>,
    "isError" | "isLoading" | "isFetching" | "refetch"
  >;
  /**
   * The record type's effective field definitions. A declared field change
   * names a field KEY; the definition is what says which control to draw.
   */
  fields: EoFieldDefinition[];
  /** Where to send a user who must supply a value this modal cannot take. */
  editPath?: string;
  usersOfBody?: Record<string, string | null>;
  defaults?: EoValues;
  presetTransitionId?: string;
  title?: string;
  successMessage?: string;
  isOpen: boolean;
  onClose: () => void;
}

interface EoChangeField {
  change: TransitionFieldChange;
  field: EoFieldDefinition;
}

/**
 * EO counterpart of goals/MetricTransitionModal.
 *
 * Two deliberate departures from that model, both forced by the EO API:
 *
 *  - There is no `can_execute` flag to filter on. GET /eo-records/:id/
 *    transitions returns bare WorkflowTransition objects that the transition
 *    service has ALREADY narrowed to what this actor may run, so filtering on
 *    a field that does not exist would empty the list.
 *  - `requirements` is only present when the workflow configures any, so
 *    comment-required is treated as false when absent.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WHY THERE ARE TWO WAYS TO SUPPLY A FIELD, AND WHY NEITHER WORKS ALONE
 * ────────────────────────────────────────────────────────────────────────────
 * A transition can be refused for a missing field value in two different
 * ways, and only one of them can be answered from this modal:
 *
 *  1. THE TRANSITION DECLARES THE FIELD. transition.field_changes names it,
 *     and services.applyFieldChanges demands a value for every declared
 *     change whose is_required is set. Those keys — and ONLY those keys — may
 *     appear in the request's `values`: an undeclared key is refused outright
 *     with "is not a field this transition may change", because a transition
 *     is the form its configuration describes, not a second edit path around
 *     the field rules. These are rendered here, below the comment.
 *
 *  2. THE TARGET STATE REQUIRES THE FIELD. ValidateRecordValues runs against
 *     the state being ENTERED, so a field carrying required_at_state can be
 *     reported missing although this transition declares no change for it.
 *     That value cannot be supplied here — it would hit the undeclared-key
 *     refusal above — and the edit form is the only place it can be set. So
 *     the server's own message is shown verbatim, with a link to that form.
 *
 * Posting only {transition_id, comment}, as this component did, made case 1
 * impossible to complete, and reported both cases as "Failed to execute
 * transition" because the refusal carries a field map and no message.
 */
const ATTACHMENTS_KEY = "attachments";

export const EoTransitionModal: React.FC<EoTransitionModalProps> = ({
  recordId,
  recordName,
  transitions,
  transitionsQuery,
  fields,
  editPath,
  usersOfBody,
  defaults,
  presetTransitionId,
  title,
  successMessage,
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const [chosenTransitionId, setSelectedTransitionId] = useState<string | null>(
    null,
  );
  const selectedTransitionId = presetTransitionId ?? chosenTransitionId;
  const [comment, setComment] = useState("");
  const [values, setValues] = useState<EoValues>({});
  const [files, setFiles] = useState<string[]>([]);
  /** Per-field messages, from the client's own check or from the server. */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  /**
   * Server messages for keys this modal has no control for — case 2 above.
   * Held apart from fieldErrors so they cannot be silently dropped.
   */
  const [elsewhereErrors, setElsewhereErrors] = useState<
    Record<string, string>
  >({});
  /**
   * The server's one-line `error`, which a validation refusal now carries
   * ALONGSIDE `errors` (handlers.eoFieldErrors / eoFieldErrorSummary).
   *
   * It is a HEADLINE, not the answer: it is built from the field map, sorted,
   * and CAPPED AT THREE fields, so on a refusal naming more it says "…and 2
   * more". The `errors` map is the authoritative list and is what gets
   * rendered per field; this only tells the reader what kind of refusal they
   * are looking at, above controls that may be scrolled out of view.
   */
  const [headline, setHeadline] = useState("");
  /**
   * The server's 409 for a move that was offered when the page loaded and is
   * blocked now. Held in its own state, NOT merged into `headline`, so the
   * field-error panel Plan 5 verified keeps its own channel and neither
   * refusal can overwrite the other.
   */
  const [refusedBlock, setRefusedBlock] = useState<EoBlock | null>(null);
  const executeTransition = useExecuteEoTransition();
  const queryClient = useQueryClient();

  /**
   * The steps that can be run now, and the steps that are offered but blocked
   * by an open child. A blocked step is NOT filtered out: the officer is told
   * it exists and why it cannot be made, which is the whole point — it is
   * simply not a control.
   */
  const runnable = useMemo(
    () => transitions.filter((tr) => eoTransitionBlock(tr) === null),
    [transitions],
  );
  const blocked = useMemo(
    () =>
      transitions
        .map((tr) => ({ tr, block: eoTransitionBlock(tr) }))
        .filter(
          (entry): entry is { tr: EoAvailableTransition; block: EoBlock } =>
            entry.block !== null &&
            (!presetTransitionId || entry.tr.id === presetTransitionId),
        ),
    [transitions, presetTransitionId],
  );

  const selectedTransition = useMemo(
    () => runnable.find((tr) => tr.id === selectedTransitionId) ?? null,
    [runnable, selectedTransitionId],
  );

  const fieldByKey = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );

  const [fieldElsewhere, conditionErrors] = useMemo(() => {
    const onFields: [string, string][] = [];
    const conditions: [string, string][] = [];
    for (const entry of Object.entries(elsewhereErrors)) {
      (fieldByKey.has(entry[0]) ? onFields : conditions).push(entry);
    }
    return [onFields, conditions];
  }, [elsewhereErrors, fieldByKey]);

  /**
   * The controls this transition asks for: its declared field changes in
   * configuration order, each paired with the type's own field definition so
   * the right control is drawn.
   *
   * A change naming a key the type does not define is SKIPPED rather than
   * guessed at — there is no definition to render, and a text box posted into
   * a field of unknown kind is a worse answer than none.
   */
  const changeFields = useMemo<EoChangeField[]>(() => {
    const changes = selectedTransition?.field_changes ?? [];
    const auto = new Set(selectedTransition?.auto_field_keys ?? []);
    return [...changes]
      .filter((change) => !auto.has(change.field_name))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((change) => ({ change, field: fieldByKey.get(change.field_name) }))
      .filter(
        (entry): entry is EoChangeField =>
          !!entry.field && !isStampedField(entry.field),
      );
  }, [selectedTransition, fieldByKey]);

  const storedRecord = useEoRecord(recordId).data?.data;
  const storedValues = useMemo(
    () => (storedRecord ? flattenRecordValues(storedRecord) : {}),
    [storedRecord],
  );
  const isChangeRequired = (
    change: TransitionFieldChange,
    field: EoFieldDefinition,
  ): boolean =>
    !!change.is_required ||
    eoFieldRequiredNow(
      field,
      { ...storedValues, ...values },
      selectedTransition?.to_state_id,
    );

  const commentMin = selectedTransition?.comment_min_length ?? 0;
  const commentFieldKey = selectedTransition?.comment_field_key ?? "";
  const commentField = commentFieldKey
    ? fieldByKey.get(commentFieldKey)
    : undefined;
  const commentLabel =
    (commentField &&
      localize(commentField as unknown as Record<string, unknown>, "label")) ||
    (commentFieldKey === "rejection_reason"
      ? t("eo.transition.rejectionReasonLabel", "Rejection Reason")
      : t("eo.transition.commentLabel", "Comment"));
  const commentLength = [...comment.trim()].length;
  const commentTooShort = commentMin > 0 && commentLength < commentMin;
  const commentRequired = useMemo(() => {
    if (commentMin > 0) return true;
    if (!selectedTransition?.requirements) return false;
    return selectedTransition.requirements.some(
      (r) => r.requirement_type === "comment" && r.is_mandatory,
    );
  }, [selectedTransition, commentMin]);

  const attachmentRequirement = useMemo(
    () =>
      selectedTransition?.requirements?.find(
        (r) => r.requirement_type === "attachment",
      ) ?? null,
    [selectedTransition],
  );

  const attachmentField = useMemo(() => {
    if (!attachmentRequirement) return null;
    const base = fieldByKey.get(ATTACHMENTS_KEY);
    if (!base) return null;
    return {
      ...base,
      kind: "multi_file",
      required_mode: attachmentRequirement.is_mandatory
        ? "always"
        : base.required_mode,
    } as EoFieldDefinition;
  }, [attachmentRequirement, fieldByKey]);

  if (!isOpen) return null;

  const resetErrors = () => {
    setFieldErrors({});
    setElsewhereErrors({});
    setHeadline("");
    setRefusedBlock(null);
  };

  const handleClose = () => {
    setSelectedTransitionId(null);
    setComment("");
    setValues({});
    setFiles([]);
    resetErrors();
    onClose();
  };

  const selectTransition = (id: string) => {
    setSelectedTransitionId(id);
    // Each transition declares its own fields; carrying the previous one's
    // answers over would post keys the new transition does not declare.
    const changes = transitions.find((tr) => tr.id === id)?.field_changes ?? [];
    const declared = new Set(changes.map((c) => c.field_name));
    const stored = Object.fromEntries(
      changes
        .filter((c) => c.is_required)
        .map((c) => [c.field_name, storedValues[c.field_name]]),
    );
    setValues(
      Object.fromEntries(
        Object.entries({ ...stored, ...(defaults ?? {}) }).filter(
          ([k, v]) =>
            declared.has(k) && v !== undefined && v !== null && v !== "",
        ),
      ),
    );
    setFiles([]);
    resetErrors();
  };

  const handleValueChange = (key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const isBlank = (v: unknown) =>
    v === undefined ||
    v === null ||
    (typeof v === "string" && v.trim() === "") ||
    (Array.isArray(v) && v.length === 0);

  const handleSubmit = () => {
    if (!selectedTransition) return;
    if (commentRequired && !comment.trim()) return;
    if (commentTooShort) return;

    // Client-side required check, so the common case is answered in the
    // reader's own language rather than in the server's English.
    const missing: Record<string, string> = {};
    for (const { change, field } of changeFields) {
      if (
        isChangeRequired(change, field) &&
        isBlank(values[field.key]) &&
        (change.is_required || isBlank(storedValues[field.key]))
      ) {
        missing[field.key] = t(
          "eo.transition.fieldRequired",
          "This value is required for this transition.",
        );
      }
    }
    if (
      attachmentField &&
      attachmentRequirement?.is_mandatory &&
      files.length === 0
    ) {
      missing[ATTACHMENTS_KEY] = t(
        "eo.transition.attachmentRequired",
        "Attach at least one document for this step.",
      );
    }
    if (Object.keys(missing).length > 0) {
      resetErrors();
      setFieldErrors(missing);
      return;
    }

    // DECLARED keys only, and only the ones actually answered: an undeclared
    // key is refused outright, and a blank sent for an optional change would
    // clear a value the actor never touched.
    const payloadValues: EoValues = {};
    for (const { field } of changeFields) {
      if (!isBlank(values[field.key])) {
        payloadValues[field.key] = values[field.key];
      }
    }

    const data: EoTransitionRequest = {
      transition_id: selectedTransition.id,
      comment: comment.trim() || undefined,
      ...(attachmentField && files.length > 0 ? { attachments: files } : {}),
      ...(Object.keys(payloadValues).length > 0
        ? { values: payloadValues }
        : {}),
    };

    resetErrors();
    executeTransition.mutate(
      { id: recordId, data },
      {
        onSuccess: () => {
          toast.success(
            successMessage ?? t("eo.transition.success", "Record moved"),
          );
          handleClose();
        },
        onError: (error: unknown) => {
          // Split the server's field map: what this modal can fix goes under
          // the control, and what it cannot goes in the banner with the link.
          const serverFields = eoFieldErrorMap(error);
          const mine: Record<string, string> = {};
          const theirs: Record<string, string> = {};
          for (const [key, message] of Object.entries(serverFields)) {
            if (
              changeFields.some((entry) => entry.field.key === key) ||
              (attachmentField && key === ATTACHMENTS_KEY)
            ) {
              mine[key] = message;
            } else {
              theirs[key] = message;
            }
          }
          setFieldErrors(mine);
          setElsewhereErrors(theirs);

          // A move that was offered when this modal opened can be blocked by
          // the time it is confirmed — a child was reopened, or filed, in
          // between. The server refuses with 409 and names the blockers it
          // may name, so the refusal is shown in the modal in the SAME words
          // the blocked list uses, and the offered list is refetched so the
          // step moves down into it.
          //
          // This is read BESIDE the field map, not instead of it: a blocked
          // 409 carries no `errors`, so the branch below is untouched and the
          // panel Plan 5's reviews verified still owns every 400.
          const nowBlocked = eoBlockedRefusal(error);
          if (nowBlocked) {
            setRefusedBlock(nowBlocked);
            setSelectedTransitionId(null);
            queryClient.invalidateQueries({
              queryKey: eoKeys.transitions(recordId),
            });
          }

          if (Object.keys(serverFields).length > 0) {
            // A field refusal is answered IN the form, where the reader can
            // act on it, not in a toast that disappears. The server's one
            // line goes above the controls as a headline; the map it was
            // summarised from is already under them, in full.
            setHeadline(eoErrorMessage(error));
          } else if (!nowBlocked) {
            // A blocked 409 is already rendered in the modal, where it can be
            // read and acted on; a toast on top of it would say the same
            // thing twice and then take it away. Everything else still goes
            // to the toast exactly as before.
            // No field map: a conflict, a 403, a 503, a network failure.
            // eoRefusalMessage reaches the generic sentence only when the
            // rejection said nothing at all.
            toast.error(
              eoRefusalMessage(
                error,
                t(
                  "eo.transition.failed",
                  "The record could not be moved. Please try again.",
                ),
              ),
            );
          }
        },
      },
    );
  };

  const getTransitionColor = (tr: EoAvailableTransition) => {
    if (tr.is_rejection) return "red";
    const code = tr.code ?? "";
    if (code.startsWith("approve") || code.startsWith("close")) return "green";
    if (code.startsWith("request_changes") || code.startsWith("return"))
      return "amber";
    return "blue";
  };

  const colorClasses: Record<string, { selected: string; default: string }> = {
    green: {
      selected:
        "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300",
      default:
        "border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-green-300 dark:hover:border-green-700",
    },
    red: {
      selected:
        "border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300",
      default:
        "border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-red-300 dark:hover:border-red-700",
    },
    amber: {
      selected:
        "border-amber-500 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300",
      default:
        "border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-amber-300 dark:hover:border-amber-700",
    },
    blue: {
      selected:
        "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300",
      default:
        "border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-blue-300 dark:hover:border-blue-700",
    },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="eo-fields bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/60">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {title ?? t("eo.transition.title", "Send record")}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 break-words">
              {recordName}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
            aria-label={t("common.close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/*
            THE REFUSAL OUTLIVES WHATEVER THE REFETCH RETURNS.

            It is rendered here, outside the branch below, because that branch
            keys on `transitions.length` while the refusal invalidates the
            transitions query. Should that re-read come back empty — a
            concurrent state change, a read that fails — the modal would
            otherwise replace the officer's own refusal with the amber
            "nothing is available" panel, and they would never learn why the
            move they just attempted was rejected. The answer to the action
            the officer just took is the one thing here that must survive a
            re-read.
          */}
          {refusedBlock && (
            <EoBlockedReason block={refusedBlock} tone="alert" />
          )}

          {transitions.length === 0 ? (
            // ...and for the same reason the "nothing is available" panel is
            // suppressed while a refusal is on screen: it would contradict it.
            !refusedBlock &&
            // A FAILED READ IS NOT AN EMPTY WORKFLOW. "No transitions are
            // available from this state." is a statement about the record;
            // when the read failed, the only true statement is about the
            // network. The page's own `noMoves` already makes this
            // distinction (gated on isSuccess); the modal did not.
            //
            // NOR IS AN ANSWER STILL ON THE WIRE. The Move control is
            // pressable before the first read lands, and the amber panel
            // made the same claim then too.
            (transitionsQuery.isLoading ? (
              <div className="flex items-center justify-center py-10">
                <div
                  role="status"
                  aria-label={t("common.loading", "Loading")}
                  className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"
                />
              </div>
            ) : transitionsQuery.isError ? (
              <div
                role="alert"
                className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="w-5 h-5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                      {t(
                        "eo.transition.readFailed",
                        "The available steps could not be loaded",
                      )}
                    </h3>
                    <p className="mt-1 text-sm text-red-700 dark:text-red-200">
                      {t(
                        "eo.transition.readFailedHint",
                        "This is a problem reaching the server — it does not mean this record has nowhere to go.",
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => void transitionsQuery.refetch()}
                      disabled={transitionsQuery.isFetching}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-600 dark:border-red-400 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <RotateCw
                        className={`w-4 h-4 ${transitionsQuery.isFetching ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  {t(
                    "eo.transition.noTransitions",
                    "No transitions are available from this state.",
                  )}
                </p>
              </div>
            ))
          ) : (
            <>
              {/* The server's one-line summary of a field refusal. A headline
                  only: it is capped at three fields, and the complete map is
                  rendered per control below. */}
              {headline && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-800 dark:text-red-300">
                    {headline}
                  </p>
                </div>
              )}

              {runnable.length > 0 && !presetTransitionId && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                    {t("eo.transition.chooseLabel", "Transition")}
                  </label>
                  <div className="space-y-2">
                    {runnable.map((tr) => {
                      const color = getTransitionColor(tr);
                      const isSelected = selectedTransitionId === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => selectTransition(tr.id)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3 rounded-lg border text-start text-sm font-medium transition-colors ${
                            isSelected
                              ? colorClasses[color].selected
                              : colorClasses[color].default
                          }`}
                        >
                          {localize(
                            tr as unknown as Record<string, unknown>,
                            "name",
                          ) || tr.code}
                          <ArrowRight
                            className="w-4 h-4 shrink-0 rtl:-rotate-180"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* The moves this record HAS but cannot make yet, each with the
                  reason. They are listed rather than offered and rather than
                  hidden: an officer who cannot see the step cannot find out
                  why, and one who clicks a step that then fails learns the
                  same thing more slowly and less kindly.

                  THEY ARE NOT CONTROLS. A `disabled` button is not focusable,
                  so a reason attached to one as a tooltip or a `title` never
                  reaches a keyboard or screen-reader user; see
                  EoBlockedReason. Here the reason is text on the page, in the
                  accessibility tree, in document order after the step it
                  belongs to. */}
              {blocked.length > 0 && (
                <div>
                  <p className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                    {t("eo.transition.blockedHeading", "Not available yet")}
                  </p>
                  <ul className="space-y-3">
                    {blocked.map(({ tr, block }) => (
                      <li
                        key={tr.id}
                        className="rounded-lg border border-dashed border-slate-500 dark:border-slate-500 bg-slate-50 dark:bg-slate-900/40 p-3"
                      >
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                          {localize(
                            tr as unknown as Record<string, unknown>,
                            "name",
                          ) || tr.code}
                        </p>
                        <EoBlockedReason block={block} className="mt-1.5" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Comment */}
              {selectedTransition && !selectedTransition.no_comment && (
                <div>
                  <label
                    htmlFor="eo-transition-comment"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {commentLabel}{" "}
                    {commentRequired ? (
                      <span className="text-red-500">*</span>
                    ) : (
                      <span className="text-slate-400 font-normal">
                        {t("eo.transition.commentOptional", "(optional)")}
                      </span>
                    )}
                  </label>
                  <textarea
                    id="eo-transition-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required={commentRequired}
                    minLength={commentMin || undefined}
                    aria-invalid={commentTooShort && commentLength > 0}
                    aria-describedby={
                      commentMin > 0 ? "eo-transition-comment-hint" : undefined
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
                    placeholder={
                      commentFieldKey === "rejection_reason" && commentMin > 0
                        ? t("eo.transition.rejectionReasonPlaceholder", {
                            min: commentMin,
                            defaultValue:
                              "Enter the reason for rejection (minimum {{min}} characters)",
                          })
                        : commentMin > 0
                          ? t("eo.transition.commentMinPlaceholder", {
                              label: commentLabel,
                              min: commentMin,
                              defaultValue:
                                "Enter the {{label}} (minimum {{min}} characters)",
                            })
                          : commentField
                            ? t("eo.transition.commentFieldPlaceholder", {
                                label: commentLabel,
                                defaultValue: "Enter the {{label}}",
                              })
                            : t(
                                "eo.transition.commentPlaceholder",
                                "Why is the record moving?",
                              )
                    }
                  />
                  {commentMin > 0 && (
                    <div
                      id="eo-transition-comment-hint"
                      className="mt-1 flex items-start justify-between gap-3 text-xs"
                    >
                      <span
                        role={
                          commentTooShort && commentLength > 0
                            ? "alert"
                            : undefined
                        }
                        className={
                          commentTooShort && commentLength > 0
                            ? "text-red-600 dark:text-red-400"
                            : "text-slate-600 dark:text-slate-400"
                        }
                      >
                        {commentTooShort && commentLength > 0
                          ? t("eo.transition.rejectionReasonShort", {
                              label: commentLabel,
                              min: commentMin,
                              defaultValue:
                                "{{label}} must be at least {{min}} characters.",
                            })
                          : t("eo.transition.rejectionReasonHint", {
                              min: commentMin,
                              defaultValue:
                                "At least {{min}} characters are required.",
                            })}
                      </span>
                      <span
                        className={`shrink-0 tabular-nums ${
                          commentTooShort
                            ? "text-red-600 dark:text-red-400"
                            : "text-green-700 dark:text-green-400"
                        }`}
                      >
                        {t("eo.transition.rejectionReasonCount", {
                          n: commentLength,
                          min: commentMin,
                          defaultValue: "{{n}}/{{min}} minimum",
                        })}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* The fields this transition declares — case 1 in the header
                  comment. These are the only keys the server will accept. */}
              {changeFields.length > 0 && (
                <div className="space-y-4 pt-1 border-t border-slate-200 dark:border-slate-700/60">
                  <p className="pt-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                    {t(
                      "eo.transition.fieldsHeading",
                      "This step needs the following",
                    )}
                  </p>
                  {(selectedTransition?.auto_field_keys ?? []).map((key) => {
                    const autoField = fieldByKey.get(key);
                    if (!autoField) return null;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/30 px-3 py-2 text-sm text-blue-800 dark:text-blue-300"
                      >
                        {t("eo.transition.autoFilled", {
                          field:
                            localize(
                              autoField as unknown as Record<string, unknown>,
                              "label",
                            ) || autoField.key,
                          defaultValue:
                            "{{field}} is filled in automatically when you confirm.",
                        })}
                      </div>
                    );
                  })}
                  {changeFields.map(({ change, field }) => (
                    <EoFieldInput
                      key={field.key}
                      // The configuration's own label and requiredness win
                      // over the type's: a transition may ask for a field the
                      // type calls optional, under a name of its own.
                      field={{
                        ...field,
                        label: change.label || field.label,
                        label_ar: change.label_ar || field.label_ar,
                        required_mode: isChangeRequired(change, field)
                          ? "always"
                          : "never",
                      }}
                      value={values[field.key]}
                      onChange={handleValueChange}
                      error={fieldErrors[field.key]}
                      disabled={executeTransition.isPending}
                      recordId={recordId}
                      usersOfBody={
                        usersOfBody && field.key in usersOfBody
                          ? usersOfBody[field.key]
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}

              {attachmentField && (
                <div className="space-y-4 pt-1 border-t border-slate-200 dark:border-slate-700/60">
                  <div className="pt-4">
                    <EoFieldInput
                      field={{
                        ...attachmentField,
                        label: t("eo.transition.attachmentsLabel", "Documents"),
                        label_ar: t(
                          "eo.transition.attachmentsLabel",
                          "Documents",
                        ),
                      }}
                      value={files}
                      onChange={(_key, value) => {
                        setFiles(
                          Array.isArray(value)
                            ? value.filter(
                                (v): v is string => typeof v === "string",
                              )
                            : [],
                        );
                        setFieldErrors((prev) => {
                          if (!(ATTACHMENTS_KEY in prev)) return prev;
                          const next = { ...prev };
                          delete next[ATTACHMENTS_KEY];
                          return next;
                        });
                      }}
                      error={fieldErrors[ATTACHMENTS_KEY]}
                      disabled={executeTransition.isPending}
                      recordId={recordId}
                    />
                  </div>
                </div>
              )}

              {/* Case 2: values the server demands that this modal cannot
                  post. Shown verbatim — they are English by backend design —
                  with the one instruction that can resolve them. */}
              {conditionErrors.length > 0 && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                        {t(
                          "eo.transition.blockedByConditions",
                          "This step can't run yet:",
                        )}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {conditionErrors.map(([key, message]) => (
                          <li
                            key={key}
                            className="text-sm text-amber-700 dark:text-amber-400"
                          >
                            {message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {fieldElsewhere.length > 0 && (
                <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-red-800 dark:text-red-300">
                        {t(
                          "eo.transition.blockedByFields",
                          "The record cannot move until these values are set:",
                        )}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {fieldElsewhere.map(([key, message]) => (
                          <li
                            key={key}
                            className="text-sm text-red-700 dark:text-red-400"
                          >
                            {fieldByKey.get(key) ? (
                              <>
                                <span className="font-medium">
                                  {localize(
                                    fieldByKey.get(key) as unknown as Record<
                                      string,
                                      unknown
                                    >,
                                    "label",
                                  )}
                                </span>
                                {": "}
                              </>
                            ) : null}
                            {message}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-sm text-red-700 dark:text-red-400">
                        {t(
                          "eo.transition.blockedByFieldsHint",
                          "This step cannot accept them. Set them on the record first, then move it.",
                        )}
                      </p>
                      {editPath && (
                        <Link
                          to={editPath}
                          onClick={handleClose}
                          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-300 hover:underline"
                        >
                          {t("eo.transition.goToEdit", "Open the edit form")}
                          <ArrowRight className="w-3.5 h-3.5 rtl:-rotate-180" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={executeTransition.isPending}
              className="px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {t("common.cancel")}
            </button>
            {runnable.length > 0 && (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  !selectedTransition ||
                  executeTransition.isPending ||
                  (commentRequired && !comment.trim()) ||
                  commentTooShort
                }
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {executeTransition.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {executeTransition.isPending
                  ? t("eo.transition.processing", "Processing…")
                  : t("eo.transition.submit", "Confirm")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EoTransitionModal;
