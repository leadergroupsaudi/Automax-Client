// Feature flags for optional form fields. Each reads the runtime config
// (window.APP_CONFIG, set by docker-entrypoint.sh) first, then the build-time
// env. When a flag is unset it falls back to the old client-based behaviour
// (EPM940 hides the code field and requires the user phone).
const isEPM940 =
  window.APP_CONFIG?.CLIENT === "EPM940" ||
  import.meta.env.VITE_CLIENT === "EPM940";

function flag(value: string | undefined, fallback: boolean): boolean {
  const v = String(value ?? "")
    .trim()
    .toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return fallback;
}

/** Roles, Departments and Locations: show the Code field and require it. */
export const CODE_FIELD_ENABLED = flag(
  window.APP_CONFIG?.ENABLE_CODE_FIELD ??
    import.meta.env.VITE_ENABLE_CODE_FIELD,
  !isEPM940,
);

/** Users: the phone number is mandatory (create, edit and import). */
export const USER_PHONE_REQUIRED = flag(
  window.APP_CONFIG?.USER_PHONE_REQUIRED ??
    import.meta.env.VITE_USER_PHONE_REQUIRED,
  isEPM940,
);
