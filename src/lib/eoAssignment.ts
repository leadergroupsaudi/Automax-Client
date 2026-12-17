import type { EoValues } from "../types/eoRecord";

const EO_ASSIGNMENT_KEY = "eo_assignment";
const OWNING_BODY_KEY = "owning_body_id";
const ORG_UNIT_MANAGER_KEY = "org_unit_manager";
const POINT_OF_CONTACT_KEY = "point_of_contact";

export const EO_DIRECTIVE_PEOPLE_KEYS = [
  ORG_UNIT_MANAGER_KEY,
  "assigned_user_id",
  POINT_OF_CONTACT_KEY,
];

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
  if (!keys.has(OWNING_BODY_KEY)) return {};
  return keys.has(ORG_UNIT_MANAGER_KEY)
    ? {
        assigned_user_id: OWNING_BODY_KEY,
        [ORG_UNIT_MANAGER_KEY]: OWNING_BODY_KEY,
        [POINT_OF_CONTACT_KEY]: OWNING_BODY_KEY,
      }
    : { assigned_user_id: OWNING_BODY_KEY };
};

export const eoBodyHeadKeys = (
  typeKey: string | undefined,
): Record<string, string> =>
  typeKey === EO_ASSIGNMENT_KEY
    ? { assigned_body: "supporting_user" }
    : typeKey === "eo_directive"
      ? { [OWNING_BODY_KEY]: ORG_UNIT_MANAGER_KEY }
      : {};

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
const PLAN_OPEN_PARENT_STATES = new Set(["send_to_plan_adding"]);

export type EoPlanCreateBlock =
  | "directive"
  | "noPlan"
  | "draft"
  | "rejected"
  | "state";

export const eoPlanCreateBlock = (
  childTypeKey: string,
  parentStateCode: string | undefined,
  parentValues: Record<string, unknown>,
): EoPlanCreateBlock | null => {
  if (childTypeKey !== EO_PLAN_KEY) return null;
  if (parentValues.record_kind === "directive") return "directive";
  if (parentValues.plan_required === "no_need") return "noPlan";
  if (parentStateCode && PLAN_OPEN_PARENT_STATES.has(parentStateCode))
    return null;
  if (parentStateCode === "plan_rejected") return "rejected";
  return parentStateCode === "draft" ? "draft" : "state";
};

export const eoMilestoneNames = (value: unknown): string[] =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.split("|")[0].trim())
        .filter((name) => name !== "")
    : [];

export const eoCreateBlocked = (
  record: { create_blocked?: string[] } | undefined | null,
  childTypeKey: string | undefined,
): boolean =>
  !!childTypeKey && !!record?.create_blocked?.includes(childTypeKey);
