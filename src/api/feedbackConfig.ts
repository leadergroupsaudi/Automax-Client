import client from "./client";
import type { ApiResponse } from "../types";

export type FeedbackChannel = "sms" | "email" | "whatsapp";

/** One automated feedback send. Index 0 is the primary action (sent immediately). */
export interface FeedbackAction {
  channel: FeedbackChannel;
  /** Required for sms/email; empty for whatsapp (the chatbot trigger opens). */
  template_code: string;
  /** Fallback actions only: minutes to wait for a reply before sending; null = no interval. */
  delay_minutes: number | null;
  /** false = sent first (all together); true = sent only if there is no reply. */
  is_fallback: boolean;
  /** WhatsApp only: integration trigger, same model as a workflow transition trigger. */
  integration_script_id?: string;
  field_mappings?: string;
  /** Classification filter; empty = all classifications. */
  classification_ids?: string[];
  is_async?: boolean;
  is_active?: boolean;
}

/** Admin > Feedback settings, stored in the configs API (module "feedback"). */
export interface FeedbackSettings {
  requests_enabled: boolean;
  auto_complaint_on_not_satisfied: boolean;
  automation_actions: FeedbackAction[];
  max_triggers: number;
}

/** Row identity of a config in the generic configs API (needed for PUT /admin/configs/:id). */
interface ConfigRow {
  id: string;
  version: number;
  value: unknown;
}

// Every setting is one config: GET /admin/configs/feedback/:name, PUT /admin/configs/:id.
const KEYS = [
  "requests_enabled",
  "auto_complaint_on_not_satisfied",
  "automation_actions",
  "max_triggers",
] as const;
const cfgGet = async (name: string) =>
  (await client.get<ApiResponse<ConfigRow>>(`/admin/configs/feedback/${name}`))
    .data.data as ConfigRow;
const cfgPut = (row: ConfigRow, value: unknown) =>
  client.put(`/admin/configs/${row.id}`, { value, version: row.version });

export const FEEDBACK_SETTINGS_QUERY_KEY = ["admin", "feedback-settings"];

export const feedbackConfigApi = {
  get: async (): Promise<FeedbackSettings> => {
    const rows = await Promise.all(KEYS.map(cfgGet));
    const v = Object.fromEntries(KEYS.map((k, i) => [k, rows[i].value]));
    return {
      requests_enabled: v.requests_enabled !== false,
      auto_complaint_on_not_satisfied:
        v.auto_complaint_on_not_satisfied !== false,
      automation_actions: Array.isArray(v.automation_actions)
        ? (v.automation_actions as FeedbackAction[])
        : [],
      max_triggers: typeof v.max_triggers === "number" ? v.max_triggers : 3,
    };
  },
  /** Writes only the settings that changed. */
  save: async (settings: FeedbackSettings): Promise<FeedbackSettings> => {
    const current = await feedbackConfigApi.get();
    const rows = await Promise.all(KEYS.map(cfgGet));
    // Main channels are always stored before fallbacks.
    const actions = [...settings.automation_actions].sort(
      (a, b) => Number(a.is_fallback) - Number(b.is_fallback),
    );
    const next = { ...settings, automation_actions: actions };
    for (const [i, k] of KEYS.entries()) {
      if (JSON.stringify(next[k]) !== JSON.stringify(current[k]))
        await cfgPut(rows[i], next[k]);
    }
    return feedbackConfigApi.get();
  },
  /** Active notification templates of one channel, for the action template picker. */
  templates: async (
    channel: FeedbackChannel,
  ): Promise<
    { id: string; code: string; name: string; action_type?: string }[]
  > => {
    const response = await client.get<any>("/admin/notification-templates", {
      params: { channel, is_active: true, limit: 200 },
    });
    return (response.data?.data ?? []) as {
      id: string;
      code: string;
      name: string;
      action_type?: string;
    }[];
  },
};
