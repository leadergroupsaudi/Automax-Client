import { useTranslation } from "react-i18next";
import { AlertTriangle, Loader2 } from "lucide-react";

interface Props {
  isSaving: boolean;
  lastSavedAt: Date | null;
  lastSaveWasAuto: boolean;
  autoSaveFailed: boolean;
  /** Days left before the draft is deleted; set only inside the warning window. */
  daysToExpiry: number | null;
}

/** DRAFT banner on a draft opened in the Create Incident form. */
export function DraftBanner({
  isSaving,
  lastSavedAt,
  lastSaveWasAuto,
  autoSaveFailed,
  daysToExpiry,
}: Props) {
  const { t, i18n } = useTranslation();
  const time = lastSavedAt?.toLocaleTimeString(i18n.language, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="rounded-xl border border-amber-400/70 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="rounded-md bg-amber-500 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-slate-900">
          {t("drafts.badge", "Draft")}
        </span>
        <p className="flex-1 min-w-0 text-sm text-amber-900 dark:text-amber-100">
          {t(
            "drafts.bannerMessage",
            "This is a draft, not an incident. Status changes, assignment and notifications start only after you publish it.",
          )}
        </p>
        <span className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1 whitespace-nowrap">
          {isSaving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t("drafts.saving", "Saving...")}
            </>
          ) : autoSaveFailed ? (
            <span className="text-red-700 dark:text-red-400">
              {t("drafts.autoSaveFailed", "Auto-save failed")}
            </span>
          ) : time ? (
            lastSaveWasAuto ? (
              t("drafts.autoSavedAt", {
                time,
                defaultValue: "Auto-saved {{time}}",
              })
            ) : (
              t("drafts.savedAt", { time, defaultValue: "Saved {{time}}" })
            )
          ) : null}
        </span>
      </div>
      {daysToExpiry !== null && (
        <p className="mt-2 flex items-center gap-1 text-sm font-medium text-red-700 dark:text-red-400">
          <AlertTriangle className="w-4 h-4" />
          {t("drafts.expiresIn", {
            count: daysToExpiry,
            defaultValue: "Expires in {{count}} days",
          })}
        </p>
      )}
    </div>
  );
}
