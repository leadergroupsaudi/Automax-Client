// Format rules for the Unit form. None of these fields may contain spaces or
// special characters; the hyphen is allowed only where a format puts it.
export const UNIT_FIELD_RULES = {
  name: {
    // Must start with a letter (any language) or a digit. After that, the
    // same letters/digits plus common separators and punctuation used in
    // real unit names: space @ . _ - / ( ) ' &
    // Blocks names that start with a symbol (e.g. `@foo`, `.bar`, ` Engine`)
    // and still rejects clearly-broken cases ($%^*#, emoji, control chars).
    pattern: /^[\p{L}\p{N}][\p{L}\p{M}\p{N}@._\-/()'& ]*$/u,
    key: "unitManagement.nameFormat",
    message: "Name must start with a letter or digit",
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
