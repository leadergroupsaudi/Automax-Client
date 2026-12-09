import type { EoValues } from "../types/eoRecord";

const EO_ASSIGNMENT_KEY = "eo_assignment";

const asId = (v: unknown): string | null =>
  typeof v === "string" && v ? v : null;

export const eoAssignmentPeople = (
  typeKey: string | undefined,
  values: Record<string, unknown>,
): {
  usersOfBody?: Record<string, string | null>;
  defaults?: EoValues;
} => {
  if (typeKey !== EO_ASSIGNMENT_KEY) return {};
  const body = asId(values.assigned_body);
  return {
    usersOfBody: { assignment_owner: body, assigned_user_id: body },
    defaults: {
      assignment_owner:
        asId(values.assignment_owner) ??
        asId(values.assigned_user_id) ??
        asId(values.supporting_user) ??
        "",
    },
  };
};
