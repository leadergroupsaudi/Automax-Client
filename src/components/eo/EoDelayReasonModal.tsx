import React from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, Loader2, Save } from "lucide-react";
import {
  Modal,
  ModalBody,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../ui/Modal";

export type EoDelayKey = "delay_reason" | "corrective_action";

export interface EoDelayValues {
  delay_reason: string;
  corrective_action: string;
}

interface EoDelayReasonModalProps {
  isOpen: boolean;
  dueDate?: string | null;
  now: number;
  values: EoDelayValues;
  errors: Partial<Record<EoDelayKey, string>>;
  submitting: boolean;
  cancelLabel?: string;
  saveLabel?: string;
  onChange: React.Dispatch<Partial<EoDelayValues>>;
  onCancel: () => void;
  onConfirm: () => void;
}

const MAX_TEXT = 1000;
const DAY = 24 * 60 * 60 * 1000;

export const EoDelayReasonModal: React.FC<EoDelayReasonModalProps> = ({
  isOpen,
  dueDate,
  now,
  values,
  errors,
  submitting,
  cancelLabel,
  saveLabel,
  onChange,
  onCancel,
  onConfirm,
}) => {
  const { t, i18n } = useTranslation();
  const reasonFilled = values.delay_reason.trim().length > 0;

  const day = dueDate ? dueDate.slice(0, 10) : "";
  const due = day ? new Date(`${day}T00:00:00`) : null;
  const dueText =
    due && !Number.isNaN(due.getTime())
      ? due.toLocaleDateString(i18n.language, {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";
  const daysLate =
    due && !Number.isNaN(due.getTime())
      ? Math.max(1, Math.floor((now - due.getTime()) / DAY))
      : 0;

  const reasonSuggestions = [
    t("eo.delayReason.suggestWaiting", "Waiting on another body"),
    t("eo.delayReason.suggestResources", "Resources not available"),
    t("eo.delayReason.suggestApprovals", "Approvals took longer than planned"),
    t("eo.delayReason.suggestScope", "The scope of work grew"),
  ];

  const canSave =
    reasonFilled && values.corrective_action.trim().length > 0 && !submitting;

  const saveOnShortcut = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSave) {
      e.preventDefault();
      onConfirm();
    }
  };

  const box = (key: EoDelayKey) =>
    `w-full rounded-xl border-2 bg-[hsl(var(--background))] px-4 py-2.5 text-sm text-[hsl(var(--foreground))] transition-all focus:outline-none focus:ring-2 disabled:opacity-60 ${
      errors[key]
        ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
        : "border-[hsl(var(--border))] focus:border-[hsl(var(--primary))] focus:ring-[hsl(var(--primary)/0.2)]"
    }`;

  const footer = (key: EoDelayKey, hint: string) => (
    <div className="mt-1 flex items-start justify-between gap-3 text-xs">
      {errors[key] ? (
        <span id={`eo-${key}-hint`} className="text-red-600 dark:text-red-400">
          {errors[key]}
        </span>
      ) : (
        <span
          id={`eo-${key}-hint`}
          className="text-[hsl(var(--muted-foreground))]"
        >
          {hint}
        </span>
      )}
      <span className="tabular-nums text-[hsl(var(--muted-foreground))]">
        {values[key].length}/{MAX_TEXT}
      </span>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => undefined : onCancel}
      closeOnOverlayClick={!submitting}
      size="2xl"
    >
      <ModalHeader>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <ModalTitle>
              {t("eo.delayReason.title", "This item is late")}
            </ModalTitle>
            <ModalDescription>
              {t(
                "eo.delayReason.subtitle",
                "Record why it is late and what will be done to finish it. Both are required before the item can be updated.",
              )}
            </ModalDescription>
          </div>
        </div>
      </ModalHeader>

      <ModalBody>
        <div className="space-y-5">
          {dueText && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800/60 dark:bg-red-900/20 dark:text-red-200">
              <span>
                {t("eo.delayReason.dueOn", {
                  date: dueText,
                  defaultValue: "Due on {{date}}",
                })}
              </span>
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                {t("eo.delayReason.daysLate", {
                  count: daysLate,
                  defaultValue: "{{count}} day(s) late",
                })}
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="eo-delay_reason"
              className="mb-1.5 block text-sm font-medium text-[hsl(var(--foreground))]"
            >
              {t("eo.delayReason.reasonLabel", "Reason for the delay")}
              <span className="ms-0.5 text-red-500">*</span>
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {reasonSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={submitting}
                  onClick={() => onChange({ delay_reason: s })}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-50 ${
                    values.delay_reason.trim() === s
                      ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
                      : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <textarea
              id="eo-delay_reason"
              autoFocus={!reasonFilled}
              rows={3}
              maxLength={MAX_TEXT}
              value={values.delay_reason}
              disabled={submitting}
              onChange={(e) => onChange({ delay_reason: e.target.value })}
              onKeyDown={saveOnShortcut}
              placeholder={t(
                "eo.delayReason.reasonPlaceholder",
                "For example: the supporting body sent its input two weeks late",
              )}
              aria-invalid={!!errors.delay_reason}
              aria-describedby="eo-delay_reason-hint"
              className={box("delay_reason")}
            />
            {footer(
              "delay_reason",
              t(
                "eo.delayReason.reasonHint",
                "Pick a common reason or write your own.",
              ),
            )}
          </div>

          <div>
            <label
              htmlFor="eo-corrective_action"
              className="mb-1.5 block text-sm font-medium text-[hsl(var(--foreground))]"
            >
              {t("eo.delayReason.actionLabel", "Corrective action")}
              <span className="ms-0.5 text-red-500">*</span>
            </label>
            <textarea
              id="eo-corrective_action"
              autoFocus={reasonFilled}
              rows={3}
              maxLength={MAX_TEXT}
              value={values.corrective_action}
              disabled={submitting}
              onChange={(e) => onChange({ corrective_action: e.target.value })}
              onKeyDown={saveOnShortcut}
              placeholder={t(
                "eo.delayReason.actionPlaceholder",
                "For example: weekly follow-up with the supporting body; finish by 30 December",
              )}
              aria-invalid={!!errors.corrective_action}
              aria-describedby="eo-corrective_action-hint"
              className={box("corrective_action")}
            />
            {footer(
              "corrective_action",
              t(
                "eo.delayReason.actionHint",
                "What will be done, by whom and by when. Press Ctrl + Enter to save.",
              ),
            )}
          </div>
        </div>
      </ModalBody>

      <ModalFooter>
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded-xl border border-[hsl(var(--border))] px-4 py-2 text-sm font-medium text-[hsl(var(--foreground))] transition-colors hover:bg-[hsl(var(--muted))] disabled:opacity-50"
        >
          {cancelLabel ?? t("eo.delayReason.later", "Later")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={!canSave}
          className="inline-flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-2 text-sm font-medium text-[hsl(var(--primary-foreground))] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {saveLabel ?? t("eo.delayReason.save", "Save the reason")}
        </button>
      </ModalFooter>
    </Modal>
  );
};

export default EoDelayReasonModal;
