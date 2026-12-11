import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { EoMilestonesEditor } from "./EoMilestonesEditor";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Loader2, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import { EoFieldInput } from "./EoFieldInput";
import {
  EoChangeReasonModal,
  type EoPendingChange,
} from "./EoChangeReasonModal";
import {
  eoBodyHeadKeys,
  eoMilestoneNames,
  eoUserBodyKeys,
} from "../../lib/eoAssignment";
import {
  useEoChildren,
  useEoDepartmentDirectory,
  useEoEffectiveFields,
  useEoRecordTypes,
  useEoWorkflowStates,
  useEoRecord,
  useEoTaskPlanOnlyKeys,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import {
  EO_NOT_FUTURE_DATE_KEYS,
  EO_NOT_PAST_DATE_KEYS,
  buildValuesPayload,
  eoErrorMessage,
  eoToday,
  eoFieldErrorMap,
  flattenRecordValues,
  inheritedSourceTypeKey,
  isEmptyValue,
  isReadOnlyField,
  isStampedField,
  groupFieldPairs,
  mandatoryFirst,
  seedFormValues,
  writableFields,
} from "../../lib/eoFields";
import type {
  EoFieldDefinition,
  EoRecord,
  EoRecordType,
  EoValues,
} from "../../types/eoRecord";
import type { Department } from "../../types";

const EO_CREATE_AT_STATE_KEYS = new Set([
  "eo_execution_plan:milestones",
  "eo_task:owner",
]);
const EO_TASK_FROZEN_KEYS = [
  "subject_ar",
  "subject_en",
  "due_date",
  "start_date",
  "task_text",
  "responsible_party",
  "time_standard_days",
  "planned_percent",
  "milestone",
];
const EO_PLAN_HEADER_KEYS = [
  "plan_name",
  "plan_summary",
  "plan_owner",
  "plan_start",
  "plan_submission_date",
  "key_deliverables",
  "targets",
  "monitoring_indicators",
  "key_risks",
  "milestones",
  "approving_body",
  "approved_by",
  "approval_date",
];
const EO_TASK_PLAN_REQUIRED_KEYS = new Set([
  "time_standard_days",
  "planned_percent",
]);

const isInherited = (
  f: Pick<EoFieldDefinition, "key" | "provenance" | "formula">,
): boolean => inheritedSourceTypeKey(f) !== null;

/* eslint-disable no-unused-vars */
type EoRecordFormSubmit = (
  values: EoValues,
  staged: StagedFiles,
) => Promise<unknown>;
/* eslint-enable no-unused-vars */
type StagedFiles = Record<string, File[]>;

interface EoRecordFormProps {
  recordType: EoRecordType;
  /** Present when editing; absent when creating. */
  record?: EoRecord;
  parentRecord?: EoRecord;
  parentTypeKey?: string;
  extraSection?: React.ReactNode;
  validateExtra?: () => boolean;
  submitLabel: string;
  isSubmitting: boolean;
  onSubmit: EoRecordFormSubmit;
  cancelTo: string;
  initialValues?: EoValues;
}

/** Kinds that deserve the full row width. */
const WIDE_KINDS = new Set([
  "long_text",
  "multi_org_unit",
  "multi_select",
  // A dropzone plus a list of attachments does not fit a half-width cell.
  "file",
  "multi_file",
]);

/**
 * The dynamic EO form. Every control is generated from the record type's
 * effective field definitions — 11 types and 127 definitions in the pilot, so
 * nothing here is hand-coded per type.
 *
 * House pattern (admin/GoalCreatePage.tsx): useState form object +
 * `errors: Record<string,string>` + validateForm(), NOT react-hook-form.
 * API 400 `errors{}` are merged onto the same map exactly as
 * admin/IncidentCreatePage.tsx does, and shown verbatim — those messages are
 * English-only by backend design, so translating them is not attempted.
 */
const isScheduledDue = (field: EoFieldDefinition): boolean =>
  field.key === "due_date" && field.provenance === "auto";

const LATE_REASON_KEYS = new Set(["delay_reason", "corrective_action"]);

const REPORT_ONLY_KEYS = new Set([
  "noncoop_request",
  "noncoop_contact",
  "noncoop_status",
  "meeting_date",
  "meeting_summoned",
  "meeting_attended",
  "meeting_outcome",
  "he_statement",
  "eo_opinion",
  "he_direction",
  "he_direction_date",
  "he_direction_recorded_by",
  "he_direction_recorded_at",
]);

const CLOSURE_KEYS = new Set(["closure_notes", "completion_evidence"]);

const isReasonField = (field: EoFieldDefinition): boolean =>
  field.required_mode === "never" &&
  (field.key === "change_reason" || LATE_REASON_KEYS.has(field.key));

export const EoRecordForm: React.FC<EoRecordFormProps> = ({
  recordType,
  record,
  parentRecord,
  extraSection,
  validateExtra,
  submitLabel,
  isSubmitting,
  onSubmit,
  cancelTo,
  initialValues,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localize = useLocalizedField();
  const { fields: typeFields, isLoading } = useEoEffectiveFields(recordType.id);
  const taskPlanOnly = useEoTaskPlanOnlyKeys(
    recordType.key,
    record?.parent_record_id ?? parentRecord?.id,
  );
  const planTask = recordType.key === "eo_task" && taskPlanOnly.size === 0;
  const fields = useMemo(
    () =>
      planTask
        ? typeFields.map((f) =>
            EO_TASK_PLAN_REQUIRED_KEYS.has(f.key)
              ? { ...f, required_mode: "always" as const }
              : f,
          )
        : typeFields,
    [typeFields, planTask],
  );

  const [form, setForm] = useState<EoValues | null>(null);
  const [staged, setStaged] = useState<Record<string, File[]>>({});
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [seedKey, setSeedKey] = useState<string | null>(null);

  // The field definitions arrive asynchronously, so the form can only be
  // seeded once they land — and it must be seeded for EVERY writable field at
  // once, or controls would flip from uncontrolled to controlled mid-life.
  //
  // This is the "adjust state when a prop changes" pattern (setState during
  // render, guarded by a key), not an effect: seeding in useEffect renders one
  // empty frame first and trips react-hooks/set-state-in-effect.
  const nextSeedKey = fields.length
    ? `${recordType.id}:${record?.id ?? "new"}:${fields.length}`
    : null;
  if (nextSeedKey && nextSeedKey !== seedKey) {
    setSeedKey(nextSeedKey);
    setForm({
      ...seedFormValues(fields, record),
      ...(record ? {} : (initialValues ?? {})),
    });
  }

  const editable = useMemo(() => writableFields(fields), [fields]);
  const planHidden =
    recordType.key === "eo_directive" && form?.record_kind !== "decision";
  const milestonePlanId =
    recordType.key === "eo_task" && typeof form?.parent_plan === "string"
      ? form.parent_plan
      : "";
  const milestonePlan = useEoRecord(milestonePlanId, { retry: false }).data
    ?.data;
  const milestoneOptions = useMemo(
    () =>
      eoMilestoneNames(milestonePlan?.values?.milestones).map((name) => ({
        value: name,
        label: name,
      })),
    [milestonePlan],
  );
  const displayed = useMemo(
    () =>
      mandatoryFirst(
        fields.filter(
          (f) =>
            (!isReadOnlyField(f) || isInherited(f) || isScheduledDue(f)) &&
            !isStampedField(f) &&
            !REPORT_ONLY_KEYS.has(f.key) &&
            !(!record && CLOSURE_KEYS.has(f.key)) &&
            !(
              !record &&
              f.required_mode === "at_state" &&
              !EO_CREATE_AT_STATE_KEYS.has(`${recordType.key}:${f.key}`)
            ) &&
            !(
              isReasonField(f) &&
              (!record ||
                f.key === "change_reason" ||
                LATE_REASON_KEYS.has(f.key))
            ) &&
            !(f.key === "plan_required" && planHidden) &&
            !(recordType.key === "eo_assignment" && f.key === "role") &&
            !(
              recordType.key === "eo_task" &&
              (f.key === "sequence" ||
                (f.key === "parent_plan" &&
                  (!record || !isEmptyValue(record.values?.parent_plan))))
            ) &&
            !(
              taskPlanOnly.has(f.key) &&
              !record?.values?.parent_plan &&
              !errors[f.key]
            ),
        ),
      ),
    [fields, record, planHidden, taskPlanOnly, errors, recordType.key],
  );
  const ordered = useMemo(
    () =>
      recordType.key === "eo_directive"
        ? [
            ...displayed.filter((f) => f.key === "record_kind"),
            ...displayed.filter((f) => f.key !== "record_kind"),
          ]
        : displayed,
    [displayed, recordType.key],
  );

  /**
   * What the server currently stores, as opposed to what the form holds. Only
   * the attachment control needs it: a file id that is in the form but not yet
   * in the record cannot be downloaded, because the read routes answer from
   * the record's stored values.
   */
  const persisted = useMemo(
    () => (record ? flattenRecordValues(record) : {}),
    [record],
  );
  const displayedKeys = useMemo(
    () => new Set(displayed.map((f) => f.key)),
    [displayed],
  );
  const parentValues = useMemo(
    () => (parentRecord ? flattenRecordValues(parentRecord) : {}),
    [parentRecord],
  );
  const parentBody =
    recordType.key === "eo_task" && !record && form
      ? (parentValues.assigned_body as string | undefined)
      : undefined;
  const planType = useEoRecordTypes().data?.data?.find(
    (rt) => rt.key === "eo_execution_plan",
  );
  const planTypeId = planType?.id;
  const planStates = useEoWorkflowStates(
    record &&
      (recordType.key === "eo_task" || recordType.key === "eo_execution_plan")
      ? planType?.workflow_id
      : undefined,
  ).data?.data;
  const planCodeOf = (stateId: string | null | undefined) =>
    planStates?.find((st) => st.id === stateId)?.code;
  const frozenKeys = useMemo(() => {
    if (!record) return new Set<string>();
    if (recordType.key === "eo_task") {
      const code = planCodeOf(milestonePlan?.state_id);
      if (!code || !["submitted", "approved", "closed"].includes(code))
        return new Set<string>();
      return new Set([
        ...EO_TASK_FROZEN_KEYS,
        ...(isEmptyValue(persisted.owner) ? [] : ["owner"]),
      ]);
    }
    if (recordType.key === "eo_execution_plan") {
      const code = planCodeOf(record.state_id);
      if (code === "rejected") return new Set(fields.map((f) => f.key));
      if (code === "approved" || code === "closed")
        return new Set(EO_PLAN_HEADER_KEYS);
    }
    return new Set<string>();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record, recordType.key, milestonePlan, planStates, persisted, fields]);
  const decisionPlans = useEoChildren(
    planTask && !record ? (parentRecord?.parent_record_id ?? "") : "",
    1,
    planTypeId,
  ).data?.data;
  const currentPlanId = useMemo(
    () =>
      [...(decisionPlans ?? [])].sort((a, b) =>
        String(b.created_at).localeCompare(String(a.created_at)),
      )[0]?.id,
    [decisionPlans],
  );
  if (form && currentPlanId && !form.parent_plan) {
    setForm({ ...form, parent_plan: currentPlanId });
  }
  const [bodySeed, setBodySeed] = useState<string | undefined>();
  if (form && parentBody && parentBody !== bodySeed) {
    setBodySeed(parentBody);
    if (!form.responsible_party || form.responsible_party === bodySeed) {
      setForm({ ...form, responsible_party: parentBody });
    }
  }
  const inheritedValue = (field: EoFieldDefinition): unknown => {
    if (record) return persisted[field.key];
    return parentValues[field.key];
  };

  const stageId =
    typeof form?.from_stage === "string" ? (form.from_stage as string) : "";
  const stageQuery = useEoRecord(stageId, { retry: false });
  const parentIsPlan =
    !!parentRecord && Object.hasOwn(parentRecord.values ?? {}, "plan_end");
  const directiveQuery = useEoRecord(
    parentIsPlan ? (parentRecord?.parent_record_id ?? "") : "",
    { retry: false },
  );
  const scheduledDue = (): unknown => {
    if (recordType.key === "eo_execution_plan") {
      return form?.plan_end || persisted.due_date || "";
    }
    if (recordType.key === "eo_assignment") {
      if (stageId) {
        const stageDue = stageQuery.data?.data?.due_date;
        if (stageDue) return stageDue;
      }
      if (record && !stageId) return persisted.due_date ?? "";
      const directive = parentIsPlan ? directiveQuery.data?.data : parentRecord;
      return directive?.due_date ?? persisted.due_date ?? "";
    }
    return persisted.due_date ?? "";
  };

  const headKeyOf = eoBodyHeadKeys(recordType.key);
  const fillsBodyHead = Object.values(headKeyOf).some((k) =>
    editable.some((f) => f.key === k),
  );
  const departmentsQuery = useEoDepartmentDirectory(fillsBodyHead);
  const bodyHead = (bodyId: unknown): string | undefined => {
    const walk = (list: Department[]): Department | undefined => {
      for (const d of list) {
        if (d.id === bodyId) return d;
        const hit = walk(d.children ?? []);
        if (hit) return hit;
      }
      return undefined;
    };
    return walk(departmentsQuery.data?.data ?? [])?.manager_id ?? undefined;
  };

  const bodyKeyOf = useMemo(
    () =>
      eoUserBodyKeys(
        recordType.key,
        fields.map((f) => f.key),
      ),
    [recordType.key, fields],
  );
  const delegatesByBody = bodyKeyOf.assigned_user_id === "owning_body_id";
  const asBodyId = (v: unknown): string | null =>
    typeof v === "string" && v ? v : null;

  const handleChange = (key: string, value: unknown) => {
    const headKey = fillsBodyHead ? headKeyOf[key] : undefined;
    const head = headKey ? bodyHead(value) : undefined;
    const clearsPlan =
      recordType.key === "eo_directive" &&
      key === "record_kind" &&
      value !== "decision";
    const clearsDelegate =
      delegatesByBody &&
      key === "owning_body_id" &&
      value !== form?.owning_body_id;
    setForm((prev) => ({
      ...(prev ?? {}),
      ...(clearsDelegate ? { assigned_user_id: "" } : {}),
      [key]: value,
      ...(headKey ? { [headKey]: head ?? "" } : {}),
      ...(clearsPlan ? { plan_required: "" } : {}),
    }));
    setErrors((prev) => ({ ...prev, [key]: undefined, submit: undefined }));
  };

  /**
   * Client-side required checks only — `always` required fields. `conditional`
   * and `at_state` requiredness is evaluated by the server's formula engine
   * against the whole record and is left to it.
   */
  const validateForm = (): Record<string, string> => {
    const next: Record<string, string> = {};
    for (const field of editable) {
      if (field.required_mode !== "always") continue;
      if (isEmptyValue(form?.[field.key])) {
        const label =
          localize(field as unknown as Record<string, unknown>, "label") ||
          field.key;
        next[field.key] = t("eo.create.errors.required", {
          field: label,
          defaultValue: `${label} is required`,
        });
      }
    }

    const today = eoToday();
    for (const field of editable) {
      if (field.kind !== "date" || !displayedKeys.has(field.key)) continue;
      const v = form?.[field.key];
      const day = typeof v === "string" ? v.slice(0, 10) : "";
      if (!day || next[field.key]) continue;
      const storedDay =
        typeof persisted[field.key] === "string"
          ? String(persisted[field.key]).slice(0, 10)
          : "";
      if (day === storedDay) continue;
      if (EO_NOT_FUTURE_DATE_KEYS.has(field.key) && day > today) {
        next[field.key] = t(
          "eo.errors.noFuture",
          "This date can't be in the future.",
        );
      } else if (
        !record &&
        EO_NOT_PAST_DATE_KEYS.has(field.key) &&
        day < today
      ) {
        next[field.key] = t(
          "eo.errors.noPast",
          "This date can't be in the past.",
        );
      }
    }

    // Cross-field: due_date must be strictly after origin_date, and
    // origin_date may not be in the past. Only fires on types that declare
    // these fields (Directive, today). String compare is safe here because
    // the date input emits ISO YYYY-MM-DD, which sorts lexicographically.
    const hasOrigin = editable.some((f) => f.key === "origin_date");
    const hasDue = editable.some((f) => f.key === "due_date");
    if (hasOrigin) {
      const origin = form?.origin_date;
      const today = new Date().toISOString().slice(0, 10);
      if (typeof origin === "string" && origin && origin < today) {
        next.origin_date = t(
          "eo.create.errors.originNotPast",
          "Origin date cannot be in the past",
        );
      }
    }
    if (hasOrigin && hasDue) {
      const origin = form?.origin_date;
      const due = form?.due_date;
      if (
        typeof origin === "string" &&
        typeof due === "string" &&
        origin &&
        due &&
        due <= origin
      ) {
        next.due_date = t(
          "eo.create.errors.dueAfterOrigin",
          "Due date must be after Origin date",
        );
      }
    }

    return next;
  };

  const asksReason =
    !!record && editable.some((f) => f.key === "change_reason");
  const [pending, setPending] = useState<EoPendingChange[] | null>(null);
  const [pendingPayload, setPendingPayload] = useState<EoValues | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const sameValue = (a: unknown, b: unknown) => {
    if (isEmptyValue(a) && isEmptyValue(b)) return true;
    const norm = (v: unknown) =>
      typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)
        ? v.slice(0, 10)
        : v;
    return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
  };

  const submitValues = async (values: EoValues) => {
    try {
      await onSubmit(values, record ? {} : staged);
      setPending(null);
    } catch (error: unknown) {
      const apiErrors = eoFieldErrorMap(error);
      const { change_reason: reasonErr, ...rest } = apiErrors;
      if (pending && reasonErr && Object.keys(rest).length === 0) {
        setReasonError(reasonErr);
        return;
      }
      setPending(null);
      if (Object.keys(apiErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...apiErrors }));
      }
      toast.error(
        eoErrorMessage(
          error,
          t("eo.create.fixErrors", "Fix the highlighted fields and try again"),
        ),
      );
    }
  };

  const confirmReason = () => {
    const text = reason.trim();
    if (!text) {
      setReasonError(
        t("eo.changeReason.required", "Give a reason for the change."),
      );
      return;
    }
    setReasonError(undefined);
    void submitValues({
      ...(pendingPayload ?? buildValuesPayload(fields, form ?? {})),
      change_reason: text,
    });
  };

  const proceed = async (payload: EoValues) => {
    if (asksReason) {
      const changes = displayed
        .filter(
          (f) =>
            f.key !== "change_reason" &&
            Object.prototype.hasOwnProperty.call(payload, f.key) &&
            !sameValue(persisted[f.key], payload[f.key]),
        )
        .map((f) => ({
          field: f,
          old: persisted[f.key],
          next: payload[f.key],
        }));
      if (changes.length === 0) {
        toast.info(
          t(
            "eo.changeReason.nothing",
            "Nothing has changed, so there is nothing to save.",
          ),
        );
        return;
      }
      setReason("");
      setReasonError(undefined);
      setPendingPayload(payload);
      setPending(changes);
      return;
    }
    await submitValues(payload);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clientErrors = validateForm();
    const extraOk = validateExtra ? validateExtra() : true;
    if (Object.keys(clientErrors).length > 0 || !extraOk) {
      setErrors(clientErrors);
      toast.error(
        t("eo.create.fixErrors", "Fix the highlighted fields and try again"),
      );
      return;
    }
    setErrors({});
    const payload = buildValuesPayload(fields, form ?? {});
    await proceed(payload);
  };

  if (isLoading || !form) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  // Errors the API reported for keys this form does not render (rare — an
  // engine-owned key, or a conditional rule naming a field of another type).
  const renderedKeys = new Set(displayed.map((f) => f.key));
  const lockedFields = ordered.filter((f) => isInherited(f));
  const openFields = ordered.filter((f) => !isInherited(f));
  const renderField = (
    field: EoFieldDefinition,
    wide: boolean = WIDE_KINDS.has(field.kind),
  ) => {
    if (recordType.key === "eo_execution_plan" && field.key === "milestones") {
      return (
        <div key={field.key} className="md:col-span-2">
          <EoMilestonesEditor
            label={
              localize(field as unknown as Record<string, unknown>, "label") ||
              field.key
            }
            value={form[field.key]}
            onChange={(v) => handleChange(field.key, v)}
            error={errors[field.key]}
            disabled={isSubmitting || frozenKeys.has(field.key)}
          />
        </div>
      );
    }
    if (
      recordType.key === "eo_task" &&
      field.key === "milestone" &&
      milestoneOptions.length === 0
    ) {
      return (
        <div key={field.key} className={wide ? "md:col-span-2" : ""}>
          <span className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
            {localize(field as unknown as Record<string, unknown>, "label") ||
              field.key}
          </span>
          <p className="px-4 py-2.5 rounded-xl border-2 border-dashed border-[hsl(var(--border))] text-sm text-[hsl(var(--muted-foreground))]">
            {!milestonePlanId
              ? t(
                  "eo.form.milestone.choosePlan",
                  "Choose the parent plan first to pick one of its stages.",
                )
              : t(
                  "eo.form.milestone.none",
                  "This plan has no stages yet. Add them on the plan while it is a draft.",
                )}
          </p>
          {errors[field.key] && (
            <p className="mt-1 text-sm text-red-600 dark:text-red-400">
              {errors[field.key]}
            </p>
          )}
        </div>
      );
    }
    const scheduled = isScheduledDue(field);
    const locked = isInherited(field) || scheduled;
    const value = scheduled
      ? scheduledDue()
      : locked
        ? inheritedValue(field)
        : form[field.key];
    return (
      <div key={field.key} className={wide ? "md:col-span-2" : ""}>
        <EoFieldInput
          field={
            recordType.key === "eo_task" && field.key === "milestone"
              ? {
                  ...field,
                  kind: "dropdown",
                  config: { ...field.config, options: milestoneOptions },
                }
              : field
          }
          value={value}
          onChange={locked ? () => undefined : handleChange}
          error={errors[field.key]}
          disabled={isSubmitting || frozenKeys.has(field.key)}
          locked={locked}
          recordId={record?.id}
          persistedValue={persisted[field.key]}
          staged={record ? undefined : staged[field.key]}
          onStage={
            record
              ? undefined
              : (files) =>
                  setStaged((prev) => ({ ...prev, [field.key]: files }))
          }
          usersOfBody={
            bodyKeyOf[field.key]
              ? asBodyId(form[bodyKeyOf[field.key]])
              : undefined
          }
        />
      </div>
    );
  };
  /**
   * An Arabic/English pair (`subject_ar` + `subject_en`) always shares one
   * row: it spans the full grid width and splits it in two itself, so an odd
   * number of half-width fields before it can never push its halves onto
   * different rows. Inside the pair each half takes one column even for a
   * wide kind (a long_text description pair sits side by side). Anything that
   * is not exactly a pair renders field by field, as before.
   */
  const renderUnit = (unit: EoFieldDefinition[]) => {
    if (unit.length !== 2) return unit.map((f) => renderField(f));
    return (
      <div
        key={`pair:${unit[0].key}`}
        className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {unit.map((f) => renderField(f, false))}
      </div>
    );
  };
  const orphanErrors = Object.entries(errors).filter(
    ([k, v]) => v && k !== "submit" && !renderedKeys.has(k),
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {orphanErrors.length > 0 && (
        <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
            <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
              {Array.from(new Set(orphanErrors.map(([, v]) => v))).map((v) => (
                <li key={v}>{v}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {frozenKeys.size > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4 text-sm text-amber-800 dark:text-amber-300"
        >
          {recordType.key === "eo_task"
            ? t(
                "eo.form.frozen.task",
                "The plan of this task has been submitted, so its fields are read-only. Actual % and evidence can still be updated.",
              )
            : planCodeOf(record?.state_id) === "rejected"
              ? t(
                  "eo.form.frozen.planRejected",
                  "This plan was rejected and is read-only. Prepare a new version instead.",
                )
              : t(
                  "eo.form.frozen.planApproved",
                  "This plan has been approved, so its header is read-only.",
                )}
        </div>
      )}

      {lockedFields.length > 0 && (
        <div className="rounded-xl border-2 border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/30 p-6">
          <div className="flex items-center gap-2 mb-4 text-sm font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
            <Lock className="w-4 h-4" aria-hidden="true" />
            {parentRecord?.reference
              ? t("eo.form.carriedOverFrom", {
                  reference: parentRecord.reference,
                  defaultValue: "Carried over from {{reference}} — read only",
                })
              : t(
                  "eo.form.carriedOver",
                  "Carried over from the directive — read only",
                )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {groupFieldPairs(lockedFields).map(renderUnit)}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {groupFieldPairs(openFields).map(renderUnit)}
        </div>
      </div>

      {extraSection}

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => navigate(cancelTo)}
          disabled={isSubmitting}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {submitLabel}
        </button>
      </div>

      <EoChangeReasonModal
        isOpen={!!pending}
        changes={pending ?? []}
        reason={reason}
        error={reasonError}
        submitting={!!isSubmitting}
        recordId={record?.id}
        onReasonChange={(v) => {
          setReason(v);
          if (reasonError) setReasonError(undefined);
        }}
        onCancel={() => setPending(null)}
        onConfirm={confirmReason}
      />
    </form>
  );
};

export default EoRecordForm;
