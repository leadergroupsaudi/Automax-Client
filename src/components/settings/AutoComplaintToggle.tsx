import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import usePermissions from "@/hooks/usePermissions";
import {
  SATISFACTION_CONFIG_QUERY_KEY,
  satisfactionConfigApi,
  type SatisfactionConfig,
} from "@/api/satisfactionConfig";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/utils/apiError";

/** Feature toggle: complaint on a Not Satisfied evaluation. Saves as soon as it is clicked. */
export function AutoComplaintToggle() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const canView = hasPermission("configs:view");
  const { data: config } = useQuery({
    queryKey: SATISFACTION_CONFIG_QUERY_KEY,
    queryFn: satisfactionConfigApi.get,
    enabled: canView,
    retry: false,
  });
  const isEnabled = !!config?.value?.auto_complaint_creation;

  const saveMutation = useMutation({
    mutationFn: (current: SatisfactionConfig) =>
      satisfactionConfigApi.save(current, {
        ...current.value,
        auto_complaint_creation: !current.value?.auto_complaint_creation,
      }),
    onSuccess: () => toast.success(t("satisfaction.config.saved")),
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, t("satisfaction.config.saveFailed")),
      ),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: SATISFACTION_CONFIG_QUERY_KEY,
      }),
  });

  if (!canView) return null;

  const label = t("satisfaction.autoComplaint.title");
  return (
    <div className="flex items-center justify-between gap-4 p-4 bg-[hsl(var(--muted))] rounded-lg">
      <div className="flex-1">
        <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
          {label}
        </h3>
        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
          {t("satisfaction.autoComplaint.description")}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={isEnabled}
        aria-label={label}
        disabled={
          !config || !hasPermission("configs:update") || saveMutation.isPending
        }
        onClick={() => config && saveMutation.mutate(config)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-50",
          isEnabled ? "bg-violet-600" : "bg-gray-300 dark:bg-gray-600",
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
            isEnabled
              ? "translate-x-6 rtl:-translate-x-6"
              : "translate-x-1 rtl:-translate-x-1",
          )}
        />
      </button>
    </div>
  );
}
