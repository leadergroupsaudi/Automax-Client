import React from "react";
import { useTranslation } from "react-i18next";
import { Inbox, AlertTriangle, RefreshCw, Plus } from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "@/lib/utils";

/**
 * The one empty / error placeholder, for every list, table and widget.
 *
 * Two states from one component, because they sit in the same slot and differ
 * only in tone: `empty` is "there is nothing here yet" and offers a way to add
 * something; `error` is "we could not load it" and offers a retry. Keeping
 * them apart would let the two drift, which is the defect this replaces —
 * before this, every list wrote its own centred <p>.
 *
 * Nothing here is domain-aware ON PURPOSE: it lives in components/common and
 * is used outside the admin panel too, so it takes its icon, wording and
 * action from the caller and fetches nothing. Callers pass translated strings;
 * only the two fallback messages and the default action labels are translated
 * here, since a caller that supplies neither still must not render English
 * into an Arabic page.
 */

export type EmptyStateVariant = "empty" | "error";

export interface EmptyStateProps {
  variant?: EmptyStateVariant;
  /**
   * Overrides the variant's default icon. Pass a rendered element, or an
   * explicit `null` to render no icon at all — a compact placeholder inside a
   * config section reads better as a line of text than as an icon and a line.
   */
  icon?: React.ReactNode;
  /** The bold line. Optional: a message alone reads fine. */
  title?: string;
  /** The explanation under the title. Falls back to the variant's wording. */
  message?: string;
  /** The button label. Falls back to "Create" / "Retry" per variant. */
  actionLabel?: string;
  /** Omit to render no button — a read-only table has nothing to offer. */
  onAction?: () => void;
  /**
   * Replaces the built-in button outright, for a caller whose action is not
   * one button: a list that offers "Clear filters" when filtered and "Create"
   * when merely empty. Supplying it ignores actionLabel/onAction.
   */
  action?: React.ReactNode;
  /** Shows the action button busy, for a retry that is in flight. */
  isActionLoading?: boolean;
  /** `sm` for a widget or a table body; `md` (default) for a page. */
  size?: "sm" | "md";
  /** Drops the card border and background, to sit inside an existing card. */
  bare?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  variant = "empty",
  icon,
  title,
  message,
  actionLabel,
  onAction,
  action,
  isActionLoading = false,
  size = "md",
  bare = false,
  className,
}) => {
  const { t } = useTranslation();
  const isError = variant === "error";

  const defaultIcon = isError ? (
    <AlertTriangle
      className={cn(
        size === "sm" ? "w-8 h-8" : "w-12 h-12",
        "text-amber-400 dark:text-amber-500/80",
      )}
    />
  ) : (
    <Inbox
      className={cn(
        size === "sm" ? "w-8 h-8" : "w-12 h-12",
        "text-slate-300 dark:text-slate-600",
      )}
    />
  );

  // `icon === undefined` means "use the variant default"; an explicit `null`
  // means "no icon", which `??` alone would not distinguish.
  const resolvedIcon = icon === undefined ? defaultIcon : icon;

  const resolvedMessage =
    message ??
    (isError
      ? t(
          "common.emptyState.errorMessage",
          "Something went wrong while loading this. Please try again.",
        )
      : t("common.emptyState.emptyMessage", "There is nothing here yet."));

  const resolvedActionLabel =
    actionLabel ??
    (isError
      ? t("common.emptyState.retry", "Retry")
      : t("common.emptyState.create", "Create"));

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "text-center",
        size === "sm" ? "p-6" : "p-12",
        !bare &&
          "rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80",
        className,
      )}
    >
      {resolvedIcon && (
        <div className="flex justify-center mb-4">{resolvedIcon}</div>
      )}

      {title && (
        <h3
          className={cn(
            "font-semibold text-slate-900 dark:text-slate-100 mb-1",
            size === "sm" ? "text-sm" : "text-base",
          )}
        >
          {title}
        </h3>
      )}

      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
        {resolvedMessage}
      </p>

      {action ? (
        <div className="mt-5">{action}</div>
      ) : (
        onAction && (
          <Button
            type="button"
            variant={isError ? "outline" : "default"}
            size={size === "sm" ? "sm" : "default"}
            onClick={onAction}
            isLoading={isActionLoading}
            leftIcon={
              isError ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )
            }
            className="mt-5"
          >
            {resolvedActionLabel}
          </Button>
        )
      )}
    </div>
  );
};

export default EmptyState;
