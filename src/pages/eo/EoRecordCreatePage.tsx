import React, { useMemo, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { EoTypeIcon } from "../../components/eo/EoTypeIcon";
import { useTranslation } from "react-i18next";
import { ArrowLeft, AlertCircle, Link2 } from "lucide-react";
import { toast } from "sonner";
import {
  useEoRecordTypes,
  useCreateEoRecord,
  useEoEffectiveFields,
  useEoChildren,
  useEoRecord,
  useEoWorkflowStates,
  useUpdateEoRecord,
  useUploadEoRecordFile,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { usePermissions } from "../../hooks/usePermissions";
import { EoRecordForm } from "../../components/eo/EoRecordForm";
import { Select } from "../../components/ui/SelectInput";
import { EoPlanStagesEditor } from "../../components/eo/EoPlanStagesEditor";
import {
  emptyStageRow,
  isStageRowComplete,
  isStageRowEmpty,
  type EoPlanStageRow,
} from "../../lib/eoPlanStages";
import { flattenRecordValues } from "../../lib/eoFields";
import { EO_OBSTACLE_TYPE_KEY, eoTakesObstacle } from "../../lib/eoObstacle";
import { eoCreateBlocked } from "../../lib/eoAssignment";
import type { EoValues } from "../../types/eoRecord";

const EO_PLAN_TYPE_KEY = "eo_execution_plan";
const EO_STAGE_TYPE_KEY = "eo_execution_plan_stage";
const EO_STAGE_LINK_KEY = "eo_execution_plan_stage_parent";

export const EoRecordCreatePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { typeKey } = useParams<{ typeKey: string }>();
  const localize = useLocalizedField();
  const { canEoRecordType } = usePermissions();

  const typesQuery = useEoRecordTypes();
  const recordType = useMemo(
    () =>
      (typesQuery.data?.data ?? []).find(
        (rt) => rt.key === typeKey && !rt.is_abstract,
      ),
    [typesQuery.data, typeKey],
  );

  const createRecord = useCreateEoRecord();
  const updateRecord = useUpdateEoRecord();
  const uploadFile = useUploadEoRecordFile();
  const { fields: createFields } = useEoEffectiveFields(recordType?.id);

  /**
   * The parent this record is being created UNDER, carried in the query string
   * by EoAddChildLink.
   *
   * BOTH OR NEITHER. The server refuses a `parent_record_id` that arrives with
   * no `parent_link_type_key` — the link type is what carries the child rules
   * (derived deadline, sensitivity cascade), so it will not infer one. A
   * half-filled link in the URL is therefore treated as no link at all rather
   * than sent to be rejected after the form has been filled in.
   */
  const [searchParams] = useSearchParams();
  const parentId = searchParams.get("parent") ?? "";
  const parentLinkKey = searchParams.get("link") ?? "";
  const presetKind = searchParams.get("kind") ?? "";
  const hasParent = !!parentId && !!parentLinkKey;

  // Named, not just referenced: a bare uuid in the URL tells the user nothing
  // about which record they are filing under. A failed read is not fatal here
  // — the create still carries the id — so the banner falls back to the id.
  const parentQuery = useEoRecord(hasParent ? parentId : "");
  const parentRecord = parentQuery.data?.data;

  // A record carries only its type ID, so the route back to it is resolved
  // through the catalogue the page has already loaded.
  const parentTypeKey = useMemo(
    () =>
      (typesQuery.data?.data ?? []).find(
        (rt) => rt.id === parentRecord?.record_type_id,
      )?.key,
    [typesQuery.data, parentRecord],
  );

  const taskFromPlan =
    recordType?.key === "eo_task" &&
    hasParent &&
    parentTypeKey === EO_PLAN_TYPE_KEY;
  const obstacleFromDecision =
    recordType?.key === EO_OBSTACLE_TYPE_KEY &&
    hasParent &&
    parentTypeKey === "eo_directive";
  const picksAssignment = taskFromPlan || obstacleFromDecision;
  const assignmentType = (typesQuery.data?.data ?? []).find(
    (rt) => rt.key === "eo_assignment",
  );
  const assignmentTypeId = assignmentType?.id;
  const assignmentStates = useEoWorkflowStates(
    obstacleFromDecision ? assignmentType?.workflow_id : undefined,
  ).data?.data;
  const planAssignmentsQuery = useEoChildren(
    taskFromPlan
      ? (parentRecord?.parent_record_id ?? "")
      : obstacleFromDecision
        ? parentId
        : "",
    1,
    assignmentTypeId,
  );
  const planAssignments = (planAssignmentsQuery.data?.data ?? []).filter((a) =>
    obstacleFromDecision
      ? !eoCreateBlocked(a, recordType?.key) &&
        eoTakesObstacle(
          assignmentStates?.find((st) => st.id === a.state_id)?.code,
        )
      : !eoCreateBlocked(parentRecord, recordType?.key) ||
        !eoCreateBlocked(a, recordType?.key),
  );
  const [chosenAssignment, setChosenAssignment] = useState("");
  const assignmentId =
    chosenAssignment ||
    (planAssignments.length === 1 ? planAssignments[0].id : "");
  const assignmentRecord = useEoRecord(picksAssignment ? assignmentId : "").data
    ?.data;
  const [assignmentError, setAssignmentError] = useState<string>();

  const stageType = useMemo(
    () =>
      (typesQuery.data?.data ?? []).find(
        (rt) => rt.key === EO_STAGE_TYPE_KEY && !rt.is_abstract && rt.is_active,
      ),
    [typesQuery.data],
  );
  const withStages =
    recordType?.key === EO_PLAN_TYPE_KEY && hasParent && !!stageType;
  const [stageRows, setStageRows] = useState<EoPlanStageRow[]>([
    emptyStageRow(),
  ]);
  const [stageError, setStageError] = useState<string | undefined>();

  const [savingStages, setSavingStages] = useState(false);

  const validateStages = (): boolean => {
    if (!withStages) return true;
    const filled = stageRows.filter((r) => !isStageRowEmpty(r));
    if (filled.length === 0) {
      setStageError(
        t("eo.plan.stages.required", "Add at least one stage to the plan."),
      );
      return false;
    }
    if (!filled.every(isStageRowComplete)) {
      setStageError(
        t(
          "eo.plan.stages.incomplete",
          "Fill in the stage name, a duration of at least 1 week, the owning body and the expected output for every stage.",
        ),
      );
      return false;
    }
    setStageError(undefined);
    return true;
  };

  const createStages = async (planId: string): Promise<number> => {
    if (!withStages || !stageType) return 0;
    const parentValues = parentRecord ? flattenRecordValues(parentRecord) : {};
    let failed = 0;
    for (const row of stageRows.filter((r) => !isStageRowEmpty(r))) {
      const name = row.stage.trim();
      try {
        await createRecord.mutateAsync({
          record_type_id: stageType.id,
          parent_record_id: planId,
          parent_link_type_key: EO_STAGE_LINK_KEY,
          values: {
            subject_ar: name,
            subject_en: name,
            priority: parentValues.priority,
            sensitivity: parentValues.sensitivity,
            owning_body_id: row.body,
            stage: name,
            weeks: Number(row.weeks),
            body: row.body,
            output: row.output.trim(),
          },
        });
      } catch {
        failed += 1;
      }
    }
    return failed;
  };

  const attachStaged = async (
    recordId: string,
    staged: Record<string, File[]>,
  ): Promise<number> => {
    if (!recordType) return 0;
    let failed = 0;
    const values: EoValues = {};
    for (const [key, files] of Object.entries(staged)) {
      if (files.length === 0) continue;
      const ids: string[] = [];
      for (const file of files) {
        try {
          const res = await uploadFile.mutateAsync({ recordId, file });
          const fileId = res?.data?.documenta_file_id;
          if (fileId) ids.push(fileId);
          else failed++;
        } catch {
          failed++;
        }
      }
      if (ids.length === 0) continue;
      const multiple = createFields.find((f) => f.key === key)?.kind !== "file";
      values[key] = multiple ? ids : ids[0];
    }
    if (Object.keys(values).length === 0) return failed;
    try {
      await updateRecord.mutateAsync({
        id: recordId,
        data: { record_type_id: recordType.id, values },
      });
    } catch {
      failed += Object.values(values).flat().length;
    }
    return failed;
  };

  const handleSubmit = async (
    values: EoValues,
    staged: Record<string, File[]> = {},
  ) => {
    if (!recordType) return;
    if (picksAssignment && !assignmentId) {
      const msg = obstacleFromDecision
        ? t("eo.obstacle.chooseAssignment", "Choose the blocked assignment.")
        : t(
            "eo.create.chooseAssignment",
            "Choose the assignment this task belongs to.",
          );
      setAssignmentError(msg);
      toast.error(msg);
      return;
    }
    const res = await createRecord.mutateAsync({
      record_type_id: recordType.id,
      ...(hasParent
        ? {
            parent_record_id: picksAssignment ? assignmentId : parentId,
            parent_link_type_key: parentLinkKey,
          }
        : {}),
      values: taskFromPlan ? { ...values, parent_plan: parentId } : values,
    });
    const created = res?.data;
    let failedStages = 0;
    if (created && withStages) {
      setSavingStages(true);
      try {
        failedStages = await createStages(created.id);
      } finally {
        setSavingStages(false);
      }
    }
    const failedFiles = created ? await attachStaged(created.id, staged) : 0;
    if (failedFiles > 0) {
      toast.warning(
        t("eo.create.someFilesFailed", {
          count: failedFiles,
          defaultValue:
            "The record was created, but {{count}} file(s) could not be attached. Attach them from the record.",
        }),
      );
    }
    if (failedStages > 0) {
      toast.warning(
        t("eo.plan.stages.someFailed", {
          count: failedStages,
          defaultValue:
            "The plan was created, but {{count}} stage(s) could not be saved. Add them from the plan's Children tab.",
        }),
      );
    } else {
      toast.success(t("eo.create.success", "Record created"));
    }
    navigate(
      created ? `/eo/${recordType.key}/${created.id}` : `/eo/${recordType.key}`,
    );
  };

  if (typesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!recordType) {
    return (
      <div className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <p className="text-sm text-red-800 dark:text-red-300">
            {t("eo.create.unknownType", "That record type does not exist.")}
          </p>
        </div>
      </div>
    );
  }

  /**
   * The PAGE-LEVEL per-type guard. The route is gated on `eo:view` alone
   * (PermissionRoute in App.tsx), which every EO user holds, so without this
   * the page rendered a full create form for a type the caller holds no
   * `eo:<key>:create` code on — and the server answered 403 only after it
   * had been filled in. It is reached after the catalogue has settled and
   * `recordType` is a fact, so `canEoRecordType` is answering about a real
   * key and not about `undefined`.
   */
  if (!canEoRecordType(recordType.key, "create")) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {t(
                  "eo.create.forbidden",
                  "You cannot create records of this type",
                )}
              </h3>
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">
                {t("eo.noTypeAccessHint")}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (
    hasParent &&
    !picksAssignment &&
    eoCreateBlocked(parentRecord, recordType.key)
  ) {
    return (
      <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-6">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              {recordType.key === "eo_task"
                ? t(
                    "eo.detail.addTaskOwnerOnly",
                    "Only the assignment owner can add tasks.",
                  )
                : t(
                    "eo.detail.addOwnerOnly",
                    "Only the owner or their department can add this.",
                  )}
            </p>
            {parentTypeKey && (
              <Link
                to={`/eo/${parentTypeKey}/${parentId}`}
                className="mt-1 inline-block text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                {parentRecord?.reference}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const typeName =
    localize(recordType as unknown as Record<string, unknown>, "name") ||
    recordType.name;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <Link
          to={`/eo/${recordType.key}`}
          className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 rtl:-rotate-180" />
          {typeName}
        </Link>
      </div>

      <div className="flex items-center gap-3">
        <EoTypeIcon typeKey={typeKey} />
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          {t("eo.create.title", {
            type: typeName,
            defaultValue: `New ${typeName}`,
          })}
        </h1>
      </div>

      {hasParent && !obstacleFromDecision && (
        <div className="rounded-lg border border-blue-300 dark:border-blue-700/60 bg-blue-50 dark:bg-blue-900/20 p-4">
          <div className="flex items-start gap-3">
            <Link2
              className="w-5 h-5 mt-0.5 text-blue-600 dark:text-blue-400 flex-shrink-0"
              aria-hidden="true"
            />
            <p className="text-sm text-blue-800 dark:text-blue-300">
              {t("eo.create.underParent", {
                reference: parentRecord?.reference || parentId,
                defaultValue:
                  "This record will be created under {{reference}}.",
              })}
            </p>
          </div>
        </div>
      )}

      {picksAssignment && (
        <div className="eo-fields rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs p-4 lg:p-5">
          <span className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
            {t("eo.create.assignment", "Assignment")}
            <span className="text-red-500 ms-0.5">*</span>
          </span>
          <Select
            options={planAssignments.map((a) => ({
              value: a.id,
              label: `${a.reference} — ${localize(a as unknown as Record<string, unknown>, "subject") || a.subject_ar}`,
            }))}
            value={assignmentId}
            onChange={(v) => {
              setChosenAssignment(String(v ?? ""));
              setAssignmentError(undefined);
            }}
            disabled={planAssignmentsQuery.isLoading}
            searchable
            placeholder={
              planAssignmentsQuery.isLoading
                ? t("common.loading", "Loading…")
                : t(
                    "eo.create.chooseAssignmentPlaceholder",
                    "Select an assignment",
                  )
            }
            error={assignmentError}
          />
          <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
            {obstacleFromDecision
              ? t(
                  "eo.obstacle.assignmentHint",
                  "Only assignments that are Active or already in Obstacles are listed.",
                )
              : !planAssignmentsQuery.isLoading && planAssignments.length === 0
                ? t(
                    "eo.create.noAssignments",
                    "This decision has no assignments yet. Add one before adding tasks.",
                  )
                : t(
                    "eo.create.assignmentHint",
                    "The task is filed under this assignment and linked to this plan.",
                  )}
          </p>
        </div>
      )}

      <EoRecordForm
        recordType={recordType}
        initialValues={
          recordType.key === "eo_directive" &&
          (presetKind === "directive" || presetKind === "decision")
            ? { record_kind: presetKind }
            : taskFromPlan
              ? { parent_plan: parentId }
              : undefined
        }
        parentRecord={
          picksAssignment
            ? assignmentRecord
            : hasParent
              ? parentRecord
              : undefined
        }
        parentTypeKey={
          picksAssignment
            ? assignmentRecord
              ? "eo_assignment"
              : undefined
            : hasParent
              ? parentTypeKey
              : undefined
        }
        extraSection={
          withStages ? (
            <EoPlanStagesEditor
              rows={stageRows}
              onChange={(rows) => {
                setStageRows(rows);
                setStageError(undefined);
              }}
              error={stageError}
              disabled={createRecord.isPending || savingStages}
            />
          ) : undefined
        }
        validateExtra={validateStages}
        submitLabel={t("eo.create.submit", "Create record")}
        isSubmitting={createRecord.isPending || savingStages}
        onSubmit={handleSubmit}
        cancelTo={
          // Cancelling a child create returns to the record it was started
          // from, not to the child type's register, which the user was never
          // on and has no reason to land in.
          hasParent && parentTypeKey
            ? `/eo/${parentTypeKey}/${parentId}`
            : `/eo/${recordType.key}`
        }
      />
    </div>
  );
};

export default EoRecordCreatePage;
