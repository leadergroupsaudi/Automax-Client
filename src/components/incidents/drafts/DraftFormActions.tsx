import { useTranslation } from "react-i18next";
import { Save } from "lucide-react";
import { Button } from "@/ui/button";
import type { IncidentDraftCompletion } from "@/api/incidentDrafts";

/** Save as Draft / Save Draft button, shared by both forms. */
const SAVE_DRAFT_CLASS =
  "bg-transparent border border-amber-500 text-amber-600 hover:bg-amber-50 hover:text-amber-700 shadow-none dark:text-amber-400 dark:hover:bg-amber-500/10";
const DELETE_DRAFT_CLASS =
  "bg-transparent border border-red-400/70 text-red-600 hover:bg-red-50 shadow-none dark:text-red-400 dark:hover:bg-red-500/10";

interface Props {
  /** A saved draft is open (Continue), rather than a new Create Incident form. */
  isDraft: boolean;
  /** Label of the create button on a new form (clients word it differently). */
  createLabel: string;
  isSubmitting: boolean;
  isSavingDraft: boolean;
  submitDisabled?: boolean;
  /** Leave out to hide Save as Draft (e.g. on the clone page). */
  onSaveDraft?: () => void;
  onCancel: () => void;
  onBackToDrafts: () => void;
  onDelete: () => void;
  /** Shown above the buttons on a draft. */
  summary?: {
    draftNumber: string;
    createdBy: string;
    completion: IncidentDraftCompletion;
  };
}

/** Submit area of the Create Incident form, for a new form or a draft. */
export function DraftFormActions({
  isDraft,
  createLabel,
  isSubmitting,
  isSavingDraft,
  submitDisabled,
  onSaveDraft,
  onCancel,
  onBackToDrafts,
  onDelete,
  summary,
}: Props) {
  const { t } = useTranslation();
  const busy = isSubmitting || isSavingDraft;
  const complete =
    !!summary && summary.completion.filled >= summary.completion.required;

  return (
    <div className="space-y-3">
      {isDraft && summary && (
        <dl className="space-y-2 text-sm pb-4 mb-1 border-b border-[hsl(var(--border))]">
          <div className="flex justify-between gap-4">
            <dt className="text-[hsl(var(--muted-foreground))]">
              {t("drafts.draftId", "Draft ID")}
            </dt>
            <dd className="font-semibold">{summary.draftNumber}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[hsl(var(--muted-foreground))]">
              {t("drafts.createdBy", "Created by")}
            </dt>
            <dd className="truncate">{summary.createdBy}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[hsl(var(--muted-foreground))]">
              {t("drafts.completion", "Completion")}
            </dt>
            <dd
              className={`font-semibold ${complete ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
            >
              {t("drafts.completionShort", {
                filled: summary.completion.filled,
                required: summary.completion.required,
                defaultValue: "{{filled}} of {{required}} required",
              })}
            </dd>
          </div>
        </dl>
      )}

      <Button
        size="xl"
        type="submit"
        className="w-full"
        icon={<Save className="w-4 h-4" />}
        loading={isSubmitting}
        disabled={submitDisabled || isSavingDraft}
      >
        {isDraft
          ? t("drafts.publishIncident", "Publish Incident")
          : createLabel}
      </Button>
      {onSaveDraft && (
        <Button
          size="xl"
          type="button"
          variant="outline"
          className={`w-full ${SAVE_DRAFT_CLASS}`}
          loading={isSavingDraft}
          disabled={isSubmitting}
          onClick={onSaveDraft}
        >
          {isDraft
            ? t("drafts.saveDraft", "Save Draft")
            : t("drafts.saveAsDraft", "Save as Draft")}
        </Button>
      )}

      {isDraft ? (
        <div className="grid grid-cols-2 gap-3">
          <Button
            size="xl"
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onBackToDrafts}
          >
            {t("drafts.backToDrafts", "Back to Drafts")}
          </Button>
          <Button
            size="xl"
            type="button"
            variant="outline"
            className={DELETE_DRAFT_CLASS}
            disabled={busy}
            onClick={onDelete}
          >
            {t("drafts.deleteDraft", "Delete Draft")}
          </Button>
        </div>
      ) : (
        <>
          <Button
            size="xl"
            type="button"
            variant="outline"
            className="w-full"
            disabled={isSavingDraft}
            onClick={onCancel}
          >
            {t("common.cancel")}
          </Button>
          {onSaveDraft && (
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              {t(
                "drafts.saveHint",
                "You can save a draft with missing fields. A draft is not an incident: no number, no assignment, and no workflow until you publish it.",
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}
