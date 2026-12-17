// Incident drafts: owner-only saved Create Incident forms, not incidents.
// Publishing posts the form to /incidents with `draft_id`, which removes the draft.
import { apiClient } from "./client";
import type {
  ApiResponse,
  IncidentCreateRequest,
  PaginatedResponse,
} from "../types";

/** "x of y required fields", as worked out by the form on save. */
export interface IncidentDraftCompletion {
  filled: number;
  required: number;
  /** Labels of the required fields that are still empty. */
  missing: string[];
}

export interface IncidentDraftAttachment {
  id: string;
  draft_id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  url: string;
  created_at: string;
}

export interface IncidentDraft {
  id: string;
  draft_number: string;
  record_type: string;
  version: number;
  /** The Create Incident body as the form would send it. */
  data: IncidentCreateRequest;
  completion: IncidentDraftCompletion;
  attachments: IncidentDraftAttachment[];
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  /** Set only within the expiry warning window. */
  days_to_expiry: number | null;
}

export interface IncidentDraftListItem {
  id: string;
  draft_number: string;
  record_type: string;
  classification_id: string | null;
  classification_name: string;
  classification_name_ar: string;
  location_id: string | null;
  location_name: string;
  location_name_ar: string;
  caller_name: string;
  /** Masked, e.g. "*********567". */
  caller_phone: string;
  completion: IncidentDraftCompletion;
  version: number;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  days_to_expiry: number | null;
}

export interface IncidentDraftSaveRequest {
  data: IncidentCreateRequest;
  completion: IncidentDraftCompletion;
  /** Required on update; a stale version gets 409. */
  version?: number;
  /** Makes the first save safe against double clicks. */
  client_request_id?: string;
}

export interface IncidentDraftFilter {
  search?: string;
  classification_id?: string;
  sort?: "updated_desc" | "updated_asc";
  page?: number;
  limit?: number;
}

export interface IncidentDraftSettings {
  ttl_days: number;
  expiry_warn_days: number;
  autosave_seconds: number;
}

export const DEFAULT_DRAFT_SETTINGS: IncidentDraftSettings = {
  ttl_days: 30,
  expiry_warn_days: 7,
  autosave_seconds: 60,
};

export const INCIDENT_DRAFTS_QUERY_KEY = ["incident-drafts"] as const;
export const INCIDENT_DRAFT_COUNT_QUERY_KEY = [
  "incident-drafts",
  "count",
] as const;

const BASE = "/incident-drafts";

export const incidentDraftApi = {
  list: async (
    filter: IncidentDraftFilter = {},
  ): Promise<PaginatedResponse<IncidentDraftListItem>> => {
    const params: Record<string, string | number> = {};
    if (filter.search?.trim()) params.search = filter.search.trim();
    if (filter.classification_id)
      params.classification_id = filter.classification_id;
    if (filter.sort) params.sort = filter.sort;
    if (filter.page) params.page = filter.page;
    if (filter.limit) params.limit = filter.limit;
    const response = await apiClient.get<
      PaginatedResponse<IncidentDraftListItem>
    >(BASE, { params });
    return response.data;
  },

  count: async (): Promise<number> => {
    const response = await apiClient.get<ApiResponse<{ count: number }>>(
      `${BASE}/count`,
    );
    return response.data.data?.count ?? 0;
  },

  settings: async (): Promise<IncidentDraftSettings> => {
    const response = await apiClient.get<ApiResponse<IncidentDraftSettings>>(
      `${BASE}/settings`,
    );
    return response.data.data ?? DEFAULT_DRAFT_SETTINGS;
  },

  get: async (id: string): Promise<IncidentDraft> => {
    const response = await apiClient.get<ApiResponse<IncidentDraft>>(
      `${BASE}/${id}`,
    );
    return response.data.data!;
  },

  create: async (body: IncidentDraftSaveRequest): Promise<IncidentDraft> => {
    const response = await apiClient.post<ApiResponse<IncidentDraft>>(
      BASE,
      body,
    );
    return response.data.data!;
  },

  update: async (
    id: string,
    body: IncidentDraftSaveRequest,
  ): Promise<IncidentDraft> => {
    const response = await apiClient.put<ApiResponse<IncidentDraft>>(
      `${BASE}/${id}`,
      body,
    );
    return response.data.data!;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}`);
  },

  uploadAttachment: async (
    id: string,
    file: File,
  ): Promise<IncidentDraftAttachment> => {
    const form = new FormData();
    form.append("file", file);
    const response = await apiClient.post<ApiResponse<IncidentDraftAttachment>>(
      `${BASE}/${id}/attachments`,
      form,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data.data!;
  },

  deleteAttachment: async (id: string, attachmentId: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}/attachments/${attachmentId}`);
  },

  /** Downloads an attachment (needs the auth header, so no plain link). */
  downloadAttachment: async (att: IncidentDraftAttachment): Promise<Blob> => {
    const response = await apiClient.get(
      `${BASE}/${att.draft_id}/attachments/${att.id}`,
      { responseType: "blob" },
    );
    return response.data as Blob;
  },
};

// Admin draft settings; unset values fall back to server env defaults.

const CONFIG_MODULE = "incidents";
const CONFIG_NAME = "draft_settings";
export const INCIDENT_DRAFT_CONFIG_QUERY_KEY = [
  "configs",
  CONFIG_MODULE,
  CONFIG_NAME,
] as const;

export interface IncidentDraftConfigRow {
  id: string;
  version: number;
  value: Partial<IncidentDraftSettings>;
}

export const incidentDraftConfigApi = {
  /** The stored row, or null when admins have not changed anything yet. */
  getRow: async (): Promise<IncidentDraftConfigRow | null> => {
    try {
      const response = await apiClient.get<ApiResponse<IncidentDraftConfigRow>>(
        `/admin/configs/${CONFIG_MODULE}/${CONFIG_NAME}`,
      );
      return response.data.data ?? null;
    } catch (err: any) {
      if (err?.response?.status === 404) return null;
      throw err;
    }
  },

  save: async (
    existing: IncidentDraftConfigRow | null,
    value: IncidentDraftSettings,
  ): Promise<void> => {
    if (existing?.id) {
      await apiClient.put(`/admin/configs/${existing.id}`, { value });
      return;
    }
    await apiClient.post("/admin/configs", {
      module: CONFIG_MODULE,
      name: CONFIG_NAME,
      value,
      value_type: "json",
      visibility: "admin",
      description:
        "Incident drafts: days before an unsaved draft is deleted, expiry warning window, auto-save interval",
    });
  },
};
