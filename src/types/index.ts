// Record Type definitions
export type RecordType = "incident" | "request" | "complaint" | "query";
export type ClassificationType =
  | "incident"
  | "request"
  | "complaint"
  | "query"
  | "mobile"
  | "ivr"
  | "both"
  | "all";

// Base types
export interface User {
  id: string;
  national_id?: string;
  // Reporter details (Nazaha)
  nationality_id?: string;
  nationality?: LookupValue;
  gender?: string;
  address?: string;
  work_address?: string;
  home_phone?: string;
  email: string;
  username: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  phone: string;
  alternate_mobile?: string;
  avatar: string;
  department_id: string | null;
  department?: Department;
  departments?: Department[];
  location_id: string | null;
  location?: Location;
  locations?: Location[];
  classifications?: Classification[];
  roles: Role[];
  permissions: string[];
  is_active: boolean;
  is_super_admin: boolean;
  is_ad_user?: boolean;
  mobile_verified?: boolean;
  extension?: string;
  /** Live agent availability: offline | online | busy | in_call */
  call_status?: string;
  last_login_at: string | null;
  created_at: string;
  dept_manager_department_id?: string | null;
  dept_manager_department?: Department;
  dept_manager_classification_id?: string | null;
  dept_manager_classification?: Classification;
  dept_manager_location_id?: string | null;
  dept_manager_location?: Location;
  bypass_login_totp?: boolean;
  enable_login_totp?: boolean;
}

export interface Permission {
  id: string;
  name: string;
  name_ar: string | null;
  code: string;
  description: string;
  description_ar: string | null;
  module: string;
  module_ar: string | null;
  action: string;
  action_ar: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Role {
  id: string;
  name: string;
  name_ar?: string | null;
  code: string;
  description: string;
  description_ar?: string | null;
  is_system: boolean;
  is_active: boolean;
  is_department_manager: boolean;
  permissions: Permission[];
  created_at: string;
  bypass_login_totp?: boolean;
}

export interface Classification {
  id: string;
  name: string;
  name_ar?: string;
  description: string;
  description_ar?: string;
  types: string[];
  parent_id: string | null;
  level: number;
  path: string;
  is_active: boolean;
  is_nasaq: boolean;
  sort_order: number;
  criticalities?: ClassificationCriticality[];
  children?: Classification[];
  created_at: string;
}

// Nasaq verification: the "Verify Nasaq" manual action on an Incident whose
// Classification has is_nasaq=true. Mirrors the backend's
// GET/POST /incidents/{id}/nasaq/verify response shape.
export type NasaqVerificationStatus =
  | "MATCHED"
  | "NO_MATCH"
  | "REVIEW_REQUIRED"
  | "ERROR";

export interface NasaqData {
  polygonPathId?: string;
  permitTypeName: string;
  permitStatusName: string;
  permitExpiryDate: string;
  permitWarrantyExpiryDate?: string;
  warrantyStatus: string;
  mainContractorName: string;
  mainContractorProjectManagerName: string;
  mainContractorProjectManagerMobile: string;
}

export interface NasaqCandidate {
  permitNumber: number;
  distance: number;
  permitTypeName: string;
  permitStatusName: string;
  permitExpiryDate: string;
}

export interface NasaqVerificationResult {
  id: string;
  incidentId: string;
  status: NasaqVerificationStatus;
  message?: string;
  permitNumber?: number | null;
  distance?: number | null;
  responseId?: string;
  retrievedAt: string;
  nasaqData?: NasaqData | null;
  candidates?: NasaqCandidate[] | null;
  errorMessage?: string;
}

export interface ClassificationCriticality {
  id: string;
  classification_id: string;
  criticality_id: string;
  criticality?: LookupValue;
  max_closing_hours: number;
  max_closing_minutes: number;
  is_active: boolean;
  escalation_policy_id?: string;
  escalation_policy?: EscalationPolicy;
  created_at: string;
  updated_at: string;
}

export interface Location {
  id: string;
  name: string;
  name_ar?: string;
  code: string;
  description: string;
  description_ar?: string;
  type: string;
  parent_id: string | null;
  level: number;
  path: string;
  address: string;
  latitude?: number;
  longitude?: number;
  is_active: boolean;
  sort_order: number;
  /** Reference to an external system's ID for this location (e.g. MOMRA's
   * MunicipalityID/SubMunicipalityID) — same pattern as Classification/Department. */
  external_id?: string;
  children?: Location[];
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  name_ar?: string;
  code: string;
  description: string;
  description_ar?: string;
  type: "internal" | "external";
  parent_id: string | null;
  level: number;
  path: string;
  manager_id: string | null;
  supervisor_id: string | null;
  supervisor?: User;
  is_active: boolean;
  sort_order: number;
  children?: Department[];
  locations?: Location[];
  classifications?: Classification[];
  roles?: Role[];
  created_at: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// Lookup types
export type FieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "multiselect"
  | "checkbox"
  | "textarea";

export interface ValidationRules {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  pattern?: string;
  minDate?: string;
  maxDate?: string;
  customErrorMessage?: string;
  // "text" / "number" fields only: instead of a single value that gets
  // replaced on every save, accumulate an array of entered values (e.g. a
  // "Visit Number" field where each transition adds a new visit number
  // without discarding the ones already recorded).
  allowMultiple?: boolean;
}

export interface LookupCategory {
  id: string;
  code: string;
  name: string;
  name_ar?: string;
  description?: string;
  is_system: boolean;
  is_active: boolean;
  add_to_incident_form?: boolean;
  field_type?: FieldType;
  validation_rules?: string;
  values_count: number;
  values?: LookupValue[];
  redirect_url?: string;
  created_at: string;
  updated_at: string;
}

export interface LookupValue {
  id: string;
  category_id: string;
  category?: LookupCategory;
  code: string;
  name: string;
  name_ar?: string;
  description?: string;
  sort_order: number;
  color?: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  redirect_url: string;
}

export interface LookupCategoryCreateRequest {
  code: string;
  name: string;
  name_ar?: string;
  description?: string;
  is_active?: boolean;
  add_to_incident_form?: boolean;
  field_type?: FieldType;
  validation_rules?: string;
  redirect_url?: string;
}

export interface LookupCategoryUpdateRequest {
  code?: string;
  name?: string;
  name_ar?: string;
  description?: string;
  is_active?: boolean;
  add_to_incident_form?: boolean;
  field_type?: FieldType;
  validation_rules?: string;
  redirect_url?: string;
}

export interface LookupValueCreateRequest {
  code: string;
  name: string;
  name_ar?: string;
  description?: string;
  sort_order?: number;
  color?: string;
  is_default?: boolean;
  is_active?: boolean;
  redirect_url?: string;
}

export interface LookupValueUpdateRequest {
  code?: string;
  name?: string;
  name_ar?: string;
  description?: string;
  sort_order?: number;
  color?: string;
  is_default?: boolean;
  is_active?: boolean;
}

// Application Link types
export interface ApplicationLink {
  id: string;
  parent_id: string | null;
  name: string;
  name_ar?: string;
  description: string;
  description_ar?: string;
  url: string;
  icon: string;
  image_url: string;
  color: string;
  sort_order: number;
  is_active: boolean;
  sso_enabled: boolean;
  sso_callback_url: string;
  sso_redirect_path?: string;
  children?: ApplicationLink[];
  created_at: string;
  updated_at: string;
}

export interface ApplicationLinkCreateRequest {
  parent_id?: string | null;
  name: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  url?: string;
  icon?: string;
  image_url?: string;
  color?: string;
  sort_order?: number;
  is_active?: boolean;
  sso_enabled?: boolean;
  sso_callback_url?: string;
  sso_redirect_path?: string;
}

export interface ApplicationLinkUpdateRequest {
  parent_id?: string | null;
  clear_parent?: boolean;
  name?: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  url?: string;
  icon?: string;
  image_url?: string;
  color?: string;
  sort_order?: number;
  is_active?: boolean;
  sso_enabled?: boolean;
  sso_callback_url?: string;
  sso_redirect_path?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

// Auth types

/** Slim role returned by POST /auth/login — no nested permissions. */
export interface RoleBasic {
  id: string;
  name: string;
  code: string;
  is_system: boolean;
  is_active: boolean;
  is_department_manager: boolean;
}

/** Slim user returned by POST /auth/login. Call GET /users/me for the full object. */
export interface UserLoginResponse {
  id: string;
  national_id?: string;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  phone: string;
  mobile_verified: boolean;
  avatar: string;
  department_id: string | null;
  location_id: string | null;
  roles: RoleBasic[];
  permissions: string[];
  is_active: boolean;
  is_super_admin: boolean;
  is_ad_user?: boolean;
  extension?: string;
  call_status?: string;
  last_login_at: string | null;
  created_at: string;
}

/** Response for POST /auth/login — user is slim (no departments/locations/classifications).
 *  `token` is omitted when the user must complete TOTP verification first. */
export interface AuthLoginResponse {
  user: UserLoginResponse;
  token?: string;
  refresh_token?: string;
  expires_in?: number;
  validation_url?: string;
}

/** Response for POST /auth/register and POST /auth/refresh — user is full. */
export interface AuthResponse {
  user: User;
  token: string;
  refresh_token?: string;
  expires_in?: number;
  validation_url?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
}

export interface SSORegisterRequest {
  email: string;
  username: string;
  national_id: string;
  first_name?: string;
  last_name?: string;
  phone: string;
  department_id?: string;
  location_id?: string;
  department_ids?: string[];
  location_ids?: string[];
  classification_ids?: string[];
  role_ids?: string[];
}

export interface SSOLoginRequest {
  national_id: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  department_id?: string;
  location_id?: string;
  department_ids?: string[];
  location_ids?: string[];
  classification_ids?: string[];
  role_ids?: string[];
}

export interface UpdateProfileRequest {
  username?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  phone?: string;
  alternate_mobile?: string;
  department_id?: string;
  extension?: string;
  location_id?: string;
  department_ids?: string[];
  location_ids?: string[];
  classification_ids?: string[];
  role_ids?: string[];
  is_active?: boolean;
  mobile_verified?: boolean;
  bypass_login_totp?: boolean;
  enable_login_totp?: boolean;
  contact_center?: boolean;
  is_ad_user?: boolean;
}

export interface ManagerScopeResponse {
  is_department_manager: boolean;
  department_id?: string;
  department?: Department;
  classification_id?: string;
  classification?: Classification;
  location_id?: string;
  location?: Location;
}

export interface ChangePasswordRequest {
  old_password: string;
  new_password: string;
}

// OTP types
export interface OtpSendRequest {
  phone: string;
  channel: "sms" | "email" | "whatsapp";
  type?: string;
}

export interface OtpSendResponse {
  session_id: string;
}

export interface OtpVerifyRequest {
  phone: string;
  session_id: string;
  otp: string;
}

// Classification request types
export interface ClassificationCreateRequest {
  name: string;
  description?: string;
  types?: string[];
  parent_id?: string;
  sort_order?: number;
  is_nasaq?: boolean;
  criticalities?: ClassificationCriticalityCreateRequest[];
}

export interface ClassificationCriticalityCreateRequest {
  criticality_id: string;
  max_closing_hours: number;
  max_closing_minutes: number;
}

export interface ClassificationUpdateRequest {
  name?: string;
  description?: string;
  types?: string[];
  is_active?: boolean;
  is_nasaq?: boolean;
  sort_order?: number;
}

// Location request types
export interface LocationCreateRequest {
  name: string;
  code?: string;
  description?: string;
  type?: string;
  parent_id?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  sort_order?: number;
  source?: string;
  external_id?: string;
}

export interface LocationUpdateRequest {
  name?: string;
  code?: string;
  description?: string;
  type?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  is_active?: boolean;
  sort_order?: number;
  external_id?: string;
}

// Department request types
export interface DepartmentCreateRequest {
  name: string;
  code: string;
  description?: string;
  type?: "internal" | "external";
  parent_id?: string;
  manager_id?: string;
  supervisor_id?: string;
  location_ids?: string[];
  classification_ids?: string[];
  role_ids?: string[];
  sort_order?: number;
}

export interface DepartmentUpdateRequest {
  name?: string;
  code?: string;
  description?: string;
  type?: "internal" | "external";
  parent_id?: string;
  manager_id?: string;
  supervisor_id?: string;
  location_ids?: string[];
  classification_ids?: string[];
  role_ids?: string[];
  is_active?: boolean;
  sort_order?: number;
}

// Role request types
export interface RoleCreateRequest {
  name: string;
  name_ar?: string;
  code: string;
  description?: string;
  description_ar?: string;
  permission_ids?: string[];
  bypass_login_totp?: boolean;
}

export interface RoleUpdateRequest {
  name?: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  permission_ids?: string[];
  is_active?: boolean;
  bypass_login_totp?: boolean;
}

// Permission request types
export interface PermissionCreateRequest {
  name: string;
  code: string;
  description?: string;
  module: string;
  action: string;
}

export interface PermissionUpdateRequest {
  name?: string;
  description?: string;
  is_active?: boolean;
}

// Action Log types
export interface ActionLog {
  id: string;
  user_id: string;
  user?: User;
  action: string;
  module: string;
  resource_id: string;
  description: string;
  old_value?: string;
  new_value?: string;
  ip_address: string;
  user_agent: string;
  status: string;
  error_msg?: string;
  duration: number;
  created_at: string;
}

export interface ActionLogFilter {
  user_id?: string;
  role_ids?: string[];
  action?: string;
  module?: string;
  status?: string;
  resource_id?: string;
  start_date?: string;
  end_date?: string;
  search?: string;
  sort?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface ActionLogStats {
  total_actions: number;
  today_actions: number;
  success_rate: number;
  actions_by_module: Record<string, number>;
  actions_by_type: Record<string, number>;
}

export interface ActionLogFilterOptions {
  modules: string[];
  actions: string[];
}

// Email notification recipients for transitions
export type EmailRecipientType =
  | "assignee"
  | "previous_assignee"
  | "reporter"
  | "creator"
  | "department_head"
  | "custom";

export const EMAIL_RECIPIENTS: {
  value: EmailRecipientType;
  label: string;
  description: string;
}[] = [
  {
    value: "assignee",
    label: "Current Assignee",
    description: "The user currently assigned to the incident",
  },
  {
    value: "previous_assignee",
    label: "Previous Assignee",
    description: "The user who was previously assigned",
  },
  {
    value: "reporter",
    label: "Reporter",
    description: "The person who reported the incident",
  },
  {
    value: "creator",
    label: "Creator",
    description: "The user who created the incident",
  },
  {
    value: "department_head",
    label: "Department Head",
    description: "The head of the assigned department",
  },
  {
    value: "custom",
    label: "Custom Email",
    description: "Specify a custom email address",
  },
];

export interface TransitionEmailConfig {
  enabled: boolean;
  recipients: EmailRecipientType[];
  custom_emails?: string[];
  template_code?: string; // notification template code — when set, overrides subject/body
  subject_template?: string;
  body_template?: string;
  include_incident_details: boolean;
  include_transition_info: boolean;
  include_comments: boolean;
}

// Workflow matching API request/response
export interface WorkflowMatchRequest {
  classification_id?: string;
  location_id?: string;
  source?: string;
  priority?: number;
  record_type?: string;
}

export interface WorkflowMatchResponse {
  matched: boolean;
  workflow_id?: string;
  workflow_name?: string;
  workflow_code?: string;
  record_type?: string;
  required_fields: string[];
  initial_state_id?: string;
  initial_state?: string;
}

// Workflow matching configuration
export interface WorkflowMatchConfig {
  classification_ids?: string[];
  location_ids?: string[];
  sources?: string[];
  priority_min?: number;
  priority_max?: number;
}

// Incident form field names that can be made required
// Includes standard fields and lookup category codes (e.g., 'lookup:PRIORITY', 'lookup:NATIONALITY')
export type IncidentFormField =
  | "description"
  | "classification_id"
  | "priority"
  | "source"
  | "source_incident_id"
  | "channel"
  | "assignee_id"
  | "department_id"
  | "location_id"
  | "geolocation"
  | "due_date"
  | "reporter_name"
  | "reporter_email"
  | "reporter_phone"
  | "caller_identity_text"
  | "cooperation_status"
  | "attachments"
  | "attachment"
  | "comment"
  // Nazaha fields
  | "reporter_mobile"
  | "previous_report_ids"
  | "linked_incident_number"
  | "concerned_authority_id"
  | "reporter_nationality"
  | "reporter_national_id"
  | "reporter_address"
  | "reporter_work_address"
  | "reporter_home_phone"
  | "reporter_gender"
  | "content"
  | "notes"
  | "street"
  | "additional_location_details"
  | "report_region"
  | "report_city"
  | "report_address"
  | `lookup:${string}`; // Dynamic lookup category required fields

// Workflow types
export interface Workflow {
  id: string;
  name: string;
  name_ar?: string;
  code: string;
  description: string;
  description_ar?: string;
  version: number;
  is_active: boolean;
  is_default: boolean;
  record_type: ClassificationType;
  canvas_layout?: string;
  required_fields?: IncidentFormField[];
  optional_fields?: IncidentFormField[];
  states?: WorkflowState[];
  transitions?: WorkflowTransition[];
  classifications?: Classification[];
  convert_to_request_roles?: Role[];
  merge_allowed_roles?: Role[];
  locations?: Location[];
  sources?: string[];
  priorities?: number[];
  match_config?: WorkflowMatchConfig;
  states_count: number;
  transitions_count: number;
  created_by?: User;
  created_at: string;
  updated_at: string;
}

export interface WorkflowState {
  id: string;
  workflow_id: string;
  name: string;
  name_ar?: string;
  code: string;
  description: string;
  description_ar?: string;
  state_type: "initial" | "normal" | "terminal";
  color: string;
  position_x: number;
  position_y: number;
  sla_hours?: number;
  sla_unit?: string;
  escalation_policy_id?: string;
  escalation_policy?: EscalationPolicy;
  is_mergable: boolean;
  is_ai_qa: boolean;
  /** When true the incident's assignee cannot be changed from the edit screen while in this state. */
  lock_assignee?: boolean;
  /** When true this state requires a duration selection before entering
   *  and triggers automatic reversion if not closed in time. */
  is_ready_to_close: boolean;
  /** When true this state is a Partial Close state requiring a duration selection. */
  is_partial_close: boolean;
  /** State-specific duration options (overrides global defaults when set). */
  duration_options?: string[];
  sort_order: number;
  is_active: boolean;
  viewable_roles?: Role[];
  editable_roles?: Role[];
  // Creation-time assignment
  assign_user_id?: string;
  assign_user?: User;
  assignment_roles?: Role[];
  auto_match_user: boolean;
  manual_select_user: boolean;
  view_assigne_user_list: boolean;
  // New incident notification templates (initial states only)
  new_incident_email_template_code?: string;
  new_incident_sms_template_code?: string;
  created_at: string;
}

export interface WorkflowTransition {
  id: string;
  workflow_id: string;
  name: string;
  name_ar?: string;
  code: string;
  description: string;
  description_ar?: string;
  from_state_id: string;
  from_state?: WorkflowState;
  to_state_id: string;
  to_state?: WorkflowState;
  allowed_roles?: Role[];

  // Department Assignment
  assign_department_id?: string;
  assign_department?: Department;
  auto_detect_department: boolean;
  department_type_filter?: "internal" | "external" | "";

  // User Assignment
  assign_user_id?: string;
  assign_user?: User;
  assignment_roles?: Role[];
  auto_match_user: boolean;
  manual_select_user: boolean;
  view_assigne_user_list: boolean;
  is_rejection: boolean;
  is_not_belong: boolean;
  is_missing_info: boolean;
  is_reopen: boolean;
  is_final_close: boolean;
  require_assignee: boolean;

  requirements?: TransitionRequirement[];
  actions?: TransitionAction[];
  field_changes?: TransitionFieldChange[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface TransitionRequirement {
  id: string;
  transition_id: string;
  requirement_type:
    | "comment"
    | "attachment"
    | "feedback"
    | "field_value"
    | "rating";
  field_name?: string;
  field_value?: string;
  is_mandatory: boolean;
  is_multiple?: boolean;
  error_message?: string;
}

export interface TransitionAction {
  id: string;
  transition_id: string;
  action_type: "email" | "field_update" | "webhook" | "notification";
  name: string;
  description?: string;
  config?: string;
  execution_order: number;
  is_async: boolean;
  is_active: boolean;
}

export interface TransitionFieldChange {
  id: string;
  transition_id: string;
  field_name: string;
  label: string;
  label_ar: string;
  is_required: boolean;
  department_type_filter?: string;
  sort_order: number;
}

export interface TransitionFieldChangeRequest {
  field_name: string;
  label?: string;
  label_ar?: string;
  is_required: boolean;
  department_type_filter?: string;
  sort_order?: number;
}

// Workflow request types
export interface WorkflowCreateRequest {
  name: string;
  name_ar?: string;
  code?: string;
  description?: string;
  description_ar?: string;
  record_type?: ClassificationType;
  classification_ids?: string[];
  location_ids?: string[];
  sources?: string[];
  priorities?: number[];
  required_fields?: IncidentFormField[];
}

export interface WorkflowUpdateRequest {
  name?: string;
  name_ar?: string;
  code?: string;
  description?: string;
  description_ar?: string;
  record_type?: ClassificationType;
  is_active?: boolean;
  is_default?: boolean;
  canvas_layout?: string;
  classification_ids?: string[];
  convert_to_request_role_ids?: string[];
  merge_allowed_role_ids?: string[];
  location_ids?: string[];
  sources?: string[];
  priorities?: number[];
  required_fields?: IncidentFormField[];
  optional_fields?: IncidentFormField[];
}
export interface WorkflowFilter {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  record_type?: ClassificationType;
  created_by?: string;
  created_from?: string;
  created_to?: string;
  modified_from?: string;
  modified_to?: string;
  active_only?: boolean;
}
export interface WorkflowStateCreateRequest {
  name: string;
  name_ar?: string;
  code: string;
  description?: string;
  description_ar?: string;
  state_type?: "initial" | "normal" | "terminal";
  color?: string;
  position_x?: number;
  position_y?: number;
  sla_hours?: number;
  is_mergable?: boolean;
  is_ai_qa?: boolean;
  lock_assignee?: boolean;
  is_ready_to_close?: boolean;
  is_partial_close?: boolean;
  duration_options?: string[];
  sort_order?: number;
  viewable_role_ids?: string[];
  editable_role_ids?: string[];
  new_incident_email_template_code?: string;
  new_incident_sms_template_code?: string;
}

export interface WorkflowStateUpdateRequest {
  name?: string;
  name_ar?: string;
  code?: string;
  description?: string;
  description_ar?: string;
  state_type?: "initial" | "normal" | "terminal";
  color?: string;
  position_x?: number;
  position_y?: number;
  sla_hours?: number;
  is_mergable?: boolean;
  is_ai_qa?: boolean;
  lock_assignee?: boolean;
  is_ready_to_close?: boolean;
  is_partial_close?: boolean;
  duration_options?: string[];
  sort_order?: number;
  is_active?: boolean;
  viewable_role_ids?: string[];
  editable_role_ids?: string[];
  new_incident_email_template_code?: string;
  new_incident_sms_template_code?: string;
}

export interface SLAViolationGroup {
  criticality_id: string;
  criticality_name: string;
  max_allowed_sla_minutes: number;
  max_allowed_sla_label: string;
  classification_count: number;
  classifications: string[];
}

export interface SLAValidationErrorData {
  workflow_sla_label: string;
  total_classification_count: number;
  violations: SLAViolationGroup[];
}

export interface WorkflowTransitionCreateRequest {
  name: string;
  name_ar?: string;
  code: string;
  description?: string;
  description_ar?: string;
  from_state_id: string;
  to_state_id: string;
  role_ids?: string[];
  sort_order?: number;

  // Department Assignment
  assign_department_id?: string;
  auto_detect_department?: boolean;
  department_type_filter?: "internal" | "external" | "";

  // User Assignment
  assign_user_id?: string;
  assignment_role_ids?: string[];
  auto_match_user?: boolean;
  manual_select_user?: boolean;
  is_rejection?: boolean;
  is_not_belong?: boolean;
  is_missing_info?: boolean;
  is_reopen?: boolean;
  require_assignee?: boolean;
}

export interface WorkflowTransitionUpdateRequest {
  name?: string;
  name_ar?: string;
  code?: string;
  description?: string;
  description_ar?: string;
  from_state_id?: string;
  to_state_id?: string;
  role_ids?: string[];
  sort_order?: number;
  is_active?: boolean;

  // Department Assignment
  assign_department_id?: string | null;
  auto_detect_department?: boolean;
  department_type_filter?: "internal" | "external" | "";

  // User Assignment
  assign_user_id?: string | null;
  assignment_role_ids?: string[];
  auto_match_user?: boolean;
  manual_select_user?: boolean;
  is_rejection?: boolean;
  is_not_belong?: boolean;
  is_missing_info?: boolean;
  is_reopen?: boolean;
  require_assignee?: boolean;
}

export interface WorkflowImportResponse {
  workflow: Workflow;
  warnings: string[];
}

export interface TransitionRequirementRequest {
  requirement_type:
    | "comment"
    | "attachment"
    | "feedback"
    | "field_value"
    | "rating";
  field_name?: string;
  field_value?: string;
  is_mandatory: boolean;
  is_multiple?: boolean;
  error_message?: string;
}

export interface TransitionActionRequest {
  action_type: "email" | "field_update" | "webhook" | "notification" | "sms";
  name: string;
  description?: string;
  config?: string;
  execution_order?: number;
  is_async?: boolean;
  is_active?: boolean;
}

export interface TransitionSmsConfig {
  recipients: ("assignee" | "reporter" | "creator" | "caller" | "custom")[];
  custom_phones: string[];
  template_code?: string; // notification template code — when set, overrides message_template
  message_template: string;
}

export interface NotificationTemplate {
  id: string;
  name: string;
  code: string;
  provider_template_id: string;
  channel: "email" | "sms";
  module_type: string;
  action_type: string;
  subject_en?: string;
  body_en: string;
  subject_ar?: string;
  body_ar?: string;
  variables?: string;
  variable_defaults?: string;
  transition_id?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Incident types
/** Summary of the complaint linked to an incident, as returned in incident details. */
export interface LinkedComplaintSummary {
  id: string;
  incident_number: string;
  title?: string;
  state_name?: string;
  state_name_ar?: string;
  is_open?: boolean;
  created_at?: string;
}

export interface Incident {
  id: string;
  incident_number: string;
  recurrence_count?: number;
  recurrence_incident_number?: string;
  title: string;
  description: string;
  record_type: RecordType;
  source_incident_id?: string;
  source_incident?: Incident;
  converted_request_id?: string;
  converted_request?: Incident;
  complaint?: LinkedComplaintSummary | null;
  classification?: Classification;
  workflow?: Workflow;
  current_state?: WorkflowState;
  lookup_values?: LookupValue[];
  source?: string;
  assignee?: User;
  assignees?: User[];
  /** Driver of the unit that accepted the incident. Null until that accept. */
  driver_name?: string | null;
  department?: Department;
  /** MOMRA external entity currently responsible for this incident, if assigned.
   * Distinct from `department` — see docs/MOMRA_Outbound_Integration_Spec_v1.0.md §7.
   * The receiving mechanism for MOMRA's assignment notification is not yet confirmed;
   * these fields exist so the UI is ready once it is. */
  external_entity?: Department;
  external_assignment_status?: string;
  external_assigned_at?: string;
  location?: Location;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  ivr_submitted?: boolean;
  due_date?: string;
  resolved_at?: string;
  closed_at?: string;
  sla_breached: boolean;
  sla_deadline?: string;
  /** Set when the incident is in a ready_to_close state. Null after closure or reversion. */
  ready_to_close_expires_at?: string;
  /** Human-readable duration label selected when transitioning to ready_to_close. */
  ready_to_close_duration?: string;
  /** Set when the incident is in a partial_close state. */
  partial_close_expires_at?: string;
  /** Human-readable duration label selected when transitioning to partial_close. */
  partial_close_duration?: string;
  reporter?: User;
  reporter_email: string;
  reporter_name: string;
  reporter_phone: string;
  caller_identity_text?: string;
  cooperation_status?: "cooperative" | "uncooperative" | "";
  call_uuid?: string;
  // Nazaha fields (empty for other clients)
  caller_number?: string;
  content?: string;
  notes?: string;
  street?: string;
  additional_location_details?: string;
  report_region?: string;
  report_city?: string;
  report_address?: string;
  concerned_authority?: LookupValue;
  linked_incident?: { id: string; incident_number: string };
  previous_reports?: { id: string; incident_number: string }[];
  /** True when an uncooperative reporter's details were left out (Nazaha). */
  reporter_hidden?: boolean;
  // True when the search matched the reporter name (Nazaha).
  matched_reporter_name?: boolean;
  // Complaint-specific fields
  channel?: string;
  created_by_id?: string;
  created_by_name?: string;
  created_by_mobile?: string;
  evaluation_count?: number;
  custom_fields?: string;
  // The exact External Entities MOMRA declared eligible for this incident at
  // submission time (InsertIncidents' EEList), stored server-side on the dedicated
  // Incident.AvailableEEList jsonb column — not folded into custom_fields, so it
  // arrives here as a real array already, no JSON.parse needed.
  available_ee_list?: Array<{
    EntityID?: string;
    EECode?: string;
    EEName?: string;
  }>;
  comments_count: number;
  attachments_count: number;
  created_at: string;
  updated_at: string;
  version: number;
  active_viewers?: number;

  // AI quality
  is_ai_verified?: boolean;

  // Merge-related fields
  master_incident_id?: string;
  master_incident?: Incident;
  is_merged: boolean;
  merged_at?: string;
  merged_incidents_count?: number;
  source_incidents?: Incident[];
  priority?: number;
}

export interface IncidentDetail extends Incident {
  call_log_id?: string;
  has_call_recording?: boolean;
  call_duration?: number;
  comments?: IncidentComment[];
  attachments?: IncidentAttachment[];
  feedback?: IncidentFeedback[];
  transition_history?: TransitionHistory[];
}

export interface IncidentComment {
  id: string;
  incident_id: string;
  author?: User;
  content: string;
  is_internal: boolean;
  transition_history_id?: string;
  created_at: string;
  type?: string;
}

export interface IncidentAttachment {
  id: string;
  incident_id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_by?: User;
  transition_history_id?: string;
  created_at: string;
}

export interface IncidentFeedback {
  id: string;
  incident_id: string;
  rating: number;
  comment?: string;
  created_by?: User;
  transition_history_id?: string;
  created_at: string;
}

export interface IncidentFeedbackRequest {
  rating: number;
  comment?: string;
}

export interface AIQualityFeedback {
  id: string;
  incident_id: string;
  changed_summary: string;
  changed_summary_ar?: string;
  change_summary_ar?: string;
  resolution_status: string;
  resolution_status_ar?: string;
  distance_meters: number;
  is_reopened: boolean;
  created_at: string;
  updated_at: string;
  incident?: Incident;
  raw_response?: any;
}

export interface TransitionHistory {
  id: string;
  incident_id: string;
  transition?: WorkflowTransition;
  from_state?: WorkflowState;
  to_state?: WorkflowState;
  performed_by?: User;
  comment?: string;
  old_values?: string;
  new_values?: string;
  action_results?: string;
  transitioned_at: string;
  feedbacks?: any;
}

// Incident Revision Types
export type IncidentRevisionActionType =
  | "field_change"
  | "comment_added"
  | "comment_modified"
  | "comment_deleted"
  | "attachment_added"
  | "attachment_removed"
  | "assignee_changed"
  | "status_changed"
  | "created";

export interface IncidentFieldChange {
  field_name: string;
  field_label: string;
  old_value: string | null;
  new_value: string | null;
}

export interface IncidentRevision {
  id: string;
  incident_id: string;
  revision_number: number;
  action_type: IncidentRevisionActionType;
  action_description: string;
  action_description_ar?: string | null;
  changes: IncidentFieldChange[];
  performed_by_id: string;
  performed_by?: User;
  performed_by_roles?: string[];
  performed_by_phone?: string;
  comment_id?: string;
  attachment_id?: string;
  transition_history_id?: string;
  transition?: WorkflowTransition;
  synced_incidents?: string[];
  created_at: string;
}

export interface IncidentRevisionFilter {
  incident_id?: string;
  action_type?: IncidentRevisionActionType;
  performed_by_id?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}

export interface AvailableTransition {
  transition: WorkflowTransition;
  can_execute: boolean;
  requirements?: TransitionRequirement[];
  reason?: string;
}

export interface StateStatDetail {
  id: string;
  name: string;
  count: number;
  state_type?: string;
  name_ar?: string;
}

export interface WorkflowStats {
  workflow_id: string;
  workflow_name: string;
  by_state: Record<string, number>;
  by_state_details: StateStatDetail[];
}
export interface IncidentStats {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
  partial_close: number;
  sla_breached: number;
  by_state: Record<string, number>;
  by_state_details?: StateStatDetail[];
  workflow_stats?: WorkflowStats[];
}

// Incident request types
export interface IncidentCreateRequest {
  title: string;
  description?: string;
  classification_id?: string;
  workflow_id?: string; // Now optional - can be auto-matched
  source?: string;
  assignee_id?: string;
  department_id?: string;
  location_id?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  due_date?: string;
  reporter_email?: string;
  reporter_name?: string;
  reporter_phone?: string;
  caller_identity_text?: string;
  cooperation_status?: "cooperative" | "uncooperative" | "";
  alternate_mobile?: string;
  custom_fields?: string;
  lookup_value_ids?: string[];
  custom_lookup_fields?: Record<string, any>;
  comment?: string;
  /** CTI call this incident was created from (links the call to the incident). */
  call_uuid?: string;
  // Nazaha fields (ignored for other clients)
  caller_number?: string;
  previous_report_ids?: string[];
  linked_incident_number?: string;
  concerned_authority_id?: string;
  reporter_nationality_id?: string;
  reporter_national_id?: string;
  reporter_gender?: string;
  reporter_address?: string;
  reporter_work_address?: string;
  reporter_home_phone?: string;
  content?: string;
  notes?: string;
  street?: string;
  additional_location_details?: string;
  report_region?: string;
  report_city?: string;
  report_address?: string;
  /** Publishes this draft: the incident is created as usual and the draft removed. */
  draft_id?: string;
}

export interface IncidentUpdateRequest {
  title?: string;
  description?: string;
  classification_id?: string;
  assignee_id?: string;
  department_id?: string;
  location_id?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  due_date?: string;
  custom_fields?: string;
  lookup_value_ids?: string[];
  custom_lookup_fields?: Record<string, any>;
  version: number;
  reporter_email?: string;
  reporter_name?: string;
  reporter_phone?: string;
  caller_identity_text?: string;
  cooperation_status?: "cooperative" | "uncooperative" | "";
  // Nazaha fields (undefined = unchanged, "" = clear)
  caller_number?: string;
  linked_incident_number?: string;
  concerned_authority_id?: string;
  previous_report_ids?: string[];
  content?: string;
  notes?: string;
  street?: string;
  additional_location_details?: string;
  report_region?: string;
  report_city?: string;
  report_address?: string;
  reporter_national_id?: string;
  reporter_nationality_id?: string;
  reporter_gender?: string;
  reporter_address?: string;
  reporter_work_address?: string;
  reporter_home_phone?: string;
}

export interface IncidentTransitionRequest {
  transition_id: string;
  comment?: string;
  attachments?: string[];

  // Feedback (collected during transition if required)
  feedback?: IncidentFeedbackRequest;

  // Assignment overrides (used when auto-detect finds multiple matches)
  department_id?: string;
  user_ids?: string[];

  // Field changes configured on the transition (user-editable fields)
  field_changes?: Record<string, string>;

  /** Required when transitioning to a state where is_ready_to_close=true.
   *  Must be one of the configured duration options (e.g. "1 Week"). */
  ready_to_close_duration?: string;

  version: number;
}

// Presence tracking types
export interface PresenceInfo {
  user_id: string;
  user_name: string;
  user_email: string;
  timestamp: string;
}

// Department Match types
export interface DepartmentMatchRequest {
  classification_id?: string;
  location_id?: string;
  department_type?: "internal" | "external";
  // When set and the incident is MOMRA-sourced, the backend resolves external-type
  // matches from that incident's own AvailableEEList instead of pure classification/
  // location linkage — see department_handler.go's MatchDepartment doc comment.
  incident_id?: string;
}

export interface DepartmentMatchResponse {
  departments: Department[];
  single_match: boolean;
  matched_department_id?: string;
}

// User Match types
export interface UserMatchRequest {
  role_ids?: string[];
  classification_id?: string;
  location_id?: string;
  department_id?: string;
  exclude_user_id?: string;
}

export interface UserMatchResponse {
  users: User[];
  single_match: boolean;
  matched_user_id?: string;
}

export interface IncidentCommentRequest {
  content: string;
  is_internal?: boolean;
}

export interface IncidentFilter {
  search?: string;
  workflow_id?: string;
  current_state_id?: string;
  /** Multi-select variant — when non-empty, sent as-is instead of current_state_id. */
  current_state_ids?: string[];
  classification_ids?: string[];
  priority?: number;
  assignee_id?: string;
  /** Multi-select variant — when non-empty, sent as-is instead of assignee_id. */
  assignee_ids?: string[];
  department_ids?: string[];
  my_record?: string;
  location_ids?: string[];
  reporter_id?: string;
  sla_breached?: boolean;
  record_type?: RecordType;
  channel?: string; // For complaints
  source?: string;
  converted_to_request?: boolean;
  exclude_closed?: boolean;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
  transition_id?: string;
  reporter_phone?: string;
  reporter_phone_search?: string;
  caller_number_search?: string;
  cooperation_status?: "cooperative" | "uncooperative";
  momra_ref?: string;
  current_state_code?: string | string[];
  radius?: number;
}

// SLA state used by the incidents feed filter drawer.
export type SlaFilter = "within" | "breached";

// Combined filter model for the /incidents/list feed + filter drawer.
export interface FeedFilters {
  stateIds: string[];
  transitionId?: string;
  assigneeIds: string[];
  reporterId?: string;
  workflowId?: string;
  source?: string;
  cooperationStatus?: "cooperative" | "uncooperative";
  momraRef?: string;
  convertedToRequest?: boolean;
  departmentIds: string[];
  classificationIds: string[];
  locationIds: string[];
  priority?: number;
  startDate?: string;
  endDate?: string;
  sla?: SlaFilter;
  reporterPhone?: string;
}

// Convert Incident to Request types
export interface ConvertToRequestRequest {
  transition_id?: string;
  transition_comment?: string;
  classification_id: string;
  workflow_id: string;
  title?: string;
  description?: string;
  assignee_id?: string;
  department_id?: string;
  due_date?: string;
  feedback?: IncidentFeedbackRequest;
  existing_request_id?: string;
}

export interface BulkConvertToRequestRequest {
  incident_ids: string[];
  classification_id: string;
  workflow_id: string;
  assignee_id?: string;
  department_id?: string;
  due_date?: string;
  items?: {
    incident_id: string;
    transition_id?: string;
    transition_comment?: string;
  };
  existing_request_id?: string;
  feedback?: {
    comment: string;
    rating?: number;
  };
}

export interface ConvertToRequestResponse {
  original_incident: Incident;
  new_request: Incident;
}

export interface CanConvertToRequestResponse {
  can_convert: boolean;
  reason?: string;
}

// Complaint request types
export interface CreateComplaintRequest {
  title: string;
  description?: string;
  classification_id: string;
  workflow_id: string;
  source_incident_id?: string;
  source?: string;
  channel?: string;
  reporter_id?: string; // Link to user who reported/created the complaint
  reporter_phone: string;
  department_id?: string;
  assignee_id?: string;
  location_id?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  due_date?: string;
  lookup_value_ids?: string[];
  comment?: string;
}

export interface CreateQueryRequest {
  title: string;
  description?: string;
  classification_id: string;
  workflow_id: string;
  source_incident_id?: string;
  source?: string;
  channel?: string;
  department_id?: string;
  assignee_id?: string;
  location_id?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  due_date?: string;
  lookup_value_ids?: string[];
  comment?: string;
}

export interface CreateRequestRequest {
  title: string;
  description?: string;
  classification_id: string;
  workflow_id: string;
  source_incident_id?: string;
  source?: string;
  channel?: string;
  department_id?: string;
  assignee_id?: string;
  location_id?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  due_date?: string;
  lookup_value_ids?: string[];
  comment?: string;
}

// ===========================================
// REPORT BUILDER TYPES
// ===========================================

// Report Data Sources
export type ReportDataSource =
  | "incidents"
  | "requests"
  | "action_logs"
  | "users"
  | "users_performance"
  | "departments"
  | "locations_by_status"
  | "locations_by_count"
  | "locations"
  | "classifications_by_status"
  | "classifications_by_count"
  | "workflows"
  | "performance_department"
  | "performance_closure"
  | "performance_sla"
  | "performance_channel"
  | "eo_records";

// Filter Operators
export type FilterOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "not_contains"
  | "starts_with"
  | "ends_with"
  | "greater_than"
  | "less_than"
  | "greater_than_or_equal"
  | "less_than_or_equal"
  | "between"
  | "in"
  | "not_in"
  | "is_empty"
  | "is_not_empty"
  | "before"
  | "after"
  | "on_date";

// Filter Value Types
export type FilterValue =
  | string
  | number
  | boolean
  | string[]
  | number[]
  | (string | number)[]
  | { from: string; to: string }
  | null;

// Report Field Definition
export interface ReportFieldDefinition {
  field: string;
  label: string;
  label_ar: string;
  type:
    | "string"
    | "number"
    | "date"
    | "datetime"
    | "boolean"
    | "enum"
    | "relation";
  category:
    | "Core"
    | "Status"
    | "Identity"
    | "Relations"
    | "Timestamps"
    | "Hierarchy"
    | "Counts"
    | "Matching"
    | "Creator"
    | "User"
    | "Basic Info"
    | "Dimension"
    | "KPIs"
    | "Other";
  sortable: boolean;
  filterable: boolean;
  defaultSelected?: boolean;
  options?: ReportFieldOption[];
  relationField?: string;
  description?: string;
  dynamicOptions?: "departments" | "locations" | "classifications" | any; // For hierarchical dropdowns
  canBeColumn?: boolean;
  multiselect?: boolean;
  hidden?: boolean;
  isUrl?: boolean;
  isPercent?: boolean; // Render numeric value with a % suffix (performance KPIs)
}

export interface ReportFieldOption {
  value: string | number;
  label: string;
  children?: ReportFieldOption[];
}

// Data Source Definition
export interface DataSourceDefinition {
  key: ReportDataSource;
  label: string;
  description: string;
  icon: string;
  fields: ReportFieldDefinition[];
}

// Report Filter
export interface ReportFilter {
  hidden?: boolean;
  id: string;
  field: string;
  operator: FilterOperator;
  value: FilterValue;
}

// Report Sort
export interface ReportSort {
  field: string;
  direction: "asc" | "desc";
}

// Report Column Config
export interface ReportColumnConfig {
  field: string;
  label: string;
  label_ar: string;
  width?: number;
  sortOrder?: number;
}

// Report Template Config
export interface ReportTemplateConfig {
  columns: ReportColumnConfig[];
  filters: Omit<ReportFilter, "id">[];
  sorting: ReportSort[];
  options?: {
    includeSubDepartments?: boolean;
    includeSubLocations?: boolean;
    limit?: number;
  };
}

// Report Template Entity
export interface ReportTemplate {
  id: string;
  name: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  data_source: ReportDataSource;
  config: ReportTemplateConfig;
  is_public: boolean;
  is_system: boolean;
  created_by?: User;
  shared_with?: { user_id: string; username: string; can_edit: boolean }[];
  can_edit?: boolean;
  created_at: string;
  updated_at: string;
  timestamp_key?: string;
}

// Report Query Request
export interface ReportQueryRequest {
  data_source: ReportDataSource;
  columns: { field: string; label: string; label_ar: string }[];
  filters: Omit<ReportFilter, "id">[];
  sorting: ReportSort[];
  page?: number;
  limit?: number;
  timezone?: string;
  options?: {
    includeSubDepartments?: boolean;
    includeSubLocations?: boolean;
  };
}

// Report Query Response
export interface ReportQueryResponse<T = Record<string, unknown>> {
  success: boolean;
  data: T[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  query_time_ms?: number;
}

// Report Export Request
export interface ReportExportRequest {
  data_source: ReportDataSource;
  columns: { field: string; label: string; label_ar: string }[];
  filters: Omit<ReportFilter, "id">[];
  sorting: ReportSort[];
  format: "xlsx" | "pdf";
  options?: {
    title?: string;
    includeFilters?: boolean;
    includeTimestamp?: boolean;
    timezone?: string;
  };
  title?: string;
}

// Report Template Request Types
export interface ReportTemplateCreateRequest {
  name: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  data_source: ReportDataSource;
  config: ReportTemplateConfig;
  is_public?: boolean;
  timestamp_key?: string;
}

export interface ReportTemplateUpdateRequest {
  name?: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  config?: ReportTemplateConfig;
  is_public?: boolean;
  timestamp_key?: string;
}

export interface ReportTemplateShareRequest {
  user_ids: string[];
  can_edit: boolean;
}

// Settings Types
export interface Settings {
  id: string;
  app_name: string;
  app_tagline: string;
  app_description: string;
  logo_url: string;
  logo_small_url: string;
  favicon_url: string;
  logo_alt_text: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  copyright_text: string;
  contact_email: string;
  contact_phone: string;
  feature1_title: string;
  feature1_description: string;
  feature2_title: string;
  feature2_description: string;
  feature3_title: string;
  feature3_description: string;
  date_format: string;
  time_format: string;
  default_language: string;
  sip_domain?: string;
  sip_socket_url?: string;
  show_evaluate_button: boolean;
  error_log_retention_value?: number;
  error_log_retention_unit?: "days" | "months";
  auth_setting: {
    totp_enabled: boolean;
    show_forgot_password: boolean;
  };
  sms_max_length: number;
  updated_at: string;
  /**
   * Uploaded branding images keyed by the settings field they replace
   * (e.g. logo_url → ".../attachments/{id}/preview"). Takes precedence over
   * the plain field value when present.
   */
  // Values are normally URL strings, but are read defensively (see
  // resolveLogoUrl) in case the API returns attachment objects.
  settings_attachments?: Partial<Record<string, unknown>> | null;
  /**
   * Public configs of the "settings" module: config name -> stored value
   * (e.g. modules.theme, see parseThemeConfig). Absent when there are none.
   */
  modules?: Partial<Record<string, unknown>> | null;
}

export interface SettingsUpdateRequest {
  app_name?: string;
  app_tagline?: string;
  app_description?: string;
  logo_url?: string;
  logo_small_url?: string;
  favicon_url?: string;
  logo_alt_text?: string;
  primary_color?: string;
  secondary_color?: string;
  accent_color?: string;
  copyright_text?: string;
  contact_email?: string;
  contact_phone?: string;
  feature1_title?: string;
  feature1_description?: string;
  feature2_title?: string;
  feature2_description?: string;
  feature3_title?: string;
  feature3_description?: string;
  date_format?: string;
  time_format?: string;
  default_language?: string;
  sip_domain?: string;
  sip_socket_url?: string;
  show_evaluate_button?: boolean;
  error_log_retention_value?: number;
  error_log_retention_unit?: "days" | "months";
  auth_setting?: {
    totp_enabled?: boolean;
    show_forgot_password?: boolean;
  };
}

// Re-export report template builder types
export * from "./reportTemplate";

// Re-export goal management types
export * from "./goal";

// Communication types
export interface EmailRecipient {
  email: string;
  type: "to" | "cc" | "bcc";
  status?: string;
  error?: string;
}

export interface EmailAttachment {
  id?: string;
  filename: string;
  size?: number;
  content_type?: string;
  url?: string;
  preview_url?: string;
}

export interface Email {
  id: string;
  channel: string;
  direction: string;
  category: string;
  subject: string;
  body: string;
  body_html?: string;
  status: string;
  recipients: EmailRecipient[];
  attachments?: EmailAttachment[];
  sender?: string;
  sent_by?: string;
  sent_by_user?: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
  };
  received_by?: string;
  received_by_user?: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
  };
  sent_at?: string;
  created_at: string;
  updated_at?: string;
  is_read: boolean;
  is_starred: boolean;
  is_draft?: boolean;
  has_attachments?: boolean;
  provider?: string;
  template_code?: string;
  language?: string;
  meta?: {
    type?: string;
    id?: string;
  };
}

export interface EmailFilter {
  page?: number;
  limit?: number;
  search?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  channel?: string;
  sent_by?: string;
  is_starred?: boolean;
  category?: string;
  direction?: string;
  is_read?: boolean;
  is_draft?: boolean;
  received_by?: string;
  deleted_at?: string | null;
}

// SMS types (using same notification structure as Email)
export interface SMSRecipient {
  email: string; // Actually phone number, but API uses 'email' field
  type: "to" | "cc" | "bcc";
  status?: string;
  error?: string;
}

export interface SMSSentByUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  avatar?: string;
}

export interface SMS {
  id: string;
  channel: string;
  direction: string;
  category: string;
  template_code?: string;
  language: string;
  recipients: SMSRecipient[];
  from?: string;
  body: string;
  status: string;
  provider?: string;
  is_read: boolean;
  is_starred: boolean;
  sent_by?: string;
  sent_by_user?: SMSSentByUser;
  received_by?: string;
  received_by_user?: SMSSentByUser;
  sent_at?: string;
  created_at: string;
  updated_at?: string;
}

export interface SMSFilter {
  page?: number;
  limit?: number;
  search?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  channel?: string;
  sent_by?: string;
  category?: string;
  direction?: string;
  is_read?: boolean;
  received_by?: string;
}

export interface NotificationFilter {
  page?: number;
  limit?: number;
  search?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  channel?: string;
  sent_by?: string;
  is_starred?: boolean;
  category?: string;
  direction?: string;
  is_read?: boolean;
  is_draft?: boolean;
  received_by?: string;
  deleted_at?: string | null;
  recipient?: string;
}

// Incident Merge Types
export interface IncidentMergeOption {
  id: string;
  incident_number: string;
  title: string;
  current_state_id: string;
  current_state: string;
}

export interface IncidentMergeValidationResponse {
  can_merge: boolean;
  errors?: string[];
  warning?: string;
  master_options?: IncidentMergeOption[];
}

export interface IncidentMergeRequest {
  incident_ids: string[];
  master_incident_id: string;
  comment?: string;
}

export interface IncidentMergeResponse {
  master_incident: Incident;
  merged_incidents: Incident[];
  merged_count: number;
  message: string;
}

export interface IncidentUnmergeRequest {
  incident_id: string;
  comment?: string;
}

export interface IncidentUnmergeResponse {
  unmerged_incident: Incident;
  message: string;
}

export interface IncidentBulkUnmergeRequest {
  incident_ids: string[];
  comment?: string;
}

export interface IncidentBulkUnmergeResponse {
  unmerged_count: number;
  failures?: string[];
  message: string;
}

export interface CanMergeResponse {
  can_merge: boolean;
}

export interface iLocationOption {
  name: string;
  lat: number;
  lon: number;
  type: string;
}

export interface CreateEscalationRequest {
  name: string;
  classification_ids: string[];
  /** @deprecated use classification_ids */
  classification_id?: string;
  channel: string;
  location_id: string;
  frequency: string;
  scheduled_time?: string;
  is_active: boolean;
  user_ids: string[];
  targets?: EscalationGroupTargetRequest[];
  email_template_code?: string;
  sms_template_code?: string;
  /** "en" | "ar" — selects EN/AR when a template code is set; also selects
   * the language of the attached Incident Report CSV. Defaults to "en". */
  language?: string;
}

export interface UpdateEscalationRequest {
  name?: string;
  classification_ids?: string[];
  classification_id?: string;
  channel?: string;
  frequency?: string;
  scheduled_time?: string;
  is_active?: boolean;
  user_ids?: string[];
  targets?: EscalationGroupTargetRequest[];
  email_template_code?: string;
  sms_template_code?: string;
  language?: string;
}

// ─── Escalation Group Target ──────────────────────────────────────────────────

export interface EscalationGroupTarget {
  id: string;
  group_id: string;
  department_id?: string;
  department?: Department;
  role_id?: string;
  role?: Role;
  excluded_user_ids?: string[];
  created_at: string;
}

export interface EscalationGroupTargetRequest {
  department_id?: string;
  role_id?: string;
  excluded_user_ids?: string[];
}

// ─── Escalation Policy ───────────────────────────────────────────────────────

export interface EscalationPolicyStepTarget {
  id: string;
  step_id: string;
  department_id?: string;
  department?: Department;
  role_id?: string;
  role?: Role;
  // the role in every department of the policy
  policy_departments?: boolean;
  excluded_user_ids?: string[];
  created_at: string;
}

export interface EscalationPolicyStep {
  id: string;
  policy_id: string;
  step_order: number;
  delay_hours: number;
  channel: "email" | "sms" | "both";
  email_template_code?: string;
  sms_template_code?: string;
  targets: EscalationPolicyStepTarget[];
  created_at: string;
}

export interface EscalationPolicy {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  // set when this is the policy for these departments' late EO records
  department_ids?: string[];
  departments?: Department[];
  steps: EscalationPolicyStep[];
  created_at: string;
  updated_at: string;
}

export interface EscalationPolicyStepTargetRequest {
  department_id?: string;
  role_id?: string;
  policy_departments?: boolean;
  excluded_user_ids?: string[];
}

export interface EscalationPolicyStepRequest {
  step_order: number;
  delay_hours: number;
  channel: "email" | "sms" | "both";
  email_template_code?: string;
  sms_template_code?: string;
  targets: EscalationPolicyStepTargetRequest[];
}

export interface CreateEscalationPolicyRequest {
  name: string;
  description?: string;
  is_active?: boolean;
  department_ids?: string[];
  steps: EscalationPolicyStepRequest[];
}

export interface UpdateEscalationPolicyRequest {
  name?: string;
  description?: string;
  is_active?: boolean;
  department_ids?: string[]; // [] removes the departments
  steps?: EscalationPolicyStepRequest[];
}

// ─── Escalation log (one entry per recipient) ──────────────────────────────

export type EscalationDeliveryStatus =
  | "sent"
  | "failed"
  | "partial"
  | "skipped"
  | "unknown";

export interface EscalationNoticeResult {
  channel: string;
  recipient: string;
  status: EscalationDeliveryStatus | string;
  failure_code?: string;
  error?: string;
  notification_log_id?: string;
  sent_at?: string;
}

export interface EscalationLogRecipient {
  user_id?: string;
  avatar?: string;
  name: string;
  email: string;
  phone: string;
  status: EscalationDeliveryStatus | string;
  notices: EscalationNoticeResult[];
}

export interface EscalationLogEntry {
  id: string;
  incident_id?: string;
  incident_number: string;
  classification_id?: string;
  classification_name?: string;
  state_id?: string;
  state_name?: string;
  escalation_type: string;
  escalated_at: string;
  reason: string;
  from_level?: number;
  to_level?: number;
  escalation_policy_id?: string;
  escalation_policy_step_id?: string;
  status: EscalationDeliveryStatus | string;
  recipient: EscalationLogRecipient;
  actions?: string[];
  sla_hours_allowed: number;
  hours_in_state: number;
  created_at: string;
}

export interface EscalationLogListData {
  entries: EscalationLogEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface EscalationLogFilter {
  incident_id?: string;
  incident_number?: string;
  level?: string | number;
  classification_id?: string;
  date_from?: string;
  date_to?: string;
  person?: string;
  escalation_type?: string;
  page?: number;
  limit?: number;
}

// ─── Resolve Users Request ───────────────────────────────────────────────────

export interface ResolveUsersRequest {
  department_id?: string;
  role_id?: string;
  excluded_user_ids?: string[];
}

export interface CallerFeedBackRequest {
  callee_id: string;
  call_uuid?: string;
  sentiment: number;
  feedback: string;
}

export interface PublicIncidentFeedbackValidationResponse {
  valid: boolean;
  message?: string;
  description?: string;
  incident_number: string;
  status?: string;
}

export interface PublicIncidentFeedbackRequest {
  satisfied: boolean;
  comment: string;
}

export interface PublicIncidentFeedbackSubmitResponse {
  id: string;
  incident_id: string;
  satisfied: boolean;
  comment?: string;
  complaint_id?: string;
  complaint_number?: string;
  submitted_at?: string;
}

export interface IncidentRejectionLog {
  id: string;
  incident_id: string;
  incident_number: string;
  incident_title: string;
  record_type: string;
  rejection_sequence: number;
  total_rejection_count: number;
  received_at: string;
  rejected_at: string;
  reaction_time_minutes: number;
  rejection_reason: string;
  from_state?: WorkflowState;
  to_state?: WorkflowState;
  rejected_by?: User;
  rejected_by_username: string;
  rejected_by_roles_snapshot: string[];
  sla_threshold_hours?: number;
  sla_threshold_minutes?: number;
  sla_breached_at_rejection: boolean;
  sla_status: "within_sla" | "breached";
  department_id?: string;
  classification_id?: string;
  transition_history_id: string;
  created_at: string;
}

export interface RejectionLogListResponse {
  success: boolean;
  data: IncidentRejectionLog[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

// Error Log types
export type ErrorLogModule =
  | "import"
  | "call"
  | "attachment"
  | "incident"
  | "integration"
  | "contact"
  | "auth";
export type ErrorLogSeverity = "low" | "medium" | "high" | "critical";
export type ErrorLogStatus = "new" | "in_review" | "resolved" | "ignored";

export interface ErrorLogHistory {
  from_status: string;
  to_status: string;
  note?: string;
  changed_by: string;
  changed_at: string;
}

export interface ErrorLog {
  id: string;
  error_code: string;
  occurred_at: string;
  module: ErrorLogModule;
  action: string;
  error_type: string;
  severity: ErrorLogSeverity;
  message: string;
  technical_details?: string;
  user_id?: string;
  user: string;
  related_type?: string;
  related_id?: string;
  related_label?: string;
  status: ErrorLogStatus;
  retry_count: number;
  history?: ErrorLogHistory[];
}

export interface ErrorLogFilter {
  search?: string;
  module?: string;
  severity?: string;
  status?: string;
  user_id?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}
