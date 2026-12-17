import {
  incidentDraftApi,
  type IncidentDraftAttachment,
  type IncidentDraftCompletion,
} from "@/api/incidentDrafts";

/** One required-field rule the Create form checked, and whether it is met. */
export interface RequiredCheck {
  key: string;
  label: string;
  filled: boolean;
  /** false: blocks publishing but isn't counted in "x of y" (e.g. the generated title). */
  counted?: boolean;
}

/** Splits validation for a draft: required rules give "x of y"; other errors block saving. */
export function draftValidation(
  errors: Record<string, string>,
  checks: RequiredCheck[],
): {
  completion: IncidentDraftCompletion;
  formatErrors: Record<string, string>;
} {
  // A field can be checked by several rules; count it once, missing if any rule fails.
  const byKey = new Map<string, RequiredCheck>();
  for (const check of checks) {
    const seen = byKey.get(check.key);
    byKey.set(
      check.key,
      seen ? { ...seen, filled: seen.filled && check.filled } : check,
    );
  }
  const all = [...byKey.values()];
  const missingKeys = new Set(all.filter((c) => !c.filled).map((c) => c.key));
  const unique = all.filter((c) => c.counted !== false);
  const missing = unique.filter((c) => !c.filled);
  const formatErrors: Record<string, string> = {};
  for (const [key, message] of Object.entries(errors)) {
    if (message && !missingKeys.has(key) && key !== "submit")
      formatErrors[key] = message;
  }
  return {
    completion: {
      filled: unique.length - missing.length,
      required: unique.length,
      missing: missing.map((c) => c.label),
    },
    formatErrors,
  };
}

/** "Please complete N required fields: …" message. */
export function missingFieldsMessage(
  t: (_key: string, _options?: Record<string, unknown>) => string,
  missing: string[],
): string {
  return t("drafts.completeRequired", {
    count: missing.length,
    fields: missing.join(", "),
    defaultValue: "Please complete {{count}} required fields: {{fields}}",
  });
}

/** An ISO date as the value of a datetime-local input. */
export function draftDueDateToInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Maps a draft's lookup_value_ids / custom_lookup_fields back to { categoryId: value }. */
export function lookupValuesFromDraft(
  categories: {
    id: string;
    code: string;
    field_type?: string;
    values?: { id: string }[];
  }[],
  valueIds: string[] | undefined,
  customFields: Record<string, any> | undefined,
): Record<string, any> {
  const values: Record<string, any> = {};
  for (const id of valueIds || []) {
    const category = categories.find((c) => c.values?.some((v) => v.id === id));
    if (!category) continue;
    if (category.field_type === "multiselect") {
      values[category.id] = [...(values[category.id] || []), id];
    } else {
      values[category.id] = id;
    }
  }
  for (const [key, entry] of Object.entries(customFields || {})) {
    const code = key.replace(/^lookup:/, "");
    const category = categories.find(
      (c) => c.id === entry?.category_id || c.code === code,
    );
    if (category) values[category.id] = entry?.value ?? entry;
  }
  return values;
}

/** Opens a draft attachment in a new tab (the download needs the auth header). */
export async function openDraftAttachment(att: IncidentDraftAttachment) {
  const blob = await incidentDraftApi.downloadAttachment(att);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
