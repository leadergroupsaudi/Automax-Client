import i18n from "i18next";

const tr = (key: string, fallback: string, opts?: Record<string, unknown>) => {
  const value = i18n.t?.(key, { defaultValue: fallback, ...(opts ?? {}) });
  return typeof value === "string" && value && value !== key ? value : fallback;
};

const TECHNICAL = [
  /[A-Za-z]+_[A-Za-z0-9_]+/,
  /\b(uuid|documenta|capabilit\w*|config\w*|engine|partition|jsonb|sql|gorm|payload|enum|nil|null)\b/i,
  /\beo:[a-z_:]+/i,
  /\brecord type\b/i,
  /\bfield change\b/i,
  /\btransition "/i,
  /%[a-z]/,
  /\blink type\b/i,
  /\bwas given\b/i,
  /[0-9a-f]{8}-[0-9a-f]{4}-/i,
];

export function isTechnicalMessage(raw: string): boolean {
  const text = raw.trim();
  if (!text) return true;
  if (text.length > 220) return true;
  if (/^[a-z]/.test(text)) return true;
  return TECHNICAL.some((re) => re.test(text));
}

type Rule = { test: RegExp; key: string; fallback: string };

const FIELD_RULES: Rule[] = [
  {
    test: /already (used by another record|exists)/i,
    key: "eo.errors.duplicate",
    fallback:
      "This value is already used by another record. Please enter a different value.",
  },
  {
    test: /is required|must be (filled|set|provided)|cannot be empty/i,
    key: "eo.errors.required",
    fallback: "Please fill in this field.",
  },
  {
    test: /set by the system|cannot be written|filled (in )?automatically/i,
    key: "eo.errors.automatic",
    fallback: "This field is filled in automatically.",
  },
  {
    test: /can no longer be changed|is locked/i,
    key: "eo.errors.locked",
    fallback: "This field can't be changed at this stage.",
  },
  {
    test: /cannot be in the future|can't be in the future/i,
    key: "eo.errors.noFuture",
    fallback: "This date can't be in the future.",
  },
  {
    test: /cannot be in the past|can't be in the past/i,
    key: "eo.errors.noPast",
    fallback: "This date can't be in the past.",
  },
  {
    test: /must be a date|not a valid date|invalid date/i,
    key: "eo.errors.date",
    fallback: "Please choose a valid date.",
  },
  {
    test: /must be a (whole )?number|not a number|must be numeric/i,
    key: "eo.errors.number",
    fallback: "Please enter a number.",
  },
  {
    test: /must be (one of|a valid option)|not (one of|an allowed)/i,
    key: "eo.errors.option",
    fallback: "Please choose one of the options in the list.",
  },
  {
    test: /plan .*not approved|not approved yet/i,
    key: "eo.errors.planNotApproved",
    fallback: "The decision plan must be approved first.",
  },
  {
    test: /has no (execution|decision) plan|prepare it and/i,
    key: "eo.errors.planMissing",
    fallback: "Prepare the decision plan and have it approved first.",
  },
  {
    test: /requires an? (execution|decision) plan|cannot be assigned directly/i,
    key: "eo.errors.planNeeded",
    fallback: "This needs an approved decision plan before it can be assigned.",
  },
  {
    test: /does not require an? (execution|decision) plan|assign it directly/i,
    key: "eo.errors.planNotNeeded",
    fallback:
      "This doesn't need a decision plan. Use “Assign directly” instead.",
  },
  {
    test: /comment/i,
    key: "eo.errors.comment",
    fallback: "Please add a comment.",
  },
  {
    test: /attachment|file id|document/i,
    key: "eo.errors.file",
    fallback: "Please attach the required file.",
  },
  {
    test: /not a field|unknown field|may change/i,
    key: "eo.errors.notAllowed",
    fallback: "This value can't be changed here.",
  },
];

export function friendlyFieldMessage(raw: string): string {
  const text = (raw ?? "").trim();
  for (const rule of FIELD_RULES) {
    if (rule.test.test(text)) {
      if (rule.key === "eo.errors.duplicate" && !isTechnicalMessage(text))
        return text;
      if (
        /^(The (due|start) date|The date must)/.test(text) &&
        !isTechnicalMessage(text)
      )
        return text;
      return tr(rule.key, rule.fallback);
    }
  }
  if (!isTechnicalMessage(text)) return text;
  return tr("eo.errors.checkValue", "Please check this value.");
}

export function friendlyStatusMessage(
  status: number,
  fallback?: string,
): string {
  switch (true) {
    case status === 400 || status === 422:
      return tr(
        "eo.errors.checkFields",
        "Some details need your attention. Please check the highlighted fields.",
      );
    case status === 401:
      return tr(
        "eo.errors.session",
        "Your session has ended. Please sign in again.",
      );
    case status === 403:
      return tr(
        "eo.errors.permission",
        "You don't have permission to do this.",
      );
    case status === 404:
      return tr(
        "eo.errors.notFound",
        "This record could not be found. It may have been removed.",
      );
    case status === 409:
      return tr(
        "eo.errors.conflict",
        "This can't be done right now. Please refresh the page and try again.",
      );
    case status === 413:
      return tr("eo.errors.tooLarge", "The file is too large.");
    case status === 503:
      return tr(
        "eo.errors.unavailable",
        "This service is not available right now. Please try again later.",
      );
    case status === 0:
      return tr(
        "eo.errors.network",
        "We couldn't reach the server. Check your connection and try again.",
      );
    default:
      return (
        fallback ||
        tr("eo.errors.generic", "Something went wrong. Please try again.")
      );
  }
}

export function friendlyHeadline(
  serverMessage: string,
  status: number,
  fieldMessages: string[],
  fallback?: string,
): string {
  const text = (serverMessage ?? "").trim();
  if (fieldMessages.length > 0) {
    if (text && /already exists\.?$/i.test(text) && !isTechnicalMessage(text))
      return text;
    return friendlyStatusMessage(400);
  }
  if (status >= 500) return friendlyStatusMessage(status, fallback);
  if (text && !isTechnicalMessage(text)) return text;
  if (!status && fallback) return fallback;
  return friendlyStatusMessage(status, fallback);
}
