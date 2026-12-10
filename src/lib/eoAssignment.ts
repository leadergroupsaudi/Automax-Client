import type { EoValues } from "../types/eoRecord";

const EO_ASSIGNMENT_KEY = "eo_assignment";
const OWNING_BODY_KEY = "owning_body_id";

const asId = (v: unknown): string | null =>
  typeof v === "string" && v ? v : null;

export const eoUserBodyKeys = (
  typeKey: string | undefined,
  fieldKeys: Iterable<string>,
): Record<string, string> => {
  if (typeKey === EO_ASSIGNMENT_KEY) {
    return {
      supporting_user: "assigned_body",
      assignment_owner: "assigned_body",
    };
  }
  const keys = new Set(fieldKeys);
  return keys.has(OWNING_BODY_KEY) ? { assigned_user_id: OWNING_BODY_KEY } : {};
};

export const eoAssignmentPeople = (
  typeKey: string | undefined,
  values: Record<string, unknown>,
): {
  usersOfBody?: Record<string, string | null>;
  defaults?: EoValues;
} => {
  if (typeKey !== EO_ASSIGNMENT_KEY) {
    const body = asId(values[OWNING_BODY_KEY]);
    return body ? { usersOfBody: { assigned_user_id: body } } : {};
  }
  const body = asId(values.assigned_body);
  return {
    usersOfBody: { assignment_owner: body, supporting_user: body },
    defaults: {
      assignment_owner:
        asId(values.assignment_owner) ?? asId(values.supporting_user) ?? "",
    },
  };
};

const EO_PLAN_KEY = "eo_execution_plan";
const PLAN_OPEN_PARENT_STATES = new Set([
  "send_to_plan_adding",
  "plan_rejected",
]);

export const eoChildCreateOpen = (
  childTypeKey: string,
  parentStateCode: string | undefined,
): boolean =>
  childTypeKey !== EO_PLAN_KEY ||
  (!!parentStateCode && PLAN_OPEN_PARENT_STATES.has(parentStateCode));

export const eoMilestoneNames = (value: unknown): string[] =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.split("|")[0].trim())
        .filter((name) => name !== "")
    : [];
