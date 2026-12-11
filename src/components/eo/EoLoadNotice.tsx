import React from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2, RotateCw } from "lucide-react";

interface EoLoadQuery {
  isLoading: boolean;
  isError: boolean;
  isFetching?: boolean;
  refetch: () => unknown;
}

interface EoLoadNoticeProps {
  queries: (EoLoadQuery | null | undefined | false)[];
  what?: string;
}

export const EoLoadNotice: React.FC<EoLoadNoticeProps> = ({
  queries,
  what,
}) => {
  const { t } = useTranslation();
  const live = queries.filter((q): q is EoLoadQuery => !!q);
  const failed = live.filter((q) => q.isError);
  if (failed.length > 0) {
    const retrying = failed.some((q) => q.isFetching);
    return (
      <p
        role="alert"
        className="mt-1 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400"
      >
        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
        <span>
          {what
            ? t("eo.load.failedWhat", {
                what,
                defaultValue: "Could not load {{what}}.",
              })
            : t("eo.load.failed", "Could not load the list.")}
        </span>
        <button
          type="button"
          disabled={retrying}
          onClick={() => failed.forEach((q) => q.refetch())}
          className="inline-flex items-center gap-1 font-medium underline disabled:opacity-50"
        >
          <RotateCw
            className={`w-3 h-3 ${retrying ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {t("eo.load.retry", "Retry")}
        </button>
      </p>
    );
  }
  if (live.some((q) => q.isLoading)) {
    return (
      <p
        role="status"
        className="mt-1 flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        {what
          ? t("eo.load.loadingWhat", {
              what,
              defaultValue: "Loading {{what}}…",
            })
          : t("common.loading", "Loading…")}
      </p>
    );
  }
  return null;
};
