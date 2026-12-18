import { useState } from "react";
import { useTranslation } from "react-i18next";
import { X, Copy, Info } from "lucide-react";
import type { Goal, GoalCloneRequest } from "../../types/goal";
import { CalendarDateInput } from "../ui/CalendarDateInput";

interface GoalCloneModalProps {
  goal: Goal;
  isOpen: boolean;
  onClose: () => void;
  onClone: (data: GoalCloneRequest) => void;
  isLoading?: boolean;
}

export function GoalCloneModal({
  goal,
  isOpen,
  onClose,
  onClone,
  isLoading,
}: GoalCloneModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(
    t("goals.components.clone.copyOfPrefix", { title: goal.title }),
  );
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [reviewDate, setReviewDate] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: GoalCloneRequest = {};
    if (title.trim()) data.title = title.trim();
    if (startDate) data.start_date = `${startDate}T00:00:00Z`;
    if (targetDate) data.target_date = `${targetDate}T00:00:00Z`;
    if (reviewDate) data.review_date = `${reviewDate}T00:00:00Z`;
    onClone(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700/60 dark:bg-slate-800/80">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
            <Copy className="h-5 w-5" />
            {t("goals.components.clone.title")}
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-300"
            aria-label={t("common.close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t("goals.components.clone.infoText")}</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              {t("goals.components.clone.titleLabel")}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("goals.components.clone.startDate")}
              </label>
              <CalendarDateInput
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("goals.components.clone.targetDate")}
              </label>
              <CalendarDateInput
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("goals.components.clone.reviewDate")}
              </label>
              <CalendarDateInput
                type="date"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isLoading
                ? t("goals.components.clone.cloning")
                : t("goals.components.clone.cloneGoal")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
