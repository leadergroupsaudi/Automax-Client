import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FileClock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import {
  INCIDENT_DRAFTS_QUERY_KEY,
  INCIDENT_DRAFT_CONFIG_QUERY_KEY,
  incidentDraftApi,
  incidentDraftConfigApi,
  type IncidentDraftSettings,
} from "@/api/incidentDrafts";

const inputClass =
  "w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-primary focus:border-transparent disabled:opacity-60";

type Draft = Record<keyof IncidentDraftSettings, string>;

const toDraft = (s: IncidentDraftSettings): Draft => ({
  ttl_days: String(s.ttl_days),
  expiry_warn_days: String(s.expiry_warn_days),
  autosave_seconds: String(s.autosave_seconds),
});

/** Draft retention, expiry warning and auto-save settings; saved on its own. */
export function IncidentDraftConfigCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  // Effective values (config over env defaults) plus the stored row.
  const effective = useQuery({
    queryKey: [...INCIDENT_DRAFTS_QUERY_KEY, "settings"],
    queryFn: incidentDraftApi.settings,
  });
  const row = useQuery({
    queryKey: INCIDENT_DRAFT_CONFIG_QUERY_KEY,
    queryFn: incidentDraftConfigApi.getRow,
  });

  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => {
    if (effective.data) setDraft(toDraft(effective.data));
  }, [effective.data]);

  const ttl = Number(draft?.ttl_days);
  const warn = Number(draft?.expiry_warn_days);
  const autosave = Number(draft?.autosave_seconds);
  const errors: Partial<Draft> = {};
  if (!Number.isInteger(ttl) || ttl < 0 || ttl > 3650)
    errors.ttl_days = t(
      "settings.drafts.ttlInvalid",
      "Enter 0–3650 days (0 keeps drafts forever)",
    );
  if (!Number.isInteger(warn) || warn < 0 || (ttl > 0 && warn > ttl))
    errors.expiry_warn_days = t(
      "settings.drafts.warnInvalid",
      "Enter 0 up to the number of days drafts are kept",
    );
  if (!Number.isInteger(autosave) || autosave < 10 || autosave > 3600)
    errors.autosave_seconds = t(
      "settings.drafts.autosaveInvalid",
      "Enter 10–3600 seconds",
    );

  const dirty =
    !!draft &&
    !!effective.data &&
    JSON.stringify(draft) !== JSON.stringify(toDraft(effective.data));

  const save = useMutation({
    mutationFn: () =>
      incidentDraftConfigApi.save(row.data ?? null, {
        ttl_days: ttl,
        expiry_warn_days: warn,
        autosave_seconds: autosave,
      }),
    onSuccess: async () => {
      // The server reloads configs about once a minute; show the saved values now.
      queryClient.setQueryData([...INCIDENT_DRAFTS_QUERY_KEY, "settings"], {
        ttl_days: ttl,
        expiry_warn_days: warn,
        autosave_seconds: autosave,
      });
      await queryClient.invalidateQueries({
        queryKey: INCIDENT_DRAFT_CONFIG_QUERY_KEY,
      });
      toast.success(
        t(
          "settings.drafts.saved",
          "Draft settings saved. They apply within a minute.",
        ),
      );
    },
    onError: (error: any) =>
      toast.error(
        error?.response?.data?.error ||
          t("settings.saveFailed", "Failed to update settings"),
      ),
  });

  const loading = effective.isPending || row.isPending || !draft;
  const field = (
    key: keyof IncidentDraftSettings,
    label: string,
    hint: string,
  ) => (
    <div>
      <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
        {label}
      </label>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={draft?.[key] ?? ""}
        disabled={loading || save.isPending}
        onChange={(e) =>
          setDraft((prev) => (prev ? { ...prev, [key]: e.target.value } : prev))
        }
        className={inputClass}
      />
      {errors[key] ? (
        <p className="mt-1 text-xs text-[hsl(var(--destructive))]">
          {errors[key]}
        </p>
      ) : (
        <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
          {hint}
        </p>
      )}
    </div>
  );

  return (
    <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
      <div className="flex items-center gap-3 mb-2">
        <FileClock className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
          {t("settings.drafts.title", "Incident drafts")}
        </h2>
        {loading && (
          <Loader2 className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
        )}
      </div>
      <p className="text-sm text-[hsl(var(--muted-foreground))] mb-6">
        {t(
          "settings.drafts.description",
          "How long agents' saved drafts are kept and how often the form auto-saves.",
        )}
      </p>
      {effective.isError ? (
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t("settings.drafts.loadFailed", "Couldn't load the draft settings.")}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {field(
              "ttl_days",
              t("settings.drafts.ttl", "Delete drafts after (days)"),
              t(
                "settings.drafts.ttlHint",
                "Counted from the last save. 0 keeps drafts until deleted.",
              ),
            )}
            {field(
              "expiry_warn_days",
              t("settings.drafts.warn", "Expiry warning (days)"),
              t(
                "settings.drafts.warnHint",
                "Show “Expires in X days” this many days before.",
              ),
            )}
            {field(
              "autosave_seconds",
              t("settings.drafts.autosave", "Auto-save every (seconds)"),
              t(
                "settings.drafts.autosaveHint",
                "Only drafts saved once, and only when changed.",
              ),
            )}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {dirty && (
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() =>
                  effective.data && setDraft(toDraft(effective.data))
                }
              >
                {t("common.cancel")}
              </Button>
            )}
            <Button
              type="button"
              disabled={!dirty || Object.keys(errors).length > 0 || loading}
              isLoading={save.isPending}
              onClick={() => save.mutate()}
            >
              {t("settings.drafts.save", "Save draft settings")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
