import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Repeat } from "lucide-react";
import usePermissions from "@/hooks/usePermissions";
import {
  SATISFACTION_CONFIG_QUERY_KEY,
  satisfactionConfigApi,
  type SatisfactionConfig,
  type SatisfactionLimits,
} from "@/api/satisfactionConfig";
import { Button } from "@/components/ui";
import { getApiErrorMessage } from "@/utils/apiError";

const FIELDS: {
  key: keyof SatisfactionLimits;
  label: string;
  fallback: number;
  max?: number;
}[] = [
  { key: "max_send_failures", label: "maxSendFailures", fallback: 3 },
  { key: "retry_delay_seconds", label: "retryDelay", fallback: 60 },
  { key: "send_timeout_seconds", label: "sendTimeout", fallback: 10, max: 60 },
];

function LimitsForm({
  config,
  canUpdate,
}: {
  config: SatisfactionConfig;
  canUpdate: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SatisfactionLimits>(
    () =>
      Object.fromEntries(
        FIELDS.map((f) => [f.key, config.value?.[f.key] ?? f.fallback]),
      ) as unknown as SatisfactionLimits,
  );

  const saveMutation = useMutation({
    // The save replaces the whole value, so keep the keys this form does not edit.
    mutationFn: () =>
      satisfactionConfigApi.save(config, { ...config.value, ...form }),
    onSuccess: () => toast.success(t("satisfaction.config.saved")),
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, t("satisfaction.config.saveFailed")),
      ),
    // Also after a failure: a version conflict needs the current row.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: SATISFACTION_CONFIG_QUERY_KEY,
      }),
  });

  const isValid = FIELDS.every(
    (f) => form[f.key] >= 1 && (!f.max || form[f.key] <= f.max),
  );

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (isValid) saveMutation.mutate();
      }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {FIELDS.map((field) => (
          <label key={field.key} className="block">
            <span className="mb-1 block text-xs font-medium text-[hsl(var(--muted-foreground))]">
              {t(`satisfaction.config.${field.label}`)}
            </span>
            <input
              type="number"
              min={1}
              max={field.max}
              disabled={!canUpdate}
              value={form[field.key] || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  [field.key]: parseInt(e.target.value, 10) || 0,
                })
              }
              className="h-10 w-full rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] disabled:opacity-60"
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-[hsl(var(--muted-foreground))]">
        {t("satisfaction.config.delayHint")}
      </p>
      {canUpdate && (
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={!isValid}
            isLoading={saveMutation.isPending}
          >
            {t("common.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

export function SatisfactionConfigCard() {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canView = hasPermission("configs:view");
  const {
    data: config,
    isLoading,
    isError,
  } = useQuery({
    queryKey: SATISFACTION_CONFIG_QUERY_KEY,
    queryFn: satisfactionConfigApi.get,
    enabled: canView,
    retry: false,
  });

  if (!canView) return null;

  return (
    <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="rounded-xl bg-violet-100 p-3 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
          <Repeat className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-tight">
            {t("satisfaction.config.title")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
            {t("satisfaction.config.description")}
          </p>
        </div>
      </div>
      {isLoading && <Loader2 className="mx-auto mt-5 h-5 w-5 animate-spin" />}
      {isError && (
        <p className="mt-5 text-sm text-[hsl(var(--muted-foreground))]">
          {t("satisfaction.config.unavailable")}
        </p>
      )}
      {config && (
        // A new key after each save reloads the form from the stored values.
        <LimitsForm
          key={config.version}
          config={config}
          canUpdate={hasPermission("configs:update")}
        />
      )}
    </section>
  );
}
