import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Loader2, PencilLine, Save } from "lucide-react";
import {
  Modal,
  ModalBody,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../ui/Modal";
import { EoFieldValue } from "./EoFieldValue";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { EoFieldDefinition } from "../../types/eoRecord";

export interface EoPendingChange {
  field: EoFieldDefinition;
  old: unknown;
  next: unknown;
}

interface EoChangeReasonModalProps {
  isOpen: boolean;
  changes: EoPendingChange[];
  reason: string;
  error?: string;
  submitting: boolean;
  recordId?: string;
  onReasonChange: React.Dispatch<string>;
  onCancel: () => void;
  onConfirm: () => void;
}

const MAX_REASON = 500;

export const EoChangeReasonModal: React.FC<EoChangeReasonModalProps> = ({
  isOpen,
  changes,
  reason,
  error,
  submitting,
  recordId,
  onReasonChange,
  onCancel,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const suggestions = [
    t("eo.changeReason.suggestCorrection", "Correcting a mistake"),
    t("eo.changeReason.suggestRequest", "Requested by the owner"),
    t("eo.changeReason.suggestScope", "Scope or plan changed"),
    t("eo.changeReason.suggestDeadline", "Deadline adjusted"),
  ];
  const trimmed = reason.trim();
  const canSave = trimmed.length > 0 && !submitting;

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? () => undefined : onCancel}
      closeOnOverlayClick={!submitting}
      size="2xl"
    >
      <ModalHeader>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <PencilLine className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <ModalTitle>
              {t("eo.changeReason.title", "Review your changes")}
            </ModalTitle>
            <ModalDescription>
              {t(
                "eo.changeReason.subtitle",
                "Tell us why you are making these changes. The reason is saved in the record's history.",
              )}
            </ModalDescription>
          </div>
        </div>
      </ModalHeader>

      <ModalBody>
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[hsl(var(--muted-foreground))]">
              {t("eo.changeReason.changed", {
                count: changes.length,
                defaultValue: "{{count}} field(s) changed",
              })}
            </p>
            <ul className="max-h-56 divide-y divide-[hsl(var(--border))] overflow-y-auto rounded-lg border border-[hsl(var(--border))]">
              {changes.map((c) => (
                <li
                  key={c.field.key}
                  className="grid grid-cols-1 gap-1 px-3 py-2 text-sm sm:grid-cols-[minmax(7rem,11rem)_1fr] sm:gap-3"
                >
                  <span className="font-medium text-[hsl(var(--foreground))]">
                    <bdi>
                      {localize(
                        c.field as unknown as Record<string, unknown>,
                        "label",
                      ) || c.field.key}
                    </bdi>
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="min-w-0 rounded-md bg-red-50 px-2 py-0.5 text-red-800 line-through decoration-red-300 dark:bg-red-900/20 dark:text-red-200">
                      <EoFieldValue
                        field={c.field}
                        value={c.old}
                        recordId={recordId}
                        compact
                      />
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 flex-shrink-0 text-[hsl(var(--muted-foreground))] rtl:-rotate-180"
                      aria-hidden="true"
                    />
                    <span className="sr-only">
                      {t("eo.detail.history.toState", "to")}
                    </span>
                    <span className="min-w-0 rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
                      <EoFieldValue
                        field={c.field}
                        value={c.next}
                        recordId={recordId}
                        compact
                      />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label
              htmlFor="eo-change-reason"
              className="mb-1.5 block text-sm font-medium text-[hsl(var(--foreground))]"
            >
              {t("eo.changeReason.label", "Reason for the change")}
              <span className="ms-0.5 text-red-500">*</span>
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={submitting}
                  onClick={() => onReasonChange(s)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-50 ${
                    trimmed === s
                      ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
                      : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--primary))]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <textarea
              id="eo-change-reason"
              ref={inputRef}
              rows={3}
              maxLength={MAX_REASON}
              value={reason}
              disabled={submitting}
              onChange={(e) => onReasonChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && canSave) {
                  e.preventDefault();
                  onConfirm();
                }
              }}
              placeholder={t(
                "eo.changeReason.placeholder",
                "For example: the deadline moved after the meeting on 8 December",
              )}
              aria-invalid={!!error}
              aria-describedby="eo-change-reason-hint"
              className={`w-full rounded-xl border-2 bg-[hsl(var(--background))] px-4 py-2.5 text-sm text-[hsl(var(--foreground))] transition-all focus:outline-none focus:ring-2 disabled:opacity-60 ${
                error
                  ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                  : "border-[hsl(var(--border))] focus:border-[hsl(var(--primary))] focus:ring-[hsl(var(--primary)/0.2)]"
              }`}
            />
            <div
              id="eo-change-reason-hint"
              className="mt-1 flex items-start justify-between gap-3 text-xs"
            >
              {error ? (
                <span className="text-red-600 dark:text-red-400">{error}</span>
              ) : (
                <span className="text-[hsl(var(--muted-foreground))]">
                  {t("eo.changeReason.hint", "Press Ctrl + Enter to save.")}
                </span>
              )}
              <span className="tabular-nums text-[hsl(var(--muted-foreground))]">
                {reason.length}/{MAX_REASON}
              </span>
            </div>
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
          {t("eo.changeReason.back", "Back to editing")}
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
          {t("eo.changeReason.save", "Save changes")}
        </button>
      </ModalFooter>
    </Modal>
  );
};

export default EoChangeReasonModal;
