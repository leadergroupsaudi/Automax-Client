import apiClient from "./client";
import type {
  Category,
  CategoryCreateRequest,
  CategoryUpdateRequest,
  CategoryListParams,
} from "../types/category";
import type {
  ApiResponse,
  PaginatedResponse,
  User,
  UpdateProfileRequest,
  Classification,
  ClassificationCreateRequest,
  ClassificationUpdateRequest,
  ClassificationType,
  ClassificationCriticality,
  ClassificationCriticalityCreateRequest,
  Location,
  LocationCreateRequest,
  LocationUpdateRequest,
  Department,
  DepartmentCreateRequest,
  DepartmentUpdateRequest,
  DepartmentMatchRequest,
  DepartmentMatchResponse,
  Role,
  RoleCreateRequest,
  RoleUpdateRequest,
  Permission,
  PermissionCreateRequest,
  PermissionUpdateRequest,
  ActionLog,
  ActionLogFilter,
  ActionLogStats,
  ActionLogFilterOptions,
  Workflow,
  WorkflowCreateRequest,
  WorkflowUpdateRequest,
  WorkflowImportResponse,
  WorkflowState,
  WorkflowStateCreateRequest,
  WorkflowStateUpdateRequest,
  WorkflowTransition,
  WorkflowTransitionCreateRequest,
  WorkflowTransitionUpdateRequest,
  TransitionRequirementRequest,
  TransitionActionRequest,
  TransitionFieldChangeRequest,
  Incident,
  IncidentDetail,
  IncidentCreateRequest,
  IncidentUpdateRequest,
  IncidentTransitionRequest,
  IncidentComment,
  IncidentCommentRequest,
  IncidentAttachment,
  IncidentFilter,
  IncidentStats,
  NasaqVerificationResult,
  AvailableTransition,
  TransitionHistory,
  IncidentRevision,
  IncidentRevisionFilter,
  ConvertToRequestRequest,
  ConvertToRequestResponse,
  CanConvertToRequestResponse,
  CreateComplaintRequest,
  CreateQueryRequest,
  CreateRequestRequest,
  ReportDataSource,
  ReportFieldDefinition,
  DataSourceDefinition,
  ReportQueryRequest,
  ReportQueryResponse,
  ReportExportRequest,
  ReportTemplate,
  ReportTemplateCreateRequest,
  ReportTemplateUpdateRequest,
  ReportTemplateShareRequest,
  UserMatchRequest,
  UserMatchResponse,
  LookupCategory,
  LookupValue,
  LookupCategoryCreateRequest,
  LookupCategoryUpdateRequest,
  LookupValueCreateRequest,
  LookupValueUpdateRequest,
  PresenceInfo,
  Email,
  EmailFilter,
  SMS,
  SMSFilter,
  // Incident Merge types
  IncidentMergeValidationResponse,
  IncidentMergeRequest as IncidentMergeRequestType,
  IncidentMergeResponse,
  IncidentUnmergeRequest,
  IncidentUnmergeResponse,
  IncidentBulkUnmergeRequest,
  IncidentBulkUnmergeResponse,
  CanMergeResponse,
  BulkConvertToRequestRequest,
  CreateEscalationRequest,
  CallerFeedBackRequest,
  IncidentRejectionLog,
  RejectionLogListResponse,
  CreateEscalationPolicyRequest,
  UpdateEscalationPolicyRequest,
  EscalationPolicy,
  ResolveUsersRequest,
  AIQualityFeedback,
  NotificationTemplate,
  PublicIncidentFeedbackRequest,
  PublicIncidentFeedbackValidationResponse,
  PublicIncidentFeedbackSubmitResponse,
  WorkflowFilter,
  NotificationFilter,
} from "../types";
import type {
  NotificationTemplateCreatePayload,
  NotificationTemplateFilters,
} from "@/types/templates";

// User Management
export const userApi = {
  list: async (
    page = 1,
    limit = 10,
    search = "",
    roleIds: string[] = [],
    departmentIds: string[] = [],
    locationIds: string[] = [],
    classificationIds: string[] = [],
    call_status?: string,
    with_incident?: boolean,
    with_ivr?: boolean,
    is_active?: boolean,
  ): Promise<PaginatedResponse<User>> => {
    const body: Record<string, unknown> = { page, limit };
    if (is_active !== undefined) body.is_active = is_active;
    if (search) body.search = search;
    if (roleIds.length) body.role_ids = roleIds;
    if (departmentIds.length) body.department_ids = departmentIds;
    if (locationIds.length) body.location_ids = locationIds;
    if (classificationIds.length) body.classification_ids = classificationIds;
    if (call_status) body.call_status = call_status;
    if (with_incident) body.with_incident = true;
    if (with_ivr) body.with_ivr = true;
    const response = await apiClient.post<PaginatedResponse<User>>(
      "/admin/users/search",
      body,
    );
    return response.data;
  },

  create: async (
    data: {
      email: string;
      username: string;
      password: string;
      is_ad_user?: boolean;
      national_id?: string;
      first_name?: string;
      last_name?: string;
      phone?: string;
      extension?: string;
      department_id?: string;
      location_id?: string;
      department_ids?: string[];
      location_ids?: string[];
      classification_ids?: string[];
      role_ids?: string[];
      bypass_login_totp?: boolean;
      enable_login_totp?: boolean;
    },
    avatarFile?: File,
  ): Promise<ApiResponse<User>> => {
    if (avatarFile) {
      // Use FormData when avatar is provided
      const formData = new FormData();
      formData.append("email", data.email);
      formData.append("username", data.username);
      formData.append("password", data.password);
      if (data.is_ad_user) formData.append("is_ad_user", "true");
      if (data.national_id) formData.append("national_id", data.national_id);
      if (data.first_name) formData.append("first_name", data.first_name);
      if (data.last_name) formData.append("last_name", data.last_name);
      if (data.phone) formData.append("phone", data.phone);
      if (data.extension) formData.append("extension", data.extension);
      if (data.department_id)
        formData.append("department_id", data.department_id);
      if (data.location_id) formData.append("location_id", data.location_id);
      if (data.department_ids?.length)
        formData.append("department_ids", JSON.stringify(data.department_ids));
      if (data.location_ids?.length)
        formData.append("location_ids", JSON.stringify(data.location_ids));
      if (data.classification_ids?.length)
        formData.append(
          "classification_ids",
          JSON.stringify(data.classification_ids),
        );
      if (data.role_ids?.length)
        formData.append("role_ids", JSON.stringify(data.role_ids));
      if (data.bypass_login_totp !== undefined)
        formData.append("bypass_login_totp", String(data.bypass_login_totp));
      if (data.enable_login_totp !== undefined)
        formData.append("enable_login_totp", String(data.enable_login_totp));
      formData.append("avatar", avatarFile);

      const response = await apiClient.post<ApiResponse<User>>(
        "/admin/users",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return response.data;
    }
    // Regular JSON when no avatar
    // Clean up empty string values that should be null/undefined for UUID fields
    const cleanedData = {
      ...data,
      department_id: data.department_id || undefined,
      location_id: data.location_id || undefined,
    };
    const response = await apiClient.post<ApiResponse<User>>(
      "/admin/users",
      cleanedData,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<User>> => {
    const response = await apiClient.get<ApiResponse<User>>(
      `/admin/users/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: UpdateProfileRequest,
  ): Promise<ApiResponse<User>> => {
    const response = await apiClient.put<ApiResponse<User>>(
      `/admin/users/${id}`,
      data,
    );
    return response.data;
  },

  // Find users matching criteria (role, classification, location, department)
  match: async (
    data: UserMatchRequest,
  ): Promise<ApiResponse<UserMatchResponse>> => {
    const response = await apiClient.post<ApiResponse<UserMatchResponse>>(
      "/admin/users/match",
      data,
    );
    return response.data;
  },

  // Export all users as JSON file
  export: async (): Promise<Blob> => {
    const response = await apiClient.get("/admin/users/export", {
      responseType: "blob",
    });
    return response.data;
  },

  // Import users from JSON file
  import: async (
    file: File,
  ): Promise<
    ApiResponse<{
      imported: number;
      skipped: number;
      errors: string[];
      note: string;
    }>
  > => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      ApiResponse<{
        imported: number;
        skipped: number;
        errors: string[];
        note: string;
      }>
    >("/admin/users/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/users/${id}`,
    );
    return response.data;
  },

  adminPasswordReset: async (
    id: string,
    newPassword: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.put<ApiResponse<null>>(
      `/users/${id}/password`,
      { new_password: newPassword },
    );
    return response.data;
  },

  updateUserStatus: async ({
    extension,
    status,
  }: {
    extension: string;
    status: string;
  }): Promise<ApiResponse<unknown>> => {
    const response = await apiClient.put<ApiResponse<unknown>>(
      `/users/${extension}/status`,
      {
        call_status: status,
      },
    );

    return response.data;
  },
};

// Classification API
export const classificationApi = {
  create: async (
    data: ClassificationCreateRequest,
  ): Promise<ApiResponse<Classification>> => {
    const response = await apiClient.post<ApiResponse<Classification>>(
      "/admin/classifications",
      data,
    );
    return response.data;
  },

  list: async (type?: string): Promise<ApiResponse<Classification[]>> => {
    const url = type
      ? `/admin/classifications?type=${type}`
      : "/admin/classifications";
    const response = await apiClient.get<ApiResponse<Classification[]>>(url);
    return response.data;
  },

  listByType: async (type: string): Promise<ApiResponse<Classification[]>> => {
    const response = await apiClient.get<ApiResponse<Classification[]>>(
      `/admin/classifications?type=${type}`,
    );
    return response.data;
  },

  getTree: async (type?: string): Promise<ApiResponse<Classification[]>> => {
    const url = type
      ? `/admin/classifications/tree?type=${type}`
      : "/admin/classifications/tree";
    const response = await apiClient.get<ApiResponse<Classification[]>>(url);
    return response.data;
  },

  getTreeByType: async (
    type: string,
  ): Promise<ApiResponse<Classification[]>> => {
    const response = await apiClient.get<ApiResponse<Classification[]>>(
      `/admin/classifications/tree?type=${type}`,
    );
    return response.data;
  },

  getChildren: async (
    parentId?: string,
  ): Promise<ApiResponse<Classification[]>> => {
    const url = parentId
      ? `/admin/classifications/children?parent_id=${parentId}`
      : "/admin/classifications/children";
    const response = await apiClient.get<ApiResponse<Classification[]>>(url);
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Classification>> => {
    const response = await apiClient.get<ApiResponse<Classification>>(
      `/admin/classifications/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: ClassificationUpdateRequest,
  ): Promise<ApiResponse<Classification>> => {
    const response = await apiClient.put<ApiResponse<Classification>>(
      `/admin/classifications/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/classifications/${id}`,
    );
    return response.data;
  },

  // Export all classifications as JSON file
  export: async (): Promise<Blob> => {
    const response = await apiClient.get("/admin/classifications/export", {
      responseType: "blob",
    });
    return response.data;
  },

  // Import classifications from JSON file
  import: async (
    file: File,
  ): Promise<
    ApiResponse<{ imported: number; skipped: number; errors: string[] }>
  > => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      ApiResponse<{ imported: number; skipped: number; errors: string[] }>
    >("/admin/classifications/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  // Classification Criticality methods
  getCriticalities: async (
    classificationId: string,
  ): Promise<ApiResponse<ClassificationCriticality[]>> => {
    const response = await apiClient.get<
      ApiResponse<ClassificationCriticality[]>
    >(`/admin/classifications/${classificationId}/criticalities`);
    return response.data;
  },

  createCriticality: async (
    classificationId: string,
    data: ClassificationCriticalityCreateRequest,
  ): Promise<ApiResponse<ClassificationCriticality>> => {
    const response = await apiClient.post<
      ApiResponse<ClassificationCriticality>
    >(`/admin/classifications/${classificationId}/criticalities`, data);
    return response.data;
  },

  getCriticalityById: async (
    id: string,
  ): Promise<ApiResponse<ClassificationCriticality>> => {
    const response = await apiClient.get<
      ApiResponse<ClassificationCriticality>
    >(`/admin/classifications/criticalities/${id}`);
    return response.data;
  },

  updateCriticality: async (
    id: string,
    data: {
      max_closing_hours?: number;
      max_closing_minutes?: number;
      is_active?: boolean;
    },
  ): Promise<ApiResponse<ClassificationCriticality>> => {
    const response = await apiClient.put<
      ApiResponse<ClassificationCriticality>
    >(`/admin/classifications/criticalities/${id}`, data);
    return response.data;
  },

  deleteCriticality: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/classifications/criticalities/${id}`,
    );
    return response.data;
  },
};

// Category API (goal category hierarchy)
export const categoryApi = {
  list: async (
    params?: CategoryListParams,
  ): Promise<ApiResponse<Category[]>> => {
    const qs = new URLSearchParams();
    if (params?.include_inactive) qs.append("include_inactive", "true");
    const url = qs.toString()
      ? `/admin/categories?${qs.toString()}`
      : "/admin/categories";
    const response = await apiClient.get<ApiResponse<Category[]>>(url);
    return response.data;
  },

  getTree: async (): Promise<ApiResponse<Category[]>> => {
    const response = await apiClient.get<ApiResponse<Category[]>>(
      "/admin/categories/tree",
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Category>> => {
    const response = await apiClient.get<ApiResponse<Category>>(
      `/admin/categories/${id}`,
    );
    return response.data;
  },

  create: async (
    data: CategoryCreateRequest,
  ): Promise<ApiResponse<Category>> => {
    const response = await apiClient.post<ApiResponse<Category>>(
      "/admin/categories",
      data,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: CategoryUpdateRequest,
  ): Promise<ApiResponse<Category>> => {
    const response = await apiClient.put<ApiResponse<Category>>(
      `/admin/categories/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/categories/${id}`,
    );
    return response.data;
  },
};

// Location API
export const locationApi = {
  create: async (
    data: LocationCreateRequest,
  ): Promise<ApiResponse<Location>> => {
    const response = await apiClient.post<ApiResponse<Location>>(
      "/admin/locations",
      data,
    );
    return response.data;
  },

  list: async (): Promise<ApiResponse<Location[]>> => {
    const response =
      await apiClient.get<ApiResponse<Location[]>>("/admin/locations");
    return response.data;
  },

  getTree: async (): Promise<ApiResponse<Location[]>> => {
    const response = await apiClient.get<ApiResponse<Location[]>>(
      "/admin/locations/tree",
    );
    return response.data;
  },

  getChildren: async (parentId?: string): Promise<ApiResponse<Location[]>> => {
    const url = parentId
      ? `/admin/locations/children?parent_id=${parentId}`
      : "/admin/locations/children";
    const response = await apiClient.get<ApiResponse<Location[]>>(url);
    return response.data;
  },

  getByType: async (type: string): Promise<ApiResponse<Location[]>> => {
    const response = await apiClient.get<ApiResponse<Location[]>>(
      `/admin/locations/by-type?type=${type}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Location>> => {
    const response = await apiClient.get<ApiResponse<Location>>(
      `/admin/locations/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: LocationUpdateRequest,
  ): Promise<ApiResponse<Location>> => {
    const response = await apiClient.put<ApiResponse<Location>>(
      `/admin/locations/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/locations/${id}`,
    );
    return response.data;
  },

  // Export all locations as JSON file
  export: async (): Promise<Blob> => {
    const response = await apiClient.get("/admin/locations/export", {
      responseType: "blob",
    });
    return response.data;
  },

  // Import locations from JSON file
  import: async (
    file: File,
  ): Promise<
    ApiResponse<{ imported: number; skipped: number; errors: string[] }>
  > => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      ApiResponse<{ imported: number; skipped: number; errors: string[] }>
    >("/admin/locations/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};

// Department API
export const departmentApi = {
  create: async (
    data: DepartmentCreateRequest,
  ): Promise<ApiResponse<Department>> => {
    const response = await apiClient.post<ApiResponse<Department>>(
      "/admin/departments",
      data,
    );
    return response.data;
  },

  list: async (filters?: {
    location?: string;
    classification?: string;
  }): Promise<ApiResponse<Department[]>> => {
    const response = await apiClient.get<ApiResponse<Department[]>>(
      "/admin/departments",
      { params: filters },
    );
    return response.data;
  },

  getTree: async (): Promise<ApiResponse<Department[]>> => {
    const response = await apiClient.get<ApiResponse<Department[]>>(
      "/admin/departments/tree",
    );
    return response.data;
  },

  getChildren: async (
    parentId?: string,
  ): Promise<ApiResponse<Department[]>> => {
    const url = parentId
      ? `/admin/departments/children?parent_id=${parentId}`
      : "/admin/departments/children";
    const response = await apiClient.get<ApiResponse<Department[]>>(url);
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Department>> => {
    const response = await apiClient.get<ApiResponse<Department>>(
      `/admin/departments/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: DepartmentUpdateRequest,
  ): Promise<ApiResponse<Department>> => {
    const response = await apiClient.put<ApiResponse<Department>>(
      `/admin/departments/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/departments/${id}`,
    );
    return response.data;
  },

  // Find departments matching criteria (classification, location)
  match: async (
    data: DepartmentMatchRequest,
  ): Promise<ApiResponse<DepartmentMatchResponse>> => {
    const response = await apiClient.post<ApiResponse<DepartmentMatchResponse>>(
      "/admin/departments/match",
      data,
    );
    return response.data;
  },

  // Export all departments as JSON file
  export: async (): Promise<Blob> => {
    const response = await apiClient.get("/admin/departments/export", {
      responseType: "blob",
    });
    return response.data;
  },

  // Import departments from JSON file
  import: async (
    file: File,
  ): Promise<
    ApiResponse<{ imported: number; skipped: number; errors: string[] }>
  > => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<
      ApiResponse<{ imported: number; skipped: number; errors: string[] }>
    >("/admin/departments/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};

// Role API
export const roleApi = {
  create: async (data: RoleCreateRequest): Promise<ApiResponse<Role>> => {
    const response = await apiClient.post<ApiResponse<Role>>(
      "/admin/roles",
      data,
    );
    return response.data;
  },

  list: async (departmentId?: string): Promise<ApiResponse<Role[]>> => {
    const url = departmentId
      ? `/admin/roles?department_id=${departmentId}`
      : "/admin/roles";
    const response = await apiClient.get<ApiResponse<Role[]>>(url);
    return response.data;
  },

  getManagerScope: async (): Promise<
    ApiResponse<import("../types").ManagerScopeResponse>
  > => {
    const response = await apiClient.get<
      ApiResponse<import("../types").ManagerScopeResponse>
    >("/admin/users/manager-scope");
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Role>> => {
    const response = await apiClient.get<ApiResponse<Role>>(
      `/admin/roles/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: RoleUpdateRequest,
  ): Promise<ApiResponse<Role>> => {
    const response = await apiClient.put<ApiResponse<Role>>(
      `/admin/roles/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/roles/${id}`,
    );
    return response.data;
  },

  assignPermissions: async (
    id: string,
    permissionIds: string[],
  ): Promise<ApiResponse<Role>> => {
    const response = await apiClient.post<ApiResponse<Role>>(
      `/admin/roles/${id}/permissions`,
      {
        permission_ids: permissionIds,
      },
    );
    return response.data;
  },

  export: async (): Promise<Blob> => {
    const response = await apiClient.get("/admin/roles/export", {
      responseType: "blob",
    });
    return response.data;
  },

  import: async (
    file: File,
  ): Promise<
    ApiResponse<{ imported: number; skipped: number; errors: string[] }>
  > => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/admin/roles/import", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};

// Permission API
export const permissionApi = {
  create: async (
    data: PermissionCreateRequest,
  ): Promise<ApiResponse<Permission>> => {
    const response = await apiClient.post<ApiResponse<Permission>>(
      "/admin/permissions",
      data,
    );
    return response.data;
  },

  list: async (module?: string): Promise<ApiResponse<Permission[]>> => {
    const url = module
      ? `/admin/permissions?module=${module}`
      : "/admin/permissions";
    const response = await apiClient.get<ApiResponse<Permission[]>>(url);
    return response.data;
  },

  getModules: async (): Promise<ApiResponse<string[]>> => {
    const response = await apiClient.get<ApiResponse<string[]>>(
      "/admin/permissions/modules",
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Permission>> => {
    const response = await apiClient.get<ApiResponse<Permission>>(
      `/admin/permissions/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: PermissionUpdateRequest,
  ): Promise<ApiResponse<Permission>> => {
    const response = await apiClient.put<ApiResponse<Permission>>(
      `/admin/permissions/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/permissions/${id}`,
    );
    return response.data;
  },
};

// Action Log API
export const actionLogApi = {
  list: async (
    filter: ActionLogFilter = {},
  ): Promise<PaginatedResponse<ActionLog>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.user_id) params.append("user_id", filter.user_id);
    if (filter.role_ids?.length) {
      params.append("roles", filter.role_ids.join(","));
    }
    if (filter.action) params.append("action", filter.action);
    if (filter.module) params.append("module", filter.module);
    if (filter.status) params.append("status", filter.status);
    if (filter.resource_id) params.append("resource_id", filter.resource_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.search) params.append("search", filter.search);
    if (filter.sort) params.append("sort", filter.sort);

    const response = await apiClient.get<PaginatedResponse<ActionLog>>(
      `/admin/action-logs?${params.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<ActionLog>> => {
    const response = await apiClient.get<ApiResponse<ActionLog>>(
      `/admin/action-logs/${id}`,
    );
    return response.data;
  },

  getStats: async (): Promise<ApiResponse<ActionLogStats>> => {
    const response = await apiClient.get<ApiResponse<ActionLogStats>>(
      "/admin/action-logs/stats",
    );
    return response.data;
  },

  getFilterOptions: async (): Promise<ApiResponse<ActionLogFilterOptions>> => {
    const response = await apiClient.get<ApiResponse<ActionLogFilterOptions>>(
      "/admin/action-logs/filter-options",
    );
    return response.data;
  },

  getUserActions: async (
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<PaginatedResponse<ActionLog>> => {
    const response = await apiClient.get<PaginatedResponse<ActionLog>>(
      `/admin/action-logs/user/${userId}?page=${page}&limit=${limit}`,
    );
    return response.data;
  },

  cleanup: async (
    retentionDays = 90,
  ): Promise<
    ApiResponse<{ deleted_count: number; retention_days: number }>
  > => {
    const response = await apiClient.delete<
      ApiResponse<{ deleted_count: number; retention_days: number }>
    >(`/admin/action-logs/cleanup?retention_days=${retentionDays}`);
    return response.data;
  },

  export: async (
    filter: ActionLogFilter = {},
    format: "csv" | "excel" = "csv",
  ): Promise<Blob> => {
    const params = new URLSearchParams();
    if (filter.user_id) params.append("user_id", filter.user_id);
    if (filter.action) params.append("action", filter.action);
    if (filter.module) params.append("module", filter.module);
    if (filter.status) params.append("status", filter.status);
    if (filter.resource_id) params.append("resource_id", filter.resource_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.search) params.append("search", filter.search);
    params.append("format", format);

    const response = await apiClient.get(
      `/admin/action-logs/export?${params.toString()}`,
      {
        responseType: "blob",
      },
    );
    return response.data;
  },
};

// Workflow API
export const workflowApi = {
  create: async (
    data: WorkflowCreateRequest,
  ): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.post<ApiResponse<Workflow>>(
      "/admin/workflows",
      data,
    );
    return response.data;
  },

  list: async (
    activeOnly = false,
    recordType?: ClassificationType,
  ): Promise<ApiResponse<Workflow[]>> => {
    const params = new URLSearchParams();
    if (activeOnly) params.append("active_only", "true");
    if (recordType) params.append("record_type", recordType);
    const url = `/admin/workflows${params.toString() ? "?" + params.toString() : ""}`;
    const response = await apiClient.get<ApiResponse<Workflow[]>>(url);
    return response.data;
  },
  //searching workflows with filters
  listWithFilters: async (
    filter: WorkflowFilter,
  ): Promise<ApiResponse<Workflow[]>> => {
    const params = new URLSearchParams();

    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.status) params.append("status", filter.status);
    if (filter.record_type) params.append("record_type", filter.record_type);
    if (filter.created_by) params.append("created_by", filter.created_by);
    if (filter.created_from) params.append("created_from", filter.created_from);
    if (filter.created_to) params.append("created_to", filter.created_to);
    if (filter.modified_from)
      params.append("modified_from", filter.modified_from);
    if (filter.modified_to) params.append("modified_to", filter.modified_to);
    if (filter.active_only !== undefined) {
      params.append("active_only", String(filter.active_only));
    }

    const response = await apiClient.get<ApiResponse<Workflow[]>>(
      `/admin/workflows${params.toString() ? `?${params.toString()}` : ""}`,
    );

    return response.data;
  },

  listByRecordType: async (
    recordType: ClassificationType,
    activeOnly = false,
  ): Promise<ApiResponse<Workflow[]>> => {
    const params = new URLSearchParams();
    params.append("record_type", recordType);
    if (activeOnly) params.append("active_only", "true");
    const response = await apiClient.get<ApiResponse<Workflow[]>>(
      `/admin/workflows?${params.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.get<ApiResponse<Workflow>>(
      `/admin/workflows/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: WorkflowUpdateRequest,
  ): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.put<ApiResponse<Workflow>>(
      `/admin/workflows/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/workflows/${id}`,
    );
    return response.data;
  },

  listDeleted: async (): Promise<ApiResponse<Workflow[]>> => {
    const response = await apiClient.get<ApiResponse<Workflow[]>>(
      "/admin/workflows/deleted",
    );
    return response.data;
  },

  permanentDelete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/workflows/${id}/permanent`,
    );
    return response.data;
  },

  restore: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.post<ApiResponse<null>>(
      `/admin/workflows/${id}/restore`,
    );
    return response.data;
  },

  duplicate: async (id: string): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.post<ApiResponse<Workflow>>(
      `/admin/workflows/${id}/duplicate`,
    );
    return response.data;
  },

  // States
  createState: async (
    workflowId: string,
    data: WorkflowStateCreateRequest,
  ): Promise<ApiResponse<WorkflowState>> => {
    const response = await apiClient.post<ApiResponse<WorkflowState>>(
      `/admin/workflows/${workflowId}/states`,
      data,
    );
    return response.data;
  },

  listStates: async (
    workflowId: string,
  ): Promise<ApiResponse<WorkflowState[]>> => {
    const response = await apiClient.get<ApiResponse<WorkflowState[]>>(
      `/admin/workflows/${workflowId}/states`,
    );
    return response.data;
  },

  updateState: async (
    workflowId: string,
    stateId: string,
    data: WorkflowStateUpdateRequest,
  ): Promise<ApiResponse<WorkflowState>> => {
    const response = await apiClient.put<ApiResponse<WorkflowState>>(
      `/admin/workflows/${workflowId}/states/${stateId}`,
      data,
    );
    return response.data;
  },

  deleteState: async (
    workflowId: string,
    stateId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/workflows/${workflowId}/states/${stateId}`,
    );
    return response.data;
  },

  // Transitions
  createTransition: async (
    workflowId: string,
    data: WorkflowTransitionCreateRequest,
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.post<ApiResponse<WorkflowTransition>>(
      `/admin/workflows/${workflowId}/transitions`,
      data,
    );
    return response.data;
  },

  listTransitions: async (
    workflowId: string,
  ): Promise<ApiResponse<WorkflowTransition[]>> => {
    const response = await apiClient.get<ApiResponse<WorkflowTransition[]>>(
      `/admin/workflows/${workflowId}/transitions`,
    );
    return response.data;
  },

  updateTransition: async (
    workflowId: string,
    transitionId: string,
    data: WorkflowTransitionUpdateRequest,
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.put<ApiResponse<WorkflowTransition>>(
      `/admin/workflows/${workflowId}/transitions/${transitionId}`,
      data,
    );
    return response.data;
  },

  deleteTransition: async (
    workflowId: string,
    transitionId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/workflows/${workflowId}/transitions/${transitionId}`,
    );
    return response.data;
  },

  // Transition configuration
  setTransitionRoles: async (
    transitionId: string,
    roleIds: string[],
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.put<ApiResponse<WorkflowTransition>>(
      `/admin/transitions/${transitionId}/roles`,
      { role_ids: roleIds },
    );
    return response.data;
  },

  setTransitionRequirements: async (
    transitionId: string,
    requirements: TransitionRequirementRequest[],
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.put<ApiResponse<WorkflowTransition>>(
      `/admin/transitions/${transitionId}/requirements`,
      { requirements },
    );
    return response.data;
  },

  setTransitionActions: async (
    transitionId: string,
    actions: TransitionActionRequest[],
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.put<ApiResponse<WorkflowTransition>>(
      `/admin/transitions/${transitionId}/actions`,
      { actions },
    );
    return response.data;
  },

  setTransitionFieldChanges: async (
    transitionId: string,
    fieldChanges: TransitionFieldChangeRequest[],
  ): Promise<ApiResponse<WorkflowTransition>> => {
    const response = await apiClient.put<ApiResponse<WorkflowTransition>>(
      `/admin/transitions/${transitionId}/field-changes`,
      { field_changes: fieldChanges },
    );
    return response.data;
  },

  // Classification assignment
  assignClassifications: async (
    workflowId: string,
    classificationIds: string[],
  ): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.put<ApiResponse<Workflow>>(
      `/admin/workflows/${workflowId}/classifications`,
      { classification_ids: classificationIds },
    );
    return response.data;
  },

  getByClassification: async (
    classificationId: string,
  ): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.get<ApiResponse<Workflow>>(
      `/admin/workflows/by-classification/${classificationId}`,
    );
    return response.data;
  },

  // Get the initial state of a workflow (with assignment config)
  getInitialState: async (
    workflowId: string,
  ): Promise<ApiResponse<import("../types").WorkflowState>> => {
    const response = await apiClient.get<
      ApiResponse<import("../types").WorkflowState>
    >(`/admin/workflows/${workflowId}/initial-state`);
    return response.data;
  },

  // Get matching users for a workflow's initial state (manual-select creation assignment)
  getInitialStateMatchingUsers: async (
    workflowId: string,
    params: {
      classification_id?: string;
      location_id?: string;
      department_id?: string;
    },
  ): Promise<ApiResponse<import("../types").User[]>> => {
    const response = await apiClient.get<
      ApiResponse<import("../types").User[]>
    >(`/admin/workflows/${workflowId}/initial-state/matching-users`, {
      params,
    });
    return response.data;
  },

  // Match workflow via backend API based on incident criteria
  matchWorkflow: async (criteria: {
    classification_id?: string;
    location_id?: string;
    source?: string;
    priority?: number;
    record_type?: string;
  }): Promise<
    ApiResponse<{
      matched: boolean;
      workflow_id?: string;
      workflow_name?: string;
      workflow_code?: string;
      record_type?: string;
      required_fields: string[];
      initial_state_id?: string;
      initial_state?: string;
    }>
  > => {
    const response = await apiClient.post("/admin/workflows/match", criteria);
    return response.data;
  },

  // Update workflow matching configuration
  updateMatchConfig: async (
    workflowId: string,
    config: {
      classification_ids?: string[];
      location_ids?: string[];
      sources?: string[];
      priorities?: number[];
    },
  ): Promise<ApiResponse<Workflow>> => {
    const response = await apiClient.put<ApiResponse<Workflow>>(
      `/admin/workflows/${workflowId}/match-config`,
      config,
    );
    return response.data;
  },

  // Export/Import
  export: async (id: string): Promise<Blob> => {
    const response = await apiClient.get(`/admin/workflows/${id}/export`, {
      responseType: "blob",
    });
    return response.data;
  },

  import: async (file: File): Promise<ApiResponse<WorkflowImportResponse>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/admin/workflows/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};

// Image validation API
export const imageApi = {
  validate: async (file: File): Promise<ApiResponse<unknown>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<unknown>>(
      "/images/validate",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },
};

export interface NearbyIncident {
  id: string;
  incident_number: string;
  latitude: number | null;
  longitude: number | null;
  classification_name: string;
  classification_name_ar?: string | null;
  location_name: string;
  location_name_ar?: string | null;
  status: string;
  status_ar?: string | null;
  status_color: string;
  created_at: string;
  distance?: string;
}

// Incident API
/**
 * Maps an IncidentFilter onto the backend's json tags for the
 * /incidents/search family of endpoints (list, markers, summary).
 */
export interface IncidentMapMarkerData {
  id: string;
  latitude: number;
  longitude: number;
  current_state_id: string;
  state_color: string;
}

function buildIncidentSearchBody(
  filter: IncidentFilter,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (filter.page) body.page = filter.page;
  if (filter.limit) body.limit = filter.limit;
  if (filter.search) body.search = filter.search;
  if (filter.workflow_id) body.workflow_id = [filter.workflow_id];
  if (filter.my_record) body.my_record = filter.my_record;
  if (filter.current_state_ids?.length)
    body.current_state_id = filter.current_state_ids;
  else if (filter.current_state_id)
    body.current_state_id = [filter.current_state_id];
  if (filter.classification_ids?.length)
    body.classification_id = filter.classification_ids;
  if (filter.priority) body.priority = filter.priority;
  if (filter.reporter_phone) body.reporter_phone = filter.reporter_phone;
  if (filter.assignee_ids?.length) body.assignee_id = filter.assignee_ids;
  else if (filter.assignee_id) body.assignee_id = [filter.assignee_id];
  if (filter.reporter_id) body.reporter_id = [filter.reporter_id];
  if (filter.department_ids?.length) body.department_id = filter.department_ids;
  if (filter.location_ids?.length) body.location_id = filter.location_ids;
  if (filter.source) body.source = filter.source;
  if (filter.channel) body.channel = filter.channel; //for complaints page
  if (filter.sla_breached !== undefined)
    body.sla_breached = filter.sla_breached;
  if (filter.converted_to_request !== undefined)
    body.converted_to_request = filter.converted_to_request;
  if (filter.record_type) body.record_type = filter.record_type;
  if (filter.exclude_closed) body.exclude_closed = true;
  if (filter.start_date) body.start_date_str = filter.start_date;
  if (filter.end_date) body.end_date_str = filter.end_date;
  if (filter.transition_id) body.transition_id = filter.transition_id;
  if (filter.reporter_phone_search)
    body.reporter_phone_search = filter.reporter_phone_search;
  if (filter.caller_number_search)
    body.caller_number_search = filter.caller_number_search;
  if (filter.cooperation_status)
    body.cooperation_status = filter.cooperation_status;
  if (filter.momra_ref) body.momra_ref = filter.momra_ref;
  if (filter.current_state_code)
    body.current_state_code = Array.isArray(filter.current_state_code)
      ? filter.current_state_code
      : [filter.current_state_code];
  if (filter.radius) body.radius = filter.radius;
  return body;
}

export const incidentApi = {
  create: async (
    data: IncidentCreateRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      "/incidents",
      data,
    );
    return response.data;
  },

  list: async (
    filter: IncidentFilter = {},
  ): Promise<PaginatedResponse<Incident>> => {
    // Use POST /incidents/search to send filters in the request body,
    // avoiding URL length limits when many filter values are selected.
    // Field names are mapped to match the backend's json tags.
    const body = buildIncidentSearchBody(filter);
    const response = await apiClient.post<PaginatedResponse<Incident>>(
      "/incidents/search",
      body,
    );
    return response.data;
  },

  // Lightweight id + coordinates + state colour for every incident matching
  // the filter (backend-capped), for plotting on a map.
  searchMarkers: async (
    filter: IncidentFilter = {},
  ): Promise<{
    success: boolean;
    data: IncidentMapMarkerData[];
    total_matching: number;
    returned_count: number;
    capped: boolean;
  }> => {
    const { page: _page, limit: _limit, ...rest } = filter;
    const response = await apiClient.post(
      "/incidents/search/markers",
      buildIncidentSearchBody(rest),
    );
    return response.data;
  },

  // Incidents within the backend-configured radius (NEARBY_INCIDENT_RADIUS_METERS)
  // sharing the given classification; the source incident is excluded server-side.
  searchNearby: async (params: {
    incidentId: string;
    latitude?: number;
    longitude?: number;
    classificationId?: string;
    page?: number;
    limit?: number;
    radius?: number;
    recurrence_of_incident_id?: string;
  }): Promise<{
    data: NearbyIncident[];
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
    radius: number;
    recurrence_of_incident_id?: string;
  }> => {
    const response = await apiClient.post("/incidents/search/summary", {
      latitude: params?.latitude,
      longitude: params?.longitude,
      classification_id: params?.classificationId
        ? [params.classificationId]
        : undefined,
      exclude_incident_id: params.incidentId,
      record_type: "incident",
      radius: params.radius ?? 1000,
      page: params.page ?? 1,
      limit: params.limit ?? 5,
      recurrence_of_incident_id: params?.recurrence_of_incident_id,
    });
    return response.data;
  },

  listRequests: async (
    filter: Omit<IncidentFilter, "record_type"> = {},
  ): Promise<PaginatedResponse<Incident>> => {
    return incidentApi.list({ ...filter, record_type: "request" });
  },

  getById: async (id: string): Promise<ApiResponse<IncidentDetail>> => {
    const response = await apiClient.get<ApiResponse<IncidentDetail>>(
      `/incidents/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: IncidentUpdateRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.put<ApiResponse<Incident>>(
      `/incidents/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${id}`,
    );
    return response.data;
  },

  // State transitions
  transition: async (
    id: string,
    data: IncidentTransitionRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/incidents/${id}/transition`,
      data,
    );
    return response.data;
  },

  // Convert incident to request
  convertToRequest: async (
    id: string,
    data: ConvertToRequestRequest,
  ): Promise<ApiResponse<ConvertToRequestResponse>> => {
    const response = await apiClient.post<
      ApiResponse<ConvertToRequestResponse>
    >(`/incidents/${id}/convert-to-request`, data);
    return response.data;
  },

  citizenFeedback: {
    validateLink: async (
      incidentId: string,
      signedToken: string,
    ): Promise<ApiResponse<PublicIncidentFeedbackValidationResponse>> => {
      const response = await apiClient.get<
        ApiResponse<PublicIncidentFeedbackValidationResponse>
      >(`/ivr/incident/feedback/${incidentId}?signed_token=${signedToken}`);
      return response.data;
    },

    submitFeedback: async (
      incidentId: string,
      signedToken: string,
      data: PublicIncidentFeedbackRequest,
    ): Promise<ApiResponse<PublicIncidentFeedbackSubmitResponse>> => {
      const response = await apiClient.put<
        ApiResponse<PublicIncidentFeedbackSubmitResponse>
      >(
        `/public-feedback/${incidentId}/submit?signed_token=${signedToken}`,
        data,
      );
      return response.data;
    },
  },

  bulkConvertToRequest: async (
    data: BulkConvertToRequestRequest,
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      `incidents/bulk/convert-to-request`,
      data,
    );
    return response.data;
  },

  // Check if user can convert incident to request
  canConvertToRequest: async (
    id: string,
  ): Promise<ApiResponse<CanConvertToRequestResponse>> => {
    const response = await apiClient.get<
      ApiResponse<CanConvertToRequestResponse>
    >(`/incidents/${id}/can-convert`);
    return response.data;
  },

  getAvailableTransitions: async (
    id: string,
  ): Promise<ApiResponse<AvailableTransition[]>> => {
    const response = await apiClient.get<ApiResponse<AvailableTransition[]>>(
      `/incidents/${id}/available-transitions`,
    );
    return response.data;
  },

  getHistory: async (id: string): Promise<ApiResponse<TransitionHistory[]>> => {
    const response = await apiClient.get<ApiResponse<TransitionHistory[]>>(
      `/incidents/${id}/history`,
    );
    return response.data;
  },

  // Comments
  addComment: async (
    incidentId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.post<ApiResponse<IncidentComment>>(
      `/incidents/${incidentId}/comments`,
      data,
    );
    return response.data;
  },

  listComments: async (
    incidentId: string,
  ): Promise<ApiResponse<IncidentComment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentComment[]>>(
      `/incidents/${incidentId}/comments`,
    );
    return response.data;
  },

  listFeedbacks: async (incidentId: string): Promise<ApiResponse<any[]>> => {
    const response = await apiClient.get<ApiResponse<any[]>>(
      `/incidents/${incidentId}/feedbacks`,
    );
    return response.data;
  },

  // Combined comments + text-bearing feedbacks, newest first — same source
  // the incident detail page counts and lists (includes internal comments).
  listCombinedComments: async (
    incidentId: string,
  ): Promise<IncidentComment[]> => {
    const [commentsRes, feedbacksRes] = await Promise.all([
      incidentApi.listComments(incidentId),
      incidentApi.listFeedbacks(incidentId),
    ]);
    // Rating-only/empty feedback has no text, so it must not surface as a
    // blank comment.
    const feedbacks: IncidentComment[] = (
      (feedbacksRes?.data ?? []) as Array<{
        comment?: string;
        created_by?: IncidentComment["author"];
        created_at: string;
      }>
    )
      .filter((item) => item?.comment?.trim())
      .map((item) => ({
        id: `feedback-${item.created_at}`,
        incident_id: incidentId,
        author: item?.created_by,
        content: item?.comment ?? "",
        is_internal: false,
        created_at: item.created_at,
        type: "feedback",
      }));
    const commentItems = (
      (commentsRes?.data ?? []) as IncidentComment[]
    ).filter((c) => c?.content?.trim());
    return [...commentItems, ...feedbacks].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  },

  updateComment: async (
    incidentId: string,
    commentId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.put<ApiResponse<IncidentComment>>(
      `/incidents/${incidentId}/comments/${commentId}`,
      data,
    );
    return response.data;
  },

  deleteComment: async (
    incidentId: string,
    commentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${incidentId}/comments/${commentId}`,
    );
    return response.data;
  },

  // Attachments
  uploadAttachment: async (
    incidentId: string,
    file: File,
  ): Promise<ApiResponse<IncidentAttachment>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<IncidentAttachment>>(
      `/incidents/${incidentId}/attachments`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  listAttachments: async (
    incidentId: string,
  ): Promise<ApiResponse<IncidentAttachment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentAttachment[]>>(
      `/incidents/${incidentId}/attachments`,
    );
    return response.data;
  },

  deleteAttachment: async (
    incidentId: string,
    attachmentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${incidentId}/attachments/${attachmentId}`,
    );
    return response.data;
  },

  // Assignment
  assign: async (
    incidentId: string,
    assigneeId: string,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.put<ApiResponse<Incident>>(
      `/incidents/${incidentId}/assign`,
      { assignee_id: assigneeId },
    );
    return response.data;
  },

  // Stats and user queries
  getStats: async (
    recordType?: string,
    assignType?: string,
  ): Promise<ApiResponse<IncidentStats>> => {
    const params = new URLSearchParams();
    if (recordType) params.append("record_type", recordType);
    if (assignType) params.append("type", assignType);
    const url = params.toString()
      ? `/incidents/stats/v2?${params.toString()}`
      : "/incidents/stats/v2";
    const response = await apiClient.get<ApiResponse<IncidentStats>>(url);
    return response.data;
  },

  getMyAssigned: async (
    page = 1,
    limit = 20,
    recordType?: string,
  ): Promise<PaginatedResponse<Incident>> => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (recordType) params.append("record_type", recordType);
    const response = await apiClient.get<PaginatedResponse<Incident>>(
      `/incidents/my-assigned?${params.toString()}`,
    );
    return response.data;
  },

  getMyReported: async (
    page = 1,
    limit = 20,
    recordType?: string,
  ): Promise<PaginatedResponse<Incident>> => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (recordType) params.append("record_type", recordType);
    const response = await apiClient.get<PaginatedResponse<Incident>>(
      `/incidents/my-reported?${params.toString()}`,
    );
    return response.data;
  },

  getSLABreached: async (): Promise<ApiResponse<Incident[]>> => {
    const response = await apiClient.get<ApiResponse<Incident[]>>(
      "/incidents/sla-breached",
    );
    return response.data;
  },

  // Revision History
  getRevisions: async (
    incidentId: string,
    filter: Omit<IncidentRevisionFilter, "incident_id"> = {},
  ): Promise<PaginatedResponse<IncidentRevision>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.action_type) params.append("action_type", filter.action_type);
    if (filter.performed_by_id)
      params.append("performed_by_id", filter.performed_by_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<IncidentRevision>>(
      `/incidents/${incidentId}/revisions?${params.toString()}`,
    );
    return response.data;
  },

  // Generates one PDF report covering the given incidents.
  generateReport: async (
    ids: string[],
    signal?: AbortSignal,
  ): Promise<Blob> => {
    const response = await apiClient.post(
      "/incidents/report",
      { ids },
      { responseType: "blob", signal },
    );
    return response.data;
  },

  exportRevisions: async (
    incidentId: string,
    format: "xlsx" | "pdf",
  ): Promise<Blob> => {
    const response = await apiClient.get(
      `/incidents/${incidentId}/revisions/export?format=${format}`,
      {
        responseType: "blob",
      },
    );
    return response.data;
  },

  // Full SMS/Email communication history for this incident's audit trail.
  getCommunications: async (
    incidentId: string,
    filter: {
      page?: number;
      limit?: number;
      channel?: "sms" | "email";
      start_date?: string;
      end_date?: string;
    } = {},
  ): Promise<PaginatedResponse<Email>> => {
    const params = new URLSearchParams();
    params.append("incident_id", incidentId);
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<Email>>(
      `/notifications?${params.toString()}`,
    );
    return response.data;
  },

  // Download Report
  downloadReport: async (
    incidentId: string,
    format: "pdf" | "html" | "json" | "txt" = "pdf",
    lang: "ar" | "en" = "ar",
    includeLogs?: boolean,
  ): Promise<Blob> => {
    const params = new URLSearchParams({ format, lang });
    if (includeLogs !== undefined) {
      params.set("include_logs", String(includeLogs));
    }
    const response = await apiClient.get(
      `/incidents/${incidentId}/report?${params.toString()}`,
      {
        responseType: "blob",
      },
    );
    return response.data;
  },

  getIncidentStatsV2: async (
    filter: IncidentFilter = {},
    recordType: "incident" | "request" | "complaint" | "query" = "incident",
  ): Promise<ApiResponse<IncidentStats>> => {
    try {
      // Mirrors list()'s param mapping — the backend expects singular,
      // repeatable keys (classification_id, department_id, location_id) for
      // what the frontend filter tracks as plural _ids arrays. Passing the
      // filter object straight through (as this used to) silently drops
      // those three filters since the key names never match.
      const params = new URLSearchParams();
      if (filter.search) params.append("search", filter.search);
      if (filter.workflow_id) params.append("workflow_id", filter.workflow_id);
      if (filter.my_record) params.append("my_record", filter.my_record);
      if (filter.current_state_id)
        params.append("current_state_id", filter.current_state_id);
      filter.classification_ids?.forEach((id) =>
        params.append("classification_id", id),
      );
      if (filter.priority) params.append("priority", String(filter.priority));
      if (filter.reporter_phone)
        params.append("reporter_phone", filter.reporter_phone);
      if (filter.assignee_id) params.append("assignee_id", filter.assignee_id);
      if (filter.reporter_id) params.append("reporter_id", filter.reporter_id);
      filter.department_ids?.forEach((id) =>
        params.append("department_id", id),
      );
      filter.location_ids?.forEach((id) => params.append("location_id", id));
      if (filter.source) params.append("source", filter.source);
      if (filter.sla_breached !== undefined)
        params.append("sla_breached", String(filter.sla_breached));
      if (filter.converted_to_request !== undefined)
        params.append(
          "converted_to_request",
          String(filter.converted_to_request),
        );
      if (filter.start_date) params.append("start_date", filter.start_date);
      if (filter.end_date) params.append("end_date", filter.end_date);
      if (filter.transition_id)
        params.append("transition_id", filter.transition_id);
      if (filter.reporter_phone_search) {
        params.append("reporter_phone_search", filter.reporter_phone_search);
      }
      if (filter.caller_number_search) {
        params.append("caller_number_search", filter.caller_number_search);
      }
      if (filter.momra_ref) params.append("momra_ref", filter.momra_ref);
      params.append("record_type", recordType);

      const response = await apiClient.get(
        `/incidents/stats/v2?${params.toString()}`,
      );
      if (response.data && response.data.success) {
        return { success: true, data: response.data.data };
      }
      return { success: false, error: "Invalid response from server" };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
      };
    }
  },

  // Ready-to-Close duration options (global defaults)
  getReadyToCloseDurationOptions: async (): Promise<ApiResponse<string[]>> => {
    const response = await apiClient.get<ApiResponse<string[]>>(
      "/incidents/ready-to-close/duration-options",
    );
    return response.data;
  },

  // Presence tracking
  markPresence: async (incidentId: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.post<ApiResponse<null>>(
      `/incidents/${incidentId}/presence`,
    );
    return response.data;
  },

  getPresence: async (
    incidentId: string,
  ): Promise<ApiResponse<PresenceInfo[]>> => {
    const response = await apiClient.get<ApiResponse<PresenceInfo[]>>(
      `/incidents/${incidentId}/presence`,
    );
    return response.data;
  },

  removePresence: async (incidentId: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${incidentId}/presence`,
    );
    return response.data;
  },

  // Closed incident editing (requires 'incidents:edit-closed' permission)
  updateClosedSummary: async (
    incidentId: string,
    data: { description: string; reason?: string },
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.patch<ApiResponse<Incident>>(
      `/incidents/${incidentId}/closed-summary`,
      data,
    );
    return response.data;
  },

  getTransitionsByState: async (
    stateId: string,
  ): Promise<ApiResponse<WorkflowTransition[]>> => {
    const response = await apiClient.get<ApiResponse<WorkflowTransition[]>>(
      `/admin/workflows/states/${stateId}/transitions`,
    );
    return response.data;
  },

  requestCitizenInfo: async (
    incidentId: string,
  ): Promise<
    ApiResponse<{ mobile: string; incident_number: string; status: string }>
  > => {
    const response = await apiClient.post<
      ApiResponse<{ mobile: string; incident_number: string; status: string }>
    >(`/incidents/${incidentId}/request-info`);
    return response.data;
  },

  // Triggers a fresh Nasaq verification and stores it as a new snapshot.
  // Manual-only per Phase 1 - never called automatically.
  verifyNasaq: async (
    incidentId: string,
  ): Promise<ApiResponse<NasaqVerificationResult>> => {
    const response = await apiClient.post<ApiResponse<NasaqVerificationResult>>(
      `/incidents/${incidentId}/nasaq/verify`,
    );
    return response.data;
  },

  // Returns the latest stored Nasaq verification without triggering a new
  // call - null when the incident has never been verified.
  getNasaqVerification: async (
    incidentId: string,
  ): Promise<ApiResponse<NasaqVerificationResult | null>> => {
    const response = await apiClient.get<
      ApiResponse<NasaqVerificationResult | null>
    >(`/incidents/${incidentId}/nasaq/verify`);
    return response.data;
  },
};

// Complaint API
export const complaintApi = {
  create: async (
    data: CreateComplaintRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      "/complaints",
      data,
    );
    return response.data;
  },

  list: async (
    filter: Omit<IncidentFilter, "record_type"> = {},
  ): Promise<PaginatedResponse<Incident>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.workflow_id) params.append("workflow_id", filter.workflow_id);
    if (filter.my_record) params.append("my_record", filter.my_record);
    if (filter.current_state_id)
      params.append("current_state_id", filter.current_state_id);
    filter.classification_ids?.forEach((id) =>
      params.append("classification_id", id),
    );
    if (filter.priority) params.append("priority", String(filter.priority));
    if (filter.assignee_id) params.append("assignee_id", filter.assignee_id);
    filter.department_ids?.forEach((id) => params.append("department_id", id));
    filter.location_ids?.forEach((id) => params.append("location_id", id));
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.reporter_id) params.append("reporter_id", filter.reporter_id);

    const response = await apiClient.get<PaginatedResponse<Incident>>(
      `/complaints?${params.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<IncidentDetail>> => {
    const response = await apiClient.get<ApiResponse<IncidentDetail>>(
      `/complaints/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: IncidentUpdateRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.put<ApiResponse<Incident>>(
      `/complaints/${id}`,
      data,
    );
    return response.data;
  },

  // State transitions
  transition: async (
    id: string,
    data: IncidentTransitionRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/complaints/${id}/transition`,
      data,
    );
    return response.data;
  },

  getAvailableTransitions: async (
    id: string,
  ): Promise<ApiResponse<AvailableTransition[]>> => {
    const response = await apiClient.get<ApiResponse<AvailableTransition[]>>(
      `/complaints/${id}/available-transitions`,
    );
    return response.data;
  },

  getHistory: async (id: string): Promise<ApiResponse<TransitionHistory[]>> => {
    const response = await apiClient.get<ApiResponse<TransitionHistory[]>>(
      `/complaints/${id}/history`,
    );
    return response.data;
  },

  // Comments
  addComment: async (
    complaintId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.post<ApiResponse<IncidentComment>>(
      `/complaints/${complaintId}/comments`,
      data,
    );
    return response.data;
  },

  listComments: async (
    complaintId: string,
  ): Promise<ApiResponse<IncidentComment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentComment[]>>(
      `/complaints/${complaintId}/comments`,
    );
    return response.data;
  },

  listFeedbacks: async (complaintId: string): Promise<ApiResponse<any[]>> => {
    const response = await apiClient.get<ApiResponse<any[]>>(
      `/complaints/${complaintId}/feedbacks`,
    );
    return response.data;
  },

  updateComment: async (
    complaintId: string,
    commentId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.put<ApiResponse<IncidentComment>>(
      `/complaints/${complaintId}/comments/${commentId}`,
      data,
    );
    return response.data;
  },

  deleteComment: async (
    complaintId: string,
    commentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/complaints/${complaintId}/comments/${commentId}`,
    );
    return response.data;
  },

  // Attachments
  uploadAttachment: async (
    complaintId: string,
    file: File,
  ): Promise<ApiResponse<IncidentAttachment>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<IncidentAttachment>>(
      `/complaints/${complaintId}/attachments`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  listAttachments: async (
    complaintId: string,
  ): Promise<ApiResponse<IncidentAttachment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentAttachment[]>>(
      `/complaints/${complaintId}/attachments`,
    );
    return response.data;
  },

  deleteAttachment: async (
    complaintId: string,
    attachmentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/complaints/${complaintId}/attachments/${attachmentId}`,
    );
    return response.data;
  },

  // Evaluation (for closed complaints)
  incrementEvaluation: async (
    id: string,
  ): Promise<ApiResponse<IncidentDetail>> => {
    const response = await apiClient.post<ApiResponse<IncidentDetail>>(
      `/complaints/${id}/evaluate`,
    );
    return response.data;
  },

  // Revision History
  getRevisions: async (
    complaintId: string,
    filter: Omit<IncidentRevisionFilter, "incident_id"> = {},
  ): Promise<PaginatedResponse<IncidentRevision>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.action_type) params.append("action_type", filter.action_type);
    if (filter.performed_by_id)
      params.append("performed_by_id", filter.performed_by_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<IncidentRevision>>(
      `/complaints/${complaintId}/revisions?${params.toString()}`,
    );
    return response.data;
  },
};

// Query API
export const queryApi = {
  create: async (data: CreateQueryRequest): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      "/queries",
      data,
    );
    return response.data;
  },

  list: async (
    filter: Omit<IncidentFilter, "record_type"> = {},
  ): Promise<PaginatedResponse<Incident>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.workflow_id) params.append("workflow_id", filter.workflow_id);
    if (filter.my_record) params.append("my_record", filter.my_record);
    if (filter.current_state_id)
      params.append("current_state_id", filter.current_state_id);
    filter.classification_ids?.forEach((id) =>
      params.append("classification_id", id),
    );
    if (filter.priority) params.append("priority", String(filter.priority));
    if (filter.assignee_id) params.append("assignee_id", filter.assignee_id);
    filter.department_ids?.forEach((id) => params.append("department_id", id));
    filter.location_ids?.forEach((id) => params.append("location_id", id));
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.reporter_id) params.append("reporter_id", filter.reporter_id);

    const response = await apiClient.get<PaginatedResponse<Incident>>(
      `/queries?${params.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<IncidentDetail>> => {
    const response = await apiClient.get<ApiResponse<IncidentDetail>>(
      `/queries/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: IncidentUpdateRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.put<ApiResponse<Incident>>(
      `/queries/${id}`,
      data,
    );
    return response.data;
  },

  // State transitions
  transition: async (
    id: string,
    data: IncidentTransitionRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/queries/${id}/transition`,
      data,
    );
    return response.data;
  },

  getAvailableTransitions: async (
    id: string,
  ): Promise<ApiResponse<AvailableTransition[]>> => {
    const response = await apiClient.get<ApiResponse<AvailableTransition[]>>(
      `/queries/${id}/available-transitions`,
    );
    return response.data;
  },

  getHistory: async (id: string): Promise<ApiResponse<TransitionHistory[]>> => {
    const response = await apiClient.get<ApiResponse<TransitionHistory[]>>(
      `/queries/${id}/history`,
    );
    return response.data;
  },

  // Comments
  addComment: async (
    queryId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.post<ApiResponse<IncidentComment>>(
      `/queries/${queryId}/comments`,
      data,
    );
    return response.data;
  },

  listComments: async (
    queryId: string,
  ): Promise<ApiResponse<IncidentComment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentComment[]>>(
      `/queries/${queryId}/comments`,
    );
    return response.data;
  },

  updateComment: async (
    queryId: string,
    commentId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.put<ApiResponse<IncidentComment>>(
      `/queries/${queryId}/comments/${commentId}`,
      data,
    );
    return response.data;
  },

  deleteComment: async (
    queryId: string,
    commentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/queries/${queryId}/comments/${commentId}`,
    );
    return response.data;
  },

  // Attachments
  uploadAttachment: async (
    queryId: string,
    file: File,
  ): Promise<ApiResponse<IncidentAttachment>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<IncidentAttachment>>(
      `/queries/${queryId}/attachments`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  listAttachments: async (
    queryId: string,
  ): Promise<ApiResponse<IncidentAttachment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentAttachment[]>>(
      `/queries/${queryId}/attachments`,
    );
    return response.data;
  },

  deleteAttachment: async (
    queryId: string,
    attachmentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/queries/${queryId}/attachments/${attachmentId}`,
    );
    return response.data;
  },

  // Revision History
  getRevisions: async (
    queryId: string,
    filter: Omit<IncidentRevisionFilter, "incident_id"> = {},
  ): Promise<PaginatedResponse<IncidentRevision>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.action_type) params.append("action_type", filter.action_type);
    if (filter.performed_by_id)
      params.append("performed_by_id", filter.performed_by_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<IncidentRevision>>(
      `/queries/${queryId}/revisions?${params.toString()}`,
    );
    return response.data;
  },

  // Evaluation
  incrementEvaluation: async (id: string): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/queries/${id}/evaluate`,
    );
    return response.data;
  },
};

export const requestApi = {
  create: async (
    data: CreateRequestRequest,
  ): Promise<ApiResponse<Incident>> => {
    // Requests are created as incidents with record_type='request'
    const requestData = {
      ...data,
      record_type: "request",
    };
    const response = await apiClient.post<ApiResponse<Incident>>(
      "/incidents",
      requestData,
    );
    return response.data;
  },

  list: async (
    filter: Omit<IncidentFilter, "record_type"> = {},
  ): Promise<PaginatedResponse<Incident>> => {
    const params = new URLSearchParams();
    params.append("record_type", "request"); // Filter for requests only
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.workflow_id) params.append("workflow_id", filter.workflow_id);
    if (filter.current_state_id)
      params.append("current_state_id", filter.current_state_id);
    filter.classification_ids?.forEach((id) =>
      params.append("classification_id", id),
    );
    if (filter.assignee_id) params.append("assignee_id", filter.assignee_id);
    filter.department_ids?.forEach((id) => params.append("department_id", id));
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<Incident>>(
      `/incidents?${params.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<IncidentDetail>> => {
    const response = await apiClient.get<ApiResponse<IncidentDetail>>(
      `/incidents/${id}`,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: IncidentUpdateRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.put<ApiResponse<Incident>>(
      `/incidents/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${id}`,
    );
    return response.data;
  },
  // State transitions
  transition: async (
    id: string,
    data: IncidentTransitionRequest,
  ): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/incidents/${id}/transition`,
      data,
    );
    return response.data;
  },

  getAvailableTransitions: async (
    id: string,
  ): Promise<ApiResponse<AvailableTransition[]>> => {
    const response = await apiClient.get<ApiResponse<AvailableTransition[]>>(
      `/incidents/${id}/available-transitions`,
    );
    return response.data;
  },

  getHistory: async (id: string): Promise<ApiResponse<TransitionHistory[]>> => {
    const response = await apiClient.get<ApiResponse<TransitionHistory[]>>(
      `/incidents/${id}/history`,
    );
    return response.data;
  },

  // Comments
  addComment: async (
    requestId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.post<ApiResponse<IncidentComment>>(
      `/incidents/${requestId}/comments`,
      data,
    );
    return response.data;
  },

  listComments: async (
    requestId: string,
  ): Promise<ApiResponse<IncidentComment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentComment[]>>(
      `/incidents/${requestId}/comments`,
    );
    return response.data;
  },

  listFeedbacks: async (
    requestId: string,
  ): Promise<ApiResponse<IncidentComment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentComment[]>>(
      `/incidents/${requestId}/feedbacks`,
    );
    return response.data;
  },

  updateComment: async (
    requestId: string,
    commentId: string,
    data: IncidentCommentRequest,
  ): Promise<ApiResponse<IncidentComment>> => {
    const response = await apiClient.put<ApiResponse<IncidentComment>>(
      `/incidents/${requestId}/comments/${commentId}`,
      data,
    );
    return response.data;
  },

  deleteComment: async (
    requestId: string,
    commentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${requestId}/comments/${commentId}`,
    );
    return response.data;
  },

  // Attachments
  uploadAttachment: async (
    requestId: string,
    file: File,
  ): Promise<ApiResponse<IncidentAttachment>> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post<ApiResponse<IncidentAttachment>>(
      `/incidents/${requestId}/attachments`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  listAttachments: async (
    requestId: string,
  ): Promise<ApiResponse<IncidentAttachment[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentAttachment[]>>(
      `/incidents/${requestId}/attachments`,
    );
    return response.data;
  },

  deleteAttachment: async (
    requestId: string,
    attachmentId: string,
  ): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/incidents/${requestId}/attachments/${attachmentId}`,
    );
    return response.data;
  },

  // Revision History
  getRevisions: async (
    requestId: string,
    filter: Omit<IncidentRevisionFilter, "incident_id"> = {},
  ): Promise<PaginatedResponse<IncidentRevision>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.action_type) params.append("action_type", filter.action_type);
    if (filter.performed_by_id)
      params.append("performed_by_id", filter.performed_by_id);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);

    const response = await apiClient.get<PaginatedResponse<IncidentRevision>>(
      `/incidents/${requestId}/revisions?${params.toString()}`,
    );
    return response.data;
  },

  // Evaluation
  incrementEvaluation: async (id: string): Promise<ApiResponse<Incident>> => {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/incidents/${id}/evaluate`,
    );
    return response.data;
  },
};

// Report Builder API
export const reportApi = {
  // Get available data sources with their field definitions
  getDataSources: async (): Promise<ApiResponse<DataSourceDefinition[]>> => {
    const response = await apiClient.get<ApiResponse<DataSourceDefinition[]>>(
      "/admin/reports/data-sources",
    );
    return response.data;
  },

  // Get fields for a specific data source
  getDataSourceFields: async (
    dataSource: ReportDataSource,
  ): Promise<ApiResponse<ReportFieldDefinition[]>> => {
    const response = await apiClient.get<ApiResponse<ReportFieldDefinition[]>>(
      `/admin/reports/data-sources/${dataSource}/fields`,
    );
    return response.data;
  },

  // Execute a report query
  query: async <T = Record<string, unknown>>(
    request: ReportQueryRequest,
  ): Promise<ReportQueryResponse<T>> => {
    const response = await apiClient.post<ReportQueryResponse<T>>(
      "/admin/reports/query",
      request,
    );
    return response.data;
  },

  // Export report to file
  export: async (
    request: ReportExportRequest,
    language: string = "en",
  ): Promise<Blob> => {
    const response = await apiClient.post("/admin/reports/export", request, {
      responseType: "blob",
      headers: {
        "Accept-Language": language,
      },
    });
    return response.data;
  },

  // List all templates (owned + shared + public)
  listTemplates: async (
    dataSource?: ReportDataSource,
  ): Promise<ApiResponse<ReportTemplate[]>> => {
    const params = dataSource ? `?data_source=${dataSource}` : "";
    const response = await apiClient.get<ApiResponse<ReportTemplate[]>>(
      `/admin/reports${params}`,
    );
    return response.data;
  },

  // Get a single template by ID
  getTemplate: async (id: string): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.get<ApiResponse<ReportTemplate>>(
      `/admin/reports/${id}`,
    );
    return response.data;
  },

  // Create a new template
  createTemplate: async (
    data: ReportTemplateCreateRequest,
  ): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.post<ApiResponse<ReportTemplate>>(
      "/admin/reports",
      data,
    );
    return response.data;
  },

  // Update a template
  updateTemplate: async (
    id: string,
    data: ReportTemplateUpdateRequest,
  ): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.put<ApiResponse<ReportTemplate>>(
      `/admin/reports/${id}`,
      data,
    );
    return response.data;
  },

  // Delete a template
  deleteTemplate: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/reports/${id}`,
    );
    return response.data;
  },

  // Duplicate a template
  duplicateTemplate: async (
    id: string,
    newName?: string,
  ): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.post<ApiResponse<ReportTemplate>>(
      `/admin/reports/${id}/duplicate`,
      {
        name: newName,
      },
    );
    return response.data;
  },

  // Share template with users
  shareTemplate: async (
    id: string,
    data: ReportTemplateShareRequest,
  ): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.post<ApiResponse<ReportTemplate>>(
      `/admin/reports/${id}/share`,
      data,
    );
    return response.data;
  },

  // Remove sharing for specific users
  unshareTemplate: async (
    id: string,
    userIds: string[],
  ): Promise<ApiResponse<ReportTemplate>> => {
    const response = await apiClient.post<ApiResponse<ReportTemplate>>(
      `/admin/reports/${id}/unshare`,
      { user_ids: userIds },
    );
    return response.data;
  },
};

// Lookup API
export const lookupApi = {
  // Categories
  listCategories: async (): Promise<ApiResponse<LookupCategory[]>> => {
    const response = await apiClient.get<ApiResponse<LookupCategory[]>>(
      "/admin/lookups/categories",
    );
    return response.data;
  },

  getCategory: async (id: string): Promise<ApiResponse<LookupCategory>> => {
    const response = await apiClient.get<ApiResponse<LookupCategory>>(
      `/admin/lookups/categories/${id}`,
    );
    return response.data;
  },

  createCategory: async (
    data: LookupCategoryCreateRequest,
  ): Promise<ApiResponse<LookupCategory>> => {
    const response = await apiClient.post<ApiResponse<LookupCategory>>(
      "/admin/lookups/categories",
      data,
    );
    return response.data;
  },

  updateCategory: async (
    id: string,
    data: LookupCategoryUpdateRequest,
  ): Promise<ApiResponse<LookupCategory>> => {
    const response = await apiClient.put<ApiResponse<LookupCategory>>(
      `/admin/lookups/categories/${id}`,
      data,
    );
    return response.data;
  },

  deleteCategory: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/lookups/categories/${id}`,
    );
    return response.data;
  },

  // Values
  listValues: async (
    categoryId: string,
  ): Promise<ApiResponse<LookupValue[]>> => {
    const response = await apiClient.get<ApiResponse<LookupValue[]>>(
      `/admin/lookups/categories/${categoryId}/values`,
    );
    return response.data;
  },

  getValue: async (id: string): Promise<ApiResponse<LookupValue>> => {
    const response = await apiClient.get<ApiResponse<LookupValue>>(
      `/admin/lookups/values/${id}`,
    );
    return response.data;
  },

  createValue: async (
    categoryId: string,
    data: LookupValueCreateRequest,
  ): Promise<ApiResponse<LookupValue>> => {
    const response = await apiClient.post<ApiResponse<LookupValue>>(
      `/admin/lookups/categories/${categoryId}/values`,
      data,
    );
    return response.data;
  },

  updateValue: async (
    id: string,
    data: LookupValueUpdateRequest,
  ): Promise<ApiResponse<LookupValue>> => {
    const response = await apiClient.put<ApiResponse<LookupValue>>(
      `/admin/lookups/values/${id}`,
      data,
    );
    return response.data;
  },

  deleteValue: async (id: string): Promise<ApiResponse<null>> => {
    const response = await apiClient.delete<ApiResponse<null>>(
      `/admin/lookups/values/${id}`,
    );
    return response.data;
  },

  // Public - get values by category code (for dropdowns)
  getValuesByCode: async (
    code: string,
  ): Promise<ApiResponse<LookupValue[]>> => {
    const response = await apiClient.get<ApiResponse<LookupValue[]>>(
      `/lookups/${code}`,
    );
    return response.data;
  },
};

export interface CallLogListParams {
  page: number;
  limit: number;
  /** RFC3339 with offset. */
  start_date?: string;
  end_date?: string;
  caller_number?: string;
  dialed_number?: string;
  /** Sent as comma-separated agent_id; needs call-logs:view_all. */
  agent_ids?: string[];
  /** Needs call-logs:view_all. */
  all?: boolean;
  sort_by?: "created_at" | "duration";
  sort_dir?: "asc" | "desc";
}

// Call Log API
export const callLogApi = {
  list: async (params: CallLogListParams): Promise<any> => {
    const query = new URLSearchParams({
      page: String(params.page),
      limit: String(params.limit),
    });
    const optional: Record<string, string | undefined> = {
      start_date: params.start_date,
      end_date: params.end_date,
      caller_number: params.caller_number,
      dialed_number: params.dialed_number,
      agent_id: params.agent_ids?.length
        ? params.agent_ids.join(",")
        : undefined,
      all: params.all ? "true" : undefined,
      sort_by: params.sort_by,
      sort_dir: params.sort_by ? params.sort_dir : undefined,
    };
    Object.entries(optional).forEach(([k, v]) => {
      if (v) query.append(k, v);
    });
    const response = await apiClient.get(
      `/admin/call-logs?${query.toString()}`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<any> => {
    const response = await apiClient.get(`/admin/call-logs/${id}`);
    return response.data;
  },

  create: async (data: {
    user_id: string;
    caller_number: string;
    callee_number: string;
    call_type: "inbound" | "outbound" | "internal";
    start_time: string;
    end_time?: string;
    duration?: number;
    status: "answered" | "missed" | "rejected" | "busy" | "failed";
  }): Promise<any> => {
    const response = await apiClient.post("/admin/call-logs", data);
    return response.data;
  },

  update: async (
    id: string,
    data: Partial<{
      end_time: string;
      duration: number;
      status: string;
    }>,
  ): Promise<any> => {
    const response = await apiClient.put(`/admin/call-logs/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<any> => {
    const response = await apiClient.delete(`/admin/call-logs/${id}`);
    return response.data;
  },
};

// Call Recording access + audit history (AMAX-4664)
//
// Call-log responses no longer carry a recording URL. Every play and every
// download goes through requestAccess, which saves an audit entry server-side
// and returns a short-lived grant URL (no auth header needed, Range-capable).
export type RecordingActivity = "listened" | "downloaded";

export interface RecordingAccessGrant {
  url: string;
  expires_at: string;
}

export interface CallRecordingHistoryEntry {
  id: string;
  call_log_id: string;
  call_uuid: string;
  incident_id?: string;
  incident_number?: string;
  activity: RecordingActivity;
  user_id: string;
  user_name: string;
  username: string;
  user_role: string;
  created_at: string;
}

export interface CallRecordingHistoryParams {
  page?: number;
  limit?: number;
  activity?: RecordingActivity;
  user_id?: string;
  call_log_id?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
}

export interface CallRecordingHistoryResponse {
  success: boolean;
  data: CallRecordingHistoryEntry[];
  counts: { all: number; listened: number; downloaded: number };
  total_items: number;
  total_pages: number;
  page: number;
  limit: number;
}

export const callRecordingApi = {
  requestAccess: async (
    callLogId: string,
    activity: RecordingActivity,
  ): Promise<RecordingAccessGrant> => {
    const response = await apiClient.post<{
      success: boolean;
      data: RecordingAccessGrant;
    }>(`/call-recordings/${callLogId}/access`, { activity });
    return response.data.data;
  },

  getHistory: async (
    params: CallRecordingHistoryParams = {},
  ): Promise<CallRecordingHistoryResponse> => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        query.append(key, String(value));
      }
    });
    const response = await apiClient.get<CallRecordingHistoryResponse>(
      `/admin/call-recordings/history?${query.toString()}`,
    );
    return response.data;
  },
};

export const requestRecordingAccess = callRecordingApi.requestAccess;
export const getCallRecordingHistory = callRecordingApi.getHistory;

// Email API
export const emailApi = {
  list: async (filter: EmailFilter = {}): Promise<PaginatedResponse<Email>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.status) params.append("status", filter.status);
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.sent_by) params.append("sent_by", filter.sent_by);
    if (filter.is_starred !== undefined)
      params.append("is_starred", String(filter.is_starred));
    if (filter.category) params.append("category", filter.category);
    if (filter.direction) params.append("direction", filter.direction);
    if (filter.is_read !== undefined)
      params.append("is_read", String(filter.is_read));
    if (filter.received_by)
      params.append("received_by", String(filter.received_by));
    if (filter.is_draft !== undefined)
      params.append("is_draft", String(filter.is_draft));

    // Determine endpoint based on channel if needed, but here we use the one provided by user
    const response = await apiClient.get<PaginatedResponse<Email>>(
      `/notifications?${params.toString()}`,
    );
    return response.data;
  },

  send: async (data: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
    attachments?: File[];
    language?: string;
    variables?: Record<string, any>;
    templateCode?: string;
  }): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append("channel", "email");
    formData.append("language", data.language || "en");
    formData.append("to", data.to);
    formData.append("subject", data.subject);
    formData.append("body", data.body);
    formData.append("htmlBody", data.body); // Send as HTML body

    if (data.cc) {
      formData.append("cc", data.cc);
    }

    if (data.bcc) {
      formData.append("bcc", data.bcc);
    }

    if (data.variables) {
      formData.append("variables", JSON.stringify(data.variables));
    }

    if (data.templateCode) {
      formData.append("templateCode", data.templateCode);
    }

    if (data.attachments) {
      data.attachments.forEach((file) => {
        formData.append("attachments", file);
      });
    }

    const response = await apiClient.post<ApiResponse<any>>(
      "/notifications/send",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data;
  },

  // Save a new draft — POST /notifications/drafts with JSON body
  saveDraft: async (data: {
    to?: string;
    subject?: string;
    body?: string;
    cc?: string;
    bcc?: string;
    language?: string;
    attachments?: File[];
  }): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append("channel", "email");
    formData.append("language", data.language || "en");

    if (data.to) {
      const recipients = data.to
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      recipients.forEach((r) => formData.append("to[]", r));
    }
    if (data.subject) formData.append("subject", data.subject);
    if (data.body) {
      formData.append("body", data.body);
      formData.append("htmlBody", data.body);
    }
    if (data.cc) {
      const cc = data.cc
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      cc.forEach((r) => formData.append("cc[]", r));
    }
    if (data.bcc) {
      const bcc = data.bcc
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      bcc.forEach((r) => formData.append("bcc[]", r));
    }

    if (data.attachments) {
      data.attachments.forEach((file) => {
        formData.append("attachments", file);
      });
    }

    const response = await apiClient.post<ApiResponse<any>>(
      "/notifications/drafts",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data;
  },

  // Update an existing draft — PUT /notifications/drafts/:id
  updateDraft: async (
    id: string,
    data: {
      to?: string;
      subject?: string;
      body?: string;
      cc?: string;
      bcc?: string;
      language?: string;
      attachments?: File[];
    },
  ): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append("channel", "email");
    formData.append("language", data.language || "en");

    if (data.to) {
      const recipients = data.to
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      recipients.forEach((r) => formData.append("to[]", r));
    }
    if (data.subject) formData.append("subject", data.subject);
    if (data.body) {
      formData.append("body", data.body);
      formData.append("htmlBody", data.body);
    }
    if (data.cc) {
      const cc = data.cc
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      cc.forEach((r) => formData.append("cc[]", r));
    }
    if (data.bcc) {
      const bcc = data.bcc
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      bcc.forEach((r) => formData.append("bcc[]", r));
    }

    if (data.attachments) {
      data.attachments.forEach((file) => {
        formData.append("attachments", file);
      });
    }

    const response = await apiClient.put<ApiResponse<any>>(
      `/notifications/drafts/${id}`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data;
  },

  // Send a saved draft — POST /notifications/drafts/:id/send
  sendDraft: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      `/notifications/drafts/${id}/send`,
    );
    return response.data;
  },

  markAsRead: async (
    id: string,
    is_read: boolean = true,
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.patch<ApiResponse<any>>(
      `/notifications/${id}/read`,
      { is_read },
    );
    return response.data;
  },

  star: async (id: string, is_starred: boolean): Promise<ApiResponse<any>> => {
    const response = await apiClient.patch<ApiResponse<any>>(
      `/notifications/${id}/star`,
      {
        is_starred,
      },
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/notifications/${id}`,
    );
    return response.data;
  },

  hardDelete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/notifications/${id}/permanent`,
    );
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Email>> => {
    const response = await apiClient.get<ApiResponse<Email>>(
      `/notifications/${id}`,
    );
    return response.data;
  },

  attachmentById: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.get<ApiResponse<any>>(
      `/attachments/${id}`,
      { responseType: "blob" },
    );
    return response.data;
  },
};

// SMS API
export const smsApi = {
  list: async (filter: SMSFilter = {}): Promise<PaginatedResponse<SMS>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.status) params.append("status", filter.status);
    if (filter.sent_by) params.append("sent_by", filter.sent_by);
    if (filter.category) params.append("category", filter.category);
    if (filter.direction) params.append("direction", filter.direction);
    if (filter.received_by) params.append("received_by", filter.received_by);
    if (filter.is_read !== undefined)
      params.append("is_read", String(filter.is_read));

    // Set channel to sms
    params.append("channel", "sms");

    const response = await apiClient.get<PaginatedResponse<SMS>>(
      `/notifications?${params.toString()}`,
    );
    return response.data;
  },

  send: async (data: {
    to: string; // Phone number
    body: string;
    language?: string;
  }): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      "/notifications/send",
      {
        channel: "sms",
        language: data.language || "en",
        to: [data.to], // Convert to array
        subject: "", // SMS doesn't need subject
        body: data.body,
      },
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/notifications/${id}`,
    );
    return response.data;
  },
  hardDelete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete<ApiResponse<any>>(
      `/notifications/${id}/permanent`,
    );
    return response.data;
  },
  getCount: async (
    channel: string,
    userId: string,
  ): Promise<ApiResponse<any>> => {
    const params = new URLSearchParams();
    params.append("channel", channel);
    params.append("user_id", userId);
    const response = await apiClient.get<ApiResponse<any>>(
      `/notifications/stats?${params.toString()}`,
    );
    return response.data;
  },
};

export const notificationTrackApi = {
  list: async (
    filter: NotificationFilter = {},
  ): Promise<PaginatedResponse<Email>> => {
    const params = new URLSearchParams();
    if (filter.page) params.append("page", String(filter.page));
    if (filter.limit) params.append("limit", String(filter.limit));
    if (filter.search) params.append("search", filter.search);
    if (filter.start_date) params.append("start_date", filter.start_date);
    if (filter.end_date) params.append("end_date", filter.end_date);
    if (filter.status) params.append("status", filter.status);
    if (filter.channel) params.append("channel", filter.channel);
    if (filter.sent_by) params.append("sent_by", filter.sent_by);
    if (filter.is_starred !== undefined)
      params.append("is_starred", String(filter.is_starred));
    if (filter.category) params.append("category", filter.category);
    if (filter.direction) params.append("direction", filter.direction);
    if (filter.is_read !== undefined)
      params.append("is_read", String(filter.is_read));
    if (filter.received_by)
      params.append("received_by", String(filter.received_by));
    if (filter.is_draft !== undefined)
      params.append("is_draft", String(filter.is_draft));
    if (filter.recipient) {
      params.append("recipient", String(filter.recipient));
    }

    const response = await apiClient.get<PaginatedResponse<Email>>(
      `/admin/notification-monitoring?${params.toString()}`,
    );
    return response.data;
  },
  getById: async (id: string): Promise<ApiResponse<Email>> => {
    const response = await apiClient.get<ApiResponse<Email>>(
      `/admin/notification-monitoring/${id}`,
    );
    return response.data;
  },
};

// Incident Merge API
export const incidentMergeApi = {
  canMerge: async (
    workflowId?: string,
  ): Promise<ApiResponse<CanMergeResponse>> => {
    const params = workflowId ? `?workflow_id=${workflowId}` : "";
    const response = await apiClient.get<ApiResponse<CanMergeResponse>>(
      `/incidents/merge/can-merge${params}`,
    );
    return response.data;
  },

  validateMerge: async (
    incidentIds: string[],
  ): Promise<ApiResponse<IncidentMergeValidationResponse>> => {
    const response = await apiClient.post<
      ApiResponse<IncidentMergeValidationResponse>
    >("/incidents/merge/validate", {
      incident_ids: incidentIds,
    });
    return response.data;
  },

  mergeIncidents: async (
    data: IncidentMergeRequestType,
  ): Promise<ApiResponse<IncidentMergeResponse>> => {
    const response = await apiClient.post<ApiResponse<IncidentMergeResponse>>(
      "/incidents/merge",
      data,
    );
    return response.data;
  },

  unmergeIncident: async (
    data: IncidentUnmergeRequest,
  ): Promise<ApiResponse<IncidentUnmergeResponse>> => {
    const response = await apiClient.post<ApiResponse<IncidentUnmergeResponse>>(
      "/incidents/merge/unmerge",
      data,
    );
    return response.data;
  },

  bulkUnmergeIncidents: async (
    data: IncidentBulkUnmergeRequest,
  ): Promise<ApiResponse<IncidentBulkUnmergeResponse>> => {
    const response = await apiClient.post<
      ApiResponse<IncidentBulkUnmergeResponse>
    >("/incidents/merge/bulk-unmerge", data);
    return response.data;
  },

  getMergedIncidents: async (
    masterIncidentId: string,
  ): Promise<ApiResponse<Incident[]>> => {
    const response = await apiClient.get<ApiResponse<Incident[]>>(
      `/incidents/merge/${masterIncidentId}/merged`,
    );
    return response.data;
  },
};

export const escalationApi = {
  list: async (): Promise<ApiResponse<any[]>> => {
    const response = await apiClient.get<ApiResponse<any[]>>(
      "/admin/escalation-groups",
    );
    return response.data;
  },
  create: async (data: CreateEscalationRequest): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      "/admin/escalation-groups",
      data,
    );
    return response.data;
  },
  update: async (id: string, data: any): Promise<ApiResponse<any>> => {
    const response = await apiClient.put<ApiResponse<any>>(
      `/admin/escalation-groups/${id}`,
      data,
    );
    return response.data;
  },
  delete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete(`/admin/escalation-groups/${id}`);
    return response.data;
  },
};

export const escalationPolicyApi = {
  list: async (): Promise<ApiResponse<EscalationPolicy[]>> => {
    const response = await apiClient.get<ApiResponse<EscalationPolicy[]>>(
      "/admin/escalation-policies",
    );
    return response.data;
  },
  getById: async (id: string): Promise<ApiResponse<EscalationPolicy>> => {
    const response = await apiClient.get<ApiResponse<EscalationPolicy>>(
      `/admin/escalation-policies/${id}`,
    );
    return response.data;
  },
  create: async (
    data: CreateEscalationPolicyRequest,
  ): Promise<ApiResponse<EscalationPolicy>> => {
    const response = await apiClient.post<ApiResponse<EscalationPolicy>>(
      "/admin/escalation-policies",
      data,
    );
    return response.data;
  },
  update: async (
    id: string,
    data: UpdateEscalationPolicyRequest,
  ): Promise<ApiResponse<EscalationPolicy>> => {
    const response = await apiClient.put<ApiResponse<EscalationPolicy>>(
      `/admin/escalation-policies/${id}`,
      data,
    );
    return response.data;
  },
  delete: async (id: string): Promise<ApiResponse<any>> => {
    const response = await apiClient.delete(`/admin/escalation-policies/${id}`);
    return response.data;
  },
  resolveUsers: async (
    data: ResolveUsersRequest,
  ): Promise<ApiResponse<User[]>> => {
    const response = await apiClient.post<ApiResponse<User[]>>(
      "/admin/escalation-policies/resolve-users",
      data,
    );
    return response.data;
  },
  updateTargetExcludedUsers: async (
    policyId: string,
    targetId: string,
    excludedUserIds: string[],
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.put<ApiResponse<any>>(
      `/admin/escalation-policies/${policyId}/targets/${targetId}/excluded-users`,
      { excluded_user_ids: excludedUserIds },
    );
    return response.data;
  },
};

export const callerFeedbackApi = {
  create: async (data: CallerFeedBackRequest): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      "/caller-sentiments",
      data,
    );
    return response.data;
  },
  get: async ({
    callee_id,
    caller_id,
  }: {
    callee_id: string;
    caller_id: string;
  }): Promise<ApiResponse<DataSourceDefinition[]>> => {
    const response = await apiClient.get<ApiResponse<DataSourceDefinition[]>>(
      `/caller-sentiments/${callee_id}/${caller_id}`,
    );
    return response.data;
  },
};

// Rejection Log API
export const rejectionLogApi = {
  getByIncident: async (
    incidentId: string,
  ): Promise<ApiResponse<IncidentRejectionLog[]>> => {
    const response = await apiClient.get<ApiResponse<IncidentRejectionLog[]>>(
      `/incidents/${incidentId}/rejection-logs`,
    );
    return response.data;
  },

  list: async (params?: {
    page?: number;
    limit?: number;
    record_type?: string;
    sla_status?: string;
    incident_id?: string;
    rejected_by_id?: string;
    department_id?: string;
    classification_id?: string;
    start_date?: string;
    end_date?: string;
  }): Promise<RejectionLogListResponse> => {
    const response = await apiClient.get<RejectionLogListResponse>(
      "/admin/rejection-logs",
      {
        params,
      },
    );
    return response.data;
  },
};

export const aiQualityApi = {
  list: async (): Promise<ApiResponse<AIQualityFeedback[]>> => {
    const response =
      await apiClient.get<ApiResponse<AIQualityFeedback[]>>("/ai-quality");
    return response.data;
  },

  getByIncident: async (
    incidentId: string,
  ): Promise<ApiResponse<AIQualityFeedback>> => {
    const response = await apiClient.get<ApiResponse<AIQualityFeedback>>(
      `/incidents/${incidentId}/ai-quality`,
    );
    return response.data;
  },
};

export const SmsLinkApi = {
  validate: async (
    id: string,
    signed_token: string,
    last6digits: string,
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.get<ApiResponse<any>>(
      `/ivr/incident/sms-link/${id}`,
      {
        params: {
          signed_token,
          last6digits,
        },
      },
    );
    return response.data;
  },
};

// Public: report link sent in the Normal Closure SMS/Email — verifies the
// signed token + last 6 digits of the citizen's mobile number, and returns
// the citizen-facing incident report as a PDF blob.
export const CitizenReportApi = {
  verifyAndFetch: async (
    id: string,
    signed_token: string,
    last6digits: string,
    lang?: string,
  ): Promise<Blob> => {
    const response = await apiClient.post(
      `/ivr/incident/report/${id}/verify`,
      { signed_token, last6digits, ...(lang ? { lang } : {}) },
      { responseType: "blob" },
    );
    return response.data;
  },
};

export const commentTemplateApi = {
  listByTransition: async (
    workflowTransitionId: string,
  ): Promise<ApiResponse<any[]>> => {
    const response = await apiClient.get<ApiResponse<any[]>>(
      `/admin/comment-templates/workflow-transition/${workflowTransitionId}`,
    );
    return response.data;
  },

  create: async (data: {
    comment_text: string;
    workflow_transition_id: string;
  }): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      `/admin/comment-templates`,
      data,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: { comment_text?: string; is_active?: boolean },
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.put<ApiResponse<any>>(
      `/admin/comment-templates/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<unknown>> => {
    const response = await apiClient.delete<ApiResponse<unknown>>(
      `/admin/comment-templates/${id}`,
    );
    return response.data;
  },
};

export const feedbackTemplateApi = {
  listByTransition: async (
    workflowTransitionId: string,
  ): Promise<ApiResponse<any[]>> => {
    const response = await apiClient.get<ApiResponse<any[]>>(
      `/admin/feedback-templates/workflow-transition/${workflowTransitionId}`,
    );
    return response.data;
  },

  create: async (data: {
    feedback_text: string;
    workflow_transition_id: string;
  }): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      `/admin/feedback-templates`,
      data,
    );
    return response.data;
  },

  update: async (
    id: string,
    data: { feedback_text?: string; is_active?: boolean },
  ): Promise<ApiResponse<any>> => {
    const response = await apiClient.put<ApiResponse<any>>(
      `/admin/feedback-templates/${id}`,
      data,
    );
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<unknown>> => {
    const response = await apiClient.delete<ApiResponse<unknown>>(
      `/admin/feedback-templates/${id}`,
    );
    return response.data;
  },
};

export const notificationTemplateApi = {
  list: async (params?: NotificationTemplateFilters): Promise<any> => {
    const response = await apiClient.get<any>("/admin/notification-templates", {
      params,
    });

    return response.data;
  },

  getAvailableVariables: async (): Promise<
    ApiResponse<{ data: Record<string, string[]>; syntax: string }>
  > => {
    const response = await apiClient.get<
      ApiResponse<{ data: Record<string, string[]>; syntax: string }>
    >("/admin/notification-templates/available-variables");

    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<NotificationTemplate>> => {
    const response = await apiClient.get<ApiResponse<NotificationTemplate>>(
      `/admin/notification-templates/${id}`,
    );

    return response.data;
  },

  create: async (
    payload: NotificationTemplateCreatePayload,
  ): Promise<ApiResponse<NotificationTemplate>> => {
    const response = await apiClient.post<ApiResponse<NotificationTemplate>>(
      "/admin/notification-templates",
      payload,
    );

    return response.data;
  },

  update: async (
    id: string,
    payload: NotificationTemplateCreatePayload,
  ): Promise<ApiResponse<NotificationTemplate>> => {
    const response = await apiClient.put<ApiResponse<NotificationTemplate>>(
      `/admin/notification-templates/${id}`,
      payload,
    );

    return response.data;
  },

  toggleStatus: async (
    id: string,
    is_active: boolean,
  ): Promise<ApiResponse<NotificationTemplate>> => {
    const response = await apiClient.patch<ApiResponse<NotificationTemplate>>(
      `/admin/notification-templates/${id}/toggle`,
      undefined,
      {
        params: {
          is_active,
        },
      },
    );

    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<unknown>> => {
    const response = await apiClient.delete<ApiResponse<unknown>>(
      `/admin/notification-templates/${id}`,
    );

    return response.data;
  },

  sendTest: async (data: {
    channel: "email" | "sms";
    templateCode: string;
    to: string;
    language?: string;
  }): Promise<
    ApiResponse<{ id: string; status: string; provider: string }>
  > => {
    const response = await apiClient.post<
      ApiResponse<{ id: string; status: string; provider: string }>
    >("/notifications/send", {
      channel: data.channel,
      templateCode: data.templateCode,
      language: data.language ?? "en",
      to: [data.to],
      subject: "",
      body: "",
    });

    return response.data;
  },
};
export interface IdentifyLocationRequest {
  x: number;
  y: number;
}

export const gisLocationApi = {
  identifyLocation: async (
    payload: IdentifyLocationRequest,
  ): Promise<ApiResponse<unknown>> => {
    const response = await apiClient.post<ApiResponse<unknown>>(
      "/gis/identify",
      payload,
    );

    return response.data;
  },
};

export const extensionApi = {
  list: async (): Promise<
    ApiResponse<{ extension: string; status: string }[]>
  > => {
    const response =
      await apiClient.get<ApiResponse<{ extension: string; status: string }[]>>(
        "/extensions",
      );
    return response.data;
  },
  assign: async (payload: {
    user_id?: string;
    extension: string;
  }): Promise<ApiResponse<any>> => {
    const response = await apiClient.post<ApiResponse<any>>(
      "/extensions/assign",
      payload,
    );
    return response.data;
  },
};
