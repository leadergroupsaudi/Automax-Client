export const PERMISSIONS = {
  // Dashboard permissions
  DASHBOARD_ADMIN: "dashboard:admin",
  DASHBOARD_INCIDENTS: "dashboard:incidents",
  DASHBOARD_REQUESTS: "dashboard:requests",
  DASHBOARD_COMPLAINTS: "dashboard:complaints",
  DASHBOARD_QUERIES: "dashboard:queries",
  DASHBOARD_WORKFLOWS: "dashboard:workflows",
  DASHBOARD_CALL_CENTRE: "dashboard:ccm",

  // User permissions
  USERS_VIEW: "users:view",
  USERS_CREATE: "users:create",
  USERS_UPDATE: "users:update",
  USERS_DELETE: "users:delete",
  USER_RESET_PASSWORD: "users:reset_password",

  // Role permissions
  ROLES_VIEW: "roles:view",
  ROLES_CREATE: "roles:create",
  ROLES_UPDATE: "roles:update",
  ROLES_DELETE: "roles:delete",

  // Permission permissions
  PERMISSIONS_VIEW: "permissions:view",
  PERMISSIONS_CREATE: "permissions:create",
  PERMISSIONS_UPDATE: "permissions:update",
  PERMISSIONS_DELETE: "permissions:delete",

  // Department permissions
  DEPARTMENTS_VIEW: "departments:view",
  DEPARTMENTS_CREATE: "departments:create",
  DEPARTMENTS_UPDATE: "departments:update",
  DEPARTMENTS_DELETE: "departments:delete",

  // Location permissions
  LOCATIONS_VIEW: "locations:view",
  LOCATIONS_CREATE: "locations:create",
  LOCATIONS_UPDATE: "locations:update",
  LOCATIONS_DELETE: "locations:delete",

  // Classification permissions
  CLASSIFICATIONS_VIEW: "classifications:view",
  CLASSIFICATIONS_CREATE: "classifications:create",
  CLASSIFICATIONS_UPDATE: "classifications:update",
  CLASSIFICATIONS_DELETE: "classifications:delete",

  // Category permissions (goal category hierarchy)
  CATEGORIES_VIEW: "categories:view",
  CATEGORIES_CREATE: "categories:create",
  CATEGORIES_UPDATE: "categories:update",
  CATEGORIES_DELETE: "categories:delete",

  // Workflow permissions
  WORKFLOWS_VIEW: "workflows:view",
  WORKFLOWS_CREATE: "workflows:create",
  WORKFLOWS_UPDATE: "workflows:update",
  WORKFLOWS_DELETE: "workflows:delete",

  // Incident permissions
  INCIDENTS_VIEW: "incidents:view",
  INCIDENTS_VIEW_ALL: "incidents:view_all",
  INCIDENTS_VIEW_DEPARTMENT_ONLY: "incidents:view_department_only",
  INCIDENTS_CREATE: "incidents:create",
  INCIDENTS_UPDATE: "incidents:update",
  INCIDENTS_DELETE: "incidents:delete",
  INCIDENTS_TRANSITION: "incidents:transition",
  INCIDENTS_ASSIGN: "incidents:assign",
  INCIDENTS_COMMENT: "incidents:comment",
  INCIDENTS_MANAGE_SLA: "incidents:manage_sla",
  INCIDENTS_MERGE: "incidents:merge",
  INCIDENTS_EDIT_CLOSED: "incidents:edit-closed",
  INCIDENTS_REQUEST_INFO: "incidents:request-info",
  INCIDENTS_VERIFY_NASAQ: "incidents:verify-nasaq",
  INCIDENTS_FILTER_REPORTER_PHONE: "incidents:filter_reporter_phone",
  INCIDENTS_REVEAL_REPORTER: "incidents:reveal-reporter",

  // Notification permissions
  NOTIFICATIONS_READ: "notifications:read",

  // Request permissions
  REQUESTS_VIEW: "requests:view",
  REQUESTS_VIEW_ALL: "requests:view_all",
  REQUESTS_CREATE: "requests:create",
  REQUESTS_UPDATE: "requests:update",
  REQUESTS_DELETE: "requests:delete",
  REQUESTS_TRANSITION: "requests:transition",
  REQUESTS_ASSIGN: "requests:assign",
  REQUESTS_COMMENT: "requests:comment",

  // Complaint permissions
  COMPLAINTS_VIEW: "complaints:view",
  COMPLAINTS_VIEW_ALL: "complaints:view_all",
  COMPLAINTS_CREATE: "complaints:create",
  COMPLAINTS_UPDATE: "complaints:update",
  COMPLAINTS_DELETE: "complaints:delete",
  COMPLAINTS_TRANSITION: "complaints:transition",
  COMPLAINTS_ASSIGN: "complaints:assign",
  COMPLAINTS_COMMENT: "complaints:comment",

  // Query permissions
  QUERIES_VIEW: "queries:view",
  QUERIES_VIEW_ALL: "queries:view_all",
  QUERIES_CREATE: "queries:create",
  QUERIES_UPDATE: "queries:update",
  QUERIES_DELETE: "queries:delete",
  QUERIES_TRANSITION: "queries:transition",
  QUERIES_ASSIGN: "queries:assign",
  QUERIES_COMMENT: "queries:comment",

  // Report permissions
  REPORTS_VIEW: "reports:view",
  REPORTS_CREATE: "reports:create",
  REPORTS_UPDATE: "reports:update",
  REPORTS_DELETE: "reports:delete",

  // Action log permissions
  ACTION_LOGS_VIEW: "action-logs:view",
  ACTION_LOGS_EXPORT: "action-logs:export",
  ACTION_LOGS_DELETE: "action-logs:delete",

  // Lookup permissions
  LOOKUPS_VIEW: "lookups:view",
  LOOKUPS_CREATE: "lookups:create",
  LOOKUPS_UPDATE: "lookups:update",
  LOOKUPS_DELETE: "lookups:delete",

  // Application Links permissions
  APPLICATION_LINKS_VIEW: "application-links:view",
  APPLICATION_LINKS_CREATE: "application-links:create",
  APPLICATION_LINKS_UPDATE: "application-links:update",
  APPLICATION_LINKS_DELETE: "application-links:delete",
  APPLICATION_LINKS_DASHBOARD: "application-links:dashboard",

  // Settings permissions
  SETTINGS_VIEW: "settings:view",
  SETTINGS_UPDATE: "settings:update",

  // Escalation Group permissions
  ERROR_LOGS_VIEW: "error-logs:view",
  ERROR_LOGS_UPDATE: "error-logs:update",
  ERROR_LOGS_EXPORT: "error-logs:export",
  ERROR_LOGS_VIEW_TECHNICAL: "error-logs:view_technical",
  ESCALATION_GROUPS_VIEW: "escalation-groups:view",
  ESCALATION_GROUPS_CREATE: "escalation-groups:create",
  ESCALATION_GROUPS_UPDATE: "escalation-groups:update",
  ESCALATION_GROUPS_DELETE: "escalation-groups:delete",
  ESCALATION_GROUPS_ASSIGN_USERS: "escalation-groups:assign_users",
  ESCALATION_GROUPS_MANAGE_RULES: "escalation-groups:manage_rules",
  ESCALATION_POLICY_CREATE: "escalation-policies:create",
  ESCALATION_LOGS_VIEW: "escalation-logs:view",
  ESCALATION_LOGS_EXPORT: "escalation-logs:export",

  // Goal permissions
  GOALS_VIEW: "goals:view",
  GOALS_CREATE: "goals:create",
  GOALS_UPDATE: "goals:update",
  GOALS_DELETE: "goals:delete",
  GOALS_ASSIGN: "goals:assign",
  GOALS_APPROVE: "goals:approve",
  GOALS_MANAGE: "goals:manage",
  DASHBOARD_GOALS: "dashboard:goals",

  // Dispatcher permissions
  DISPATCHER_VIEW: "dispatcher:view",
  DASHBOARD_DISPATCHER: "dashboard:dispatcher",

  // Unit management
  UNITS_VIEW: "units:view",
  UNITS_CREATE: "units:create",
  UNITS_UPDATE: "units:update",
  UNITS_DELETE: "units:delete",
  UNIT_TYPES_VIEW: "unit-types:view",
  UNIT_TYPES_CREATE: "unit-types:create",
  UNIT_TYPES_UPDATE: "unit-types:update",
  UNIT_TYPES_DELETE: "unit-types:delete",
  FIRE_STATIONS_VIEW: "fire-stations:view",
  FIRE_STATIONS_CREATE: "fire-stations:create",
  FIRE_STATIONS_UPDATE: "fire-stations:update",
  FIRE_STATIONS_DELETE: "fire-stations:delete",

  // KPI permissions
  KPI_VIEW: "kpi:view",
  KPI_CREATE: "kpi:create",
  KPI_UPDATE: "kpi:update",
  KPI_DELETE: "kpi:delete",
  KPI_APPROVE: "kpi:approve",
  KPI_ASSIGN: "kpi:assign",

  // KPI performance / targets / benchmark / segmentation permissions
  PERF_VIEW: "perf:view",
  PERF_SUBMIT: "perf:submit",
  PERF_REVIEW: "perf:review",
  PERF_APPROVE: "perf:approve",
  PERF_REJECT: "perf:reject",
  PERF_PUBLISH: "perf:publish",
  PERF_REQUEST_CHANGES: "perf:request_changes",
  PERF_OVERRIDE_LOCK: "perf:override_lock",
  TARGETS_VIEW: "targets:view",
  TARGETS_SET: "targets:set",
  TARGETS_DELETE: "targets:delete",
  TARGETS_APPROVE: "targets:approve",
  TARGETS_REJECT: "targets:reject",
  BENCHMARK_MANAGE: "benchmark:manage",
  SEGMENT_MANAGE: "segment:manage",
  CORRECTIVE_ACTION_MANAGE: "corrective_action:manage",

  CALLER_SENTIMENT_CREATE: "caller-sentiment:create",
  CALLER_SENTIMENT_VIEW: "caller-sentiment:view",

  // Quality Audit
  QUALITY_AUDIT_VIEW: "incidents:view",

  // License permissions
  LICENSE_VIEW: "license:view",
  LICENSE_MANAGE: "license:manage",

  // Extension permissions
  EXTENSIONS_ASSIGN: "extensions:assign",

  // Communication Tracking - CCM
  COMMUNICATION_TRACK_VIEW: "communication-tracking:view",
  COMMUNICATION_TRACK_UPDATE: "communication-tracking:update",

  CALL_LOGS_VIEW: "call-logs:view",
  VIEW_ALL_CALL_LOGS: "call-logs:view_all",
  CALL_RECORDING_HISTORY: "call-recordings:history",

  // Executive Office (EO) record platform.
  //
  // Per-type codes ("eo:eo_directive:create") are issued dynamically by the
  // backend and are NOT enumerated here. DO NOT rebuild them at a call site:
  // use usePermissions().canEoRecordType(typeKey, action) — the one place the
  // algebra lives, and the one place to correct if the server's changes.
  //
  // THE ALGEBRA IS AND, NOT OR. The server narrows the module grant with the
  // per-type one: every id-carrying EO route carries the module middleware
  // AND the per-type middleware (backend eo_record_handler.go RegisterRoutes),
  // and the register's LIST is filtered to the types whose view code the
  // caller holds (repository.applyEORecordTypePermissions), so a caller
  // holding no per-type code sees an EMPTY register rather than a refusal.
  //
  // An earlier revision of this comment prescribed
  //   hasPermission(`eo:${type.key}:create`) || hasPermission(EO_CREATE)
  // which inverted it. Every user who reaches /eo already holds eo:view
  // (the route's PermissionRoute), so under OR the per-type disjunct could
  // never change the answer: three guards written that way were dead.
  //
  // THERE IS NO eo:<type_key>:transition. §7.11 names three per-type actions —
  // view, create, update — and the seed writes exactly those three. A
  // transition is a WRITE to the record, so the server asks the module's
  // eo:transition AND the type's UPDATE code for it.
  EO_VIEW: "eo:view",
  EO_CREATE: "eo:create",
  EO_UPDATE: "eo:update",
  EO_TRANSITION: "eo:transition",
  EO_TYPES_MANAGE: "eo:types:manage",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** The per-type actions a caller can be gated on. See the EO block above. */
export type EoTypeAction = "view" | "create" | "update" | "transition";

/** The MODULE code each action demands, the first half of the AND. */
export const EO_MODULE_CODE: Record<EoTypeAction, string> = {
  view: PERMISSIONS.EO_VIEW,
  create: PERMISSIONS.EO_VIEW,
  update: PERMISSIONS.EO_UPDATE,
  transition: PERMISSIONS.EO_TRANSITION,
};

/**
 * The PER-TYPE suffix each action demands, the second half of the AND.
 * `transition` maps to `update` because that is the code the server checks —
 * eo:<key>:transition is a code no role has ever held.
 */
export const EO_TYPE_SUFFIX: Record<EoTypeAction, string> = {
  view: "view",
  create: "create",
  update: "update",
  transition: "update",
};

/** `eo:<type_key>:<view|create|update>` — the backend's EOTypePermissionCode. */
export const eoTypePermissionCode = (
  typeKey: string,
  action: EoTypeAction,
): string => `eo:${typeKey}:${EO_TYPE_SUFFIX[action]}`;
