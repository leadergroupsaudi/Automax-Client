// Format rules for the Unit form. None of these fields may contain spaces or
// special characters; the hyphen is allowed only where a format puts it.
export const UNIT_FIELD_RULES = {
  name: {
    // Letters of any language (including Arabic) and digits
    pattern: /^[\p{L}\p{M}\p{N}]+$/u,
    key: "unitManagement.nameFormat",
    message: "Spaces and special characters are not allowed",
  },
  unique_id: {
    pattern: /^\d{5}$/,
    key: "unitManagement.uniqueIdFormat",
    message: "Unique ID must be exactly 5 digits",
  },
  chassis_number: {
    pattern: /^[A-Z]{3}-\d{3}$/,
    key: "unitManagement.chassisFormat",
    message: "Use 3 letters, a hyphen and 3 digits (e.g. CHA-123)",
  },
  plate_number: {
    pattern: /^[A-Z]{3}-\d{4}$/,
    key: "unitManagement.plateFormat",
    message: "Use 3 letters, a hyphen and 4 digits (e.g. ABC-1234)",
  },
} as const;

export type UnitRuleField = keyof typeof UNIT_FIELD_RULES;

// Empty is left to the "Required" check. A value already saved on the unit is
// accepted unchanged, so older records can still be edited.
export const breaksUnitRule = (
  field: UnitRuleField,
  value: string,
  savedValue?: string | null,
): boolean =>
  value !== "" &&
  value !== savedValue &&
  !UNIT_FIELD_RULES[field].pattern.test(value);
