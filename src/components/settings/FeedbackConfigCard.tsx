import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  Repeat,
  Smartphone,
  UserX,
  Zap,
} from "lucide-react";
import usePermissions from "@/hooks/usePermissions";
import { integrationApi } from "@/api/integration";
import { classificationApi } from "@/api/admin";
import { HierarchicalTreeSelect, type TreeNode } from "@/components/ui";
import type { Classification } from "@/types";
import {
  FEEDBACK_SETTINGS_QUERY_KEY,
  feedbackConfigApi,
  type FeedbackAction,
  type FeedbackChannel,
  type FeedbackSettings,
} from "@/api/feedbackConfig";

const CHANNELS: { id: FeedbackChannel; label: string; icon: typeof Mail }[] = [
  { id: "sms", label: "SMS", icon: Smartphone },
  { id: "email", label: "Email", icon: Mail },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
];
const DEFAULT_FALLBACK_MINUTES = 60;
const TONE: Record<FeedbackChannel, string> = {
  sms: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  email: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  whatsapp:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
};
const isReady = (a: FeedbackAction) =>
  a.channel === "whatsapp" ? !!a.integration_script_id : !!a.template_code;

// Same field styles as the workflow transition editor.
const panel =
  "rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 shadow-sm";
const input =
  "h-10 px-3 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] disabled:opacity-60";
const fieldLabel =
  "block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1";

function Toggle({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:opacity-60 ${checked ? "bg-violet-600" : "bg-gray-300 dark:bg-gray-600"}`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`}
      />
    </button>
  );
}

function SectionHead({
  icon: Icon,
  title,
  desc,
  children,
}: {
  icon: typeof Mail;
  title: string;
  desc: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="rounded-xl bg-violet-100 p-3 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
        <Icon className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold leading-tight">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[hsl(var(--muted-foreground))]">
          {desc}
        </p>
      </div>
      {children}
    </div>
  );
}

/** Small checkbox row: SMS / Email / WhatsApp / All. */
function ChannelChecks({
  selected,
  blocked = [],
  disabled,
  onToggle,
  onAll,
}: {
  selected: FeedbackChannel[];
  blocked?: FeedbackChannel[];
  disabled: boolean;
  onToggle: (c: FeedbackChannel) => void;
  onAll: () => void;
}) {
  const { t } = useTranslation();
  const usable = CHANNELS.filter((c) => !blocked.includes(c.id));
  const allOn =
    usable.length > 0 && usable.every((c) => selected.includes(c.id));
  const item =
    "flex items-center gap-1.5 text-xs font-medium cursor-pointer select-none";
  const box =
    "h-3.5 w-3.5 cursor-pointer accent-violet-600 disabled:cursor-not-allowed";
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-[hsl(var(--muted))]/50 px-4 py-2.5">
      {CHANNELS.map(({ id, label }) => (
        <label
          key={id}
          className={`${item} ${blocked.includes(id) ? "cursor-not-allowed opacity-40" : ""}`}
        >
          <input
            type="checkbox"
            className={box}
            disabled={disabled || blocked.includes(id)}
            checked={selected.includes(id)}
            onChange={() => onToggle(id)}
          />
          {label}
        </label>
      ))}
      <span className="h-4 w-px bg-[hsl(var(--border))]" />
      <label className={item}>
        <input
          type="checkbox"
          className={box}
          disabled={disabled || usable.length === 0}
          checked={allOn}
          onChange={onAll}
        />
        {t("settings.feedback.all", "All")}
      </label>
    </div>
  );
}

/** SMS / Email settings, laid out like the workflow transition action editor. */
function TemplateSettings({
  channel,
  step,
  disabled,
  onChange,
}: {
  channel: "sms" | "email";
  step: FeedbackAction;
  disabled: boolean;
  onChange: (p: Partial<FeedbackAction>) => void;
}) {
  const isEmail = channel === "email";
  const { data = [] } = useQuery({
    queryKey: ["admin", "feedback-templates", channel],
    queryFn: () => feedbackConfigApi.templates(channel),
  });
  return (
    <div className="space-y-3 pt-1">
      <div
        className={`flex items-center gap-2 text-sm font-medium ${isEmail ? "text-blue-600" : "text-green-600"}`}
      >
        {isEmail ? <Mail className="h-4 w-4" /> : <span>📱</span>}
        {isEmail ? "Email Notification Settings" : "SMS Settings"}
      </div>
      <div>
        <label className={fieldLabel}>
          {isEmail ? "Email Template" : "SMS Template"}
        </label>
        <select
          className={`${input} w-full`}
          disabled={disabled}
          value={step.template_code}
          onChange={(e) => onChange({ template_code: e.target.value })}
        >
          <option value="">— Select a template —</option>
          {step.template_code &&
            !data.some((x) => x.code === step.template_code) && (
              <option value={step.template_code}>{step.template_code}</option>
            )}
          {data.map((tpl) => (
            <option key={tpl.id ?? tpl.code} value={tpl.code}>
              {isEmail && tpl.action_type ? `[${tpl.action_type}] ` : ""}
              {tpl.name} ({tpl.code})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/** WhatsApp integration trigger, laid out like the workflow transition trigger form. */
function WhatsAppTrigger({
  step,
  disabled,
  onChange,
}: {
  step: FeedbackAction;
  disabled: boolean;
  onChange: (p: Partial<FeedbackAction>) => void;
}) {
  const { data } = useQuery({
    queryKey: ["integration-scripts", true],
    queryFn: () => integrationApi.listScripts(true),
  });
  const scripts = data?.data?.data ?? [];
  const { data: tree } = useQuery({
    queryKey: ["classifications-tree"],
    queryFn: async () =>
      ((await classificationApi.getTree()).data ?? []) as Classification[],
    staleTime: 5 * 60 * 1000,
  });
  const label =
    "block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5";
  const sw = (on: boolean, set: (v: boolean) => void) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => set(!on)}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${on ? "bg-[hsl(var(--primary))]" : "bg-[hsl(var(--muted))]"}`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-[18px]" : "translate-x-[3px]"}`}
      />
    </button>
  );
  return (
    <div className="space-y-5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))]/30 p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-green-600">
        <Zap className="h-4 w-4" />
        Integration Trigger
      </div>
      <div>
        <label className={label}>
          Script <span className="text-[hsl(var(--destructive))]">*</span>
        </label>
        <select
          className={`${input} w-full`}
          disabled={disabled}
          value={step.integration_script_id ?? ""}
          onChange={(e) => onChange({ integration_script_id: e.target.value })}
        >
          <option value="">Select script…</option>
          {scripts.map((s) => (
            <option key={s.id} value={s.id}>
              [{s.script_type === "javascript" ? "JS" : "HTTP"}] {s.name}
            </option>
          ))}
        </select>
        {scripts.length === 0 && (
          <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
            No active scripts. Create one in Integration Scripts first.
          </p>
        )}
      </div>
      <div>
        <label className={label}>
          Field Mappings{" "}
          <span className="text-xs font-normal text-[hsl(var(--muted-foreground))]">
            (optional JSON, leave empty to include all default fields)
          </span>
        </label>
        <textarea
          rows={3}
          disabled={disabled}
          value={step.field_mappings ?? ""}
          onChange={(e) => onChange({ field_mappings: e.target.value })}
          placeholder='[{"source":"title","target":"summary"},{"source":"incident_number","target":"ref"}]'
          className="w-full resize-none rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 font-mono text-xs text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
        />
        <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
          Available sources: id, incident_number, title, description,
          record_type, classification_name, current_state, department,
          assignee_name, assignee_email, reporter_name, due_date, sla_breached
        </p>
      </div>
      <div>
        <label className={label}>
          Classification Filter{" "}
          <span className="text-xs font-normal text-[hsl(var(--muted-foreground))]">
            (empty = run for all classifications)
          </span>
        </label>
        <HierarchicalTreeSelect
          data={(tree ?? []) as unknown as TreeNode[]}
          selectedIds={step.classification_ids ?? []}
          onSelectionChange={(ids) => onChange({ classification_ids: ids })}
          emptyMessage="No classifications found"
        />
      </div>
      <div className="flex items-center gap-6">
        <label className="flex cursor-pointer items-center gap-2">
          {sw(step.is_async ?? true, (v) => onChange({ is_async: v }))}
          <span className="text-sm">Run async</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          {sw(step.is_active ?? true, (v) => onChange({ is_active: v }))}
          <span className="text-sm">Active</span>
        </label>
      </div>
    </div>
  );
}

/** Admin > Feedback: complaint rule, channels, fallback (minutes) and attempt limit. */
export function FeedbackConfigCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("configs:update");

  const query = useQuery({
    queryKey: FEEDBACK_SETTINGS_QUERY_KEY,
    queryFn: feedbackConfigApi.get,
  });
  const [draft, setDraft] = useState<FeedbackSettings | null>(null);
  const [fallbackOn, setFallbackOn] = useState(false);
  useEffect(() => {
    if (!query.data) return;
    setDraft(query.data);
    setFallbackOn(query.data.automation_actions.some((a) => a.is_fallback));
  }, [query.data]);

  const save = useMutation({
    mutationFn: (s: FeedbackSettings) => feedbackConfigApi.save(s),
    onSuccess: (saved) => {
      queryClient.setQueryData(FEEDBACK_SETTINGS_QUERY_KEY, saved);
      toast.success(t("settings.feedback.saved", "Feedback settings saved"));
    },
    onError: (e: any) =>
      toast.error(
        e?.response?.data?.error ||
          e?.response?.data?.message ||
          t("settings.saveFailed", "Failed to update settings"),
      ),
  });

  if (query.isError) {
    return (
      <div className={panel}>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t(
            "settings.feedback.loadFailed",
            "Couldn't load the feedback settings.",
          )}
        </p>
      </div>
    );
  }
  if (!draft) {
    return (
      <div className={`${panel} flex justify-center`}>
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const all = draft.automation_actions;
  const main = all.filter((a) => !a.is_fallback);
  const fallback = all.filter((a) => a.is_fallback);
  const dirty = JSON.stringify(draft) !== JSON.stringify(query.data);
  const locked = !canEdit || save.isPending;
  const set = (patch: Partial<FeedbackSettings>) =>
    setDraft({ ...draft, ...patch });
  const setActions = (m: FeedbackAction[], f: FeedbackAction[]) =>
    set({ automation_actions: [...m, ...f] });
  const wait =
    fallback.find((a) => a.delay_minutes !== null)?.delay_minutes ??
    DEFAULT_FALLBACK_MINUTES;

  const make = (
    channel: FeedbackChannel,
    is_fallback: boolean,
  ): FeedbackAction => ({
    channel,
    template_code: "",
    is_fallback,
    delay_minutes: is_fallback ? wait : null,
    ...(channel === "whatsapp"
      ? {
          integration_script_id: "",
          field_mappings: "",
          is_async: true,
          is_active: true,
        }
      : {}),
  });
  const patchIn = (
    list: FeedbackAction[],
    channel: FeedbackChannel,
    p: Partial<FeedbackAction>,
  ) => list.map((a) => (a.channel === channel ? { ...a, ...p } : a));
  const toggleIn = (
    list: FeedbackAction[],
    c: FeedbackChannel,
    isFb: boolean,
  ) =>
    list.some((a) => a.channel === c)
      ? list.filter((a) => a.channel !== c)
      : [...list, make(c, isFb)];
  const allIn = (
    list: FeedbackAction[],
    isFb: boolean,
    blocked: FeedbackChannel[],
  ) => {
    const usable = CHANNELS.filter((c) => !blocked.includes(c.id));
    return usable.every((c) => list.some((a) => a.channel === c.id))
      ? []
      : [
          ...list,
          ...usable
            .filter((c) => !list.some((a) => a.channel === c.id))
            .map((c) => make(c.id, isFb)),
        ];
  };
  const mainChannels = main.map((a) => a.channel);
  const fbChannels = fallback.map((a) => a.channel);

  const renderPanels = (list: FeedbackAction[], isFb: boolean) =>
    list.map((s) => {
      const meta = CHANNELS.find((c) => c.id === s.channel)!;
      const change = (p: Partial<FeedbackAction>) =>
        isFb
          ? setActions(main, patchIn(fallback, s.channel, p))
          : setActions(patchIn(main, s.channel, p), fallback);
      const Icon = meta.icon;
      const ready = isReady(s);
      return (
        <details
          key={s.channel}
          open
          className="group rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 transition-colors hover:bg-[hsl(var(--muted))]/40">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONE[s.channel]}`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <h4 className="text-sm font-semibold">{meta.label}</h4>
            {ready ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                <CheckCircle2 className="h-3 w-3" />
                {t("settings.feedback.ready", "Ready")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                <AlertCircle className="h-3 w-3" />
                {s.channel === "whatsapp"
                  ? t("settings.feedback.needsScript", "Select a script")
                  : t("settings.feedback.needsTemplate", "Select a template")}
              </span>
            )}
            <ChevronDown className="ml-auto h-4 w-4 text-[hsl(var(--muted-foreground))] transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t border-[hsl(var(--border))] p-4">
            {s.channel === "whatsapp" ? (
              <WhatsAppTrigger step={s} disabled={locked} onChange={change} />
            ) : (
              <TemplateSettings
                channel={s.channel}
                step={s}
                disabled={locked}
                onChange={change}
              />
            )}
          </div>
        </details>
      );
    });

  return (
    <div className="space-y-6 pb-24">
      {!canEdit && (
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t(
            "settings.feedback.noPermission",
            "You don't have permission to change these settings.",
          )}
        </p>
      )}

      {/* 1. Complaint rule */}
      <section className={panel}>
        <SectionHead
          icon={UserX}
          title={t(
            "settings.feedback.autoComplaint",
            "Automatic complaint creation on Not Satisfied",
          )}
          desc={t(
            "settings.feedback.autoComplaintDesc",
            "When enabled, a Not Satisfied feedback automatically creates a complaint linked to the incident. When disabled, feedback is recorded but no complaint is created. Applies to the whole project.",
          )}
        >
          <Toggle
            checked={draft.auto_complaint_on_not_satisfied}
            disabled={locked}
            onChange={(v) => set({ auto_complaint_on_not_satisfied: v })}
          />
        </SectionHead>
      </section>

      {/* 2. Channels */}
      <section className={panel}>
        <SectionHead
          icon={MessageCircle}
          title={t(
            "settings.feedback.deliveryTitle",
            "How citizens are asked for feedback",
          )}
          desc={t(
            "settings.feedback.deliveryDesc",
            "Turn feedback requests on, choose the channels and set each one up. Use the fallback to try other channels if there is no reply.",
          )}
        >
          <Toggle
            checked={draft.requests_enabled}
            disabled={locked}
            onChange={(v) => set({ requests_enabled: v })}
          />
        </SectionHead>

        {draft.requests_enabled && main.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-[hsl(var(--muted))]/50 px-4 py-3 text-sm">
            <span className="text-xs font-semibold uppercase tracking-wide text-[hsl(var(--muted-foreground))]">
              {t("settings.feedback.flow", "Flow")}
            </span>
            {main.map((a) => (
              <span
                key={a.channel}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[a.channel]}`}
              >
                {CHANNELS.find((c) => c.id === a.channel)!.label}
              </span>
            ))}
            {fallbackOn && fallback.length > 0 && (
              <>
                <ArrowRight className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
                <span className="text-xs text-[hsl(var(--muted-foreground))]">
                  {wait} {t("settings.feedback.min", "min no reply")}
                </span>
                <ArrowRight className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
                {fallback.map((a) => (
                  <span
                    key={a.channel}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[a.channel]}`}
                  >
                    {CHANNELS.find((c) => c.id === a.channel)!.label}
                  </span>
                ))}
              </>
            )}
            {draft.max_triggers > 0 && (
              <span className="ml-auto text-xs text-[hsl(var(--muted-foreground))]">
                {t("settings.feedback.maxShort", "max {{n}} attempts", {
                  n: draft.max_triggers,
                })}
              </span>
            )}
          </div>
        )}

        {draft.requests_enabled && (
          <div className="mt-6 space-y-6">
            <div className="space-y-3">
              <ChannelChecks
                selected={mainChannels}
                disabled={locked}
                onToggle={(c) =>
                  setActions(
                    toggleIn(main, c, false),
                    fallback.filter((a) => a.channel !== c),
                  )
                }
                onAll={() => setActions(allIn(main, false, []), [])}
              />
              {main.length === 0 ? (
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t(
                    "settings.feedback.noSteps",
                    "Select at least one channel.",
                  )}
                </p>
              ) : (
                renderPanels(main, false)
              )}
            </div>

            {/* Fallback */}
            <div className="rounded-xl border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50/40 p-5 dark:border-amber-900/50 dark:bg-amber-900/10">
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-60 flex-1">
                  <h3 className="text-sm font-semibold">
                    {t("settings.feedback.fallbackTitle", "Fallback")}
                  </h3>
                  <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                    {t(
                      "settings.feedback.fallbackDesc",
                      "If the citizen does not reply within the wait time, the feedback request is sent through these channels instead.",
                    )}
                  </p>
                </div>
                <Toggle
                  checked={fallbackOn}
                  disabled={locked}
                  onChange={(v) => {
                    setFallbackOn(v);
                    if (!v) setActions(main, []);
                  }}
                />
              </div>

              {fallbackOn && (
                <div className="mt-5 space-y-4">
                  <label className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                    <Clock className="h-4 w-4" />
                    {t("settings.feedback.ifNoReply", "If no reply after")}
                    <input
                      type="number"
                      min={1}
                      className={`${input} h-9 w-24`}
                      disabled={locked}
                      value={wait}
                      onChange={(e) => {
                        const m = Math.max(1, Number(e.target.value) || 1);
                        setActions(
                          main,
                          fallback.map((a) => ({ ...a, delay_minutes: m })),
                        );
                      }}
                    />
                    {t("settings.feedback.minutes", "minutes")}
                  </label>
                  <ChannelChecks
                    selected={fbChannels}
                    blocked={mainChannels}
                    disabled={locked}
                    onToggle={(c) =>
                      setActions(main, toggleIn(fallback, c, true))
                    }
                    onAll={() =>
                      setActions(main, allIn(fallback, true, mainChannels))
                    }
                  />
                  {fallback.length === 0 ? (
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t(
                        "settings.feedback.noFallbackChannels",
                        "Select the fallback channels.",
                      )}
                    </p>
                  ) : (
                    renderPanels(fallback, true)
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3. Attempts */}
      <section className={panel}>
        <SectionHead
          icon={Repeat}
          title={t("settings.feedback.maxTriggers", "Limit attempts")}
          desc={t(
            "settings.feedback.maxTriggersDesc",
            "Off: no limit. On: the most sends for one feedback request.",
          )}
        >
          {draft.max_triggers > 0 && (
            <input
              type="number"
              min={1}
              max={10}
              className={`${input} w-24 text-center`}
              disabled={locked}
              value={draft.max_triggers}
              onChange={(e) =>
                set({
                  max_triggers: Math.min(
                    10,
                    Math.max(1, Number(e.target.value) || 1),
                  ),
                })
              }
            />
          )}
          <Toggle
            checked={draft.max_triggers > 0}
            disabled={locked}
            onChange={(v) => set({ max_triggers: v ? 3 : 0 })}
          />
        </SectionHead>
      </section>

      {dirty && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[hsl(var(--border))] bg-[hsl(var(--card))]/95 px-6 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <span className="text-sm text-[hsl(var(--muted-foreground))]">
              {t("settings.feedback.unsaved", "You have unsaved changes")}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  if (!query.data) return;
                  setDraft(query.data);
                  setFallbackOn(
                    query.data.automation_actions.some((a) => a.is_fallback),
                  );
                }}
                className="rounded-lg border border-[hsl(var(--border))] px-4 py-2 text-sm disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => save.mutate(draft)}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("common.save", "Save changes")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
