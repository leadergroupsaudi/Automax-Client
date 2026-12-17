import client from "./client";
import type { ApiResponse } from "../types";
import { BLOCKED_EXTENSIONS } from "../utils/attachmentPolicy";

export type AttachmentAudience = "citizen" | "internal";

export interface AttachmentExtension {
  name: string;
  active: boolean;
}

export interface AttachmentFileType {
  type: string;
  enabled: boolean;
  extensions: AttachmentExtension[];
}

export interface AttachmentAudienceConfig {
  enabled: boolean;
  file_types: AttachmentFileType[];
  max_file_size_mb: number;
  max_files_per_upload: number;
}

export type AttachmentConfigValue = Record<
  AttachmentAudience,
  AttachmentAudienceConfig
>;

export interface AttachmentConfig {
  id: string;
  value: AttachmentConfigValue;
}

export const ATTACHMENT_CONFIG_QUERY_KEY = ["configs", "attachment_config"];

// Fills in missing/null fields so the rest of the app can rely on the shape.
const normalizeAudience = (
  config?: Partial<AttachmentAudienceConfig> | null,
): AttachmentAudienceConfig => ({
  enabled: config?.enabled ?? false,
  max_file_size_mb: config?.max_file_size_mb ?? 0,
  max_files_per_upload: config?.max_files_per_upload ?? 0,
  file_types: (config?.file_types ?? [])
    .filter((type) => typeof type?.type === "string")
    .map((type) => ({
      type: type.type,
      enabled: type.enabled ?? false,
      // Blocked types are never offered, even if the backend lists them.
      extensions: (type.extensions ?? [])
        .filter(
          (ext) =>
            typeof ext?.name === "string" &&
            !BLOCKED_EXTENSIONS.includes(ext.name.toLowerCase()),
        )
        .map((ext) => ({
          name: ext.name,
          active: ext.active ?? false,
        })),
    })),
});

const MODULE = "setting";
const NAME = "attachment_config";

const isNotFound = (err: unknown) =>
  (err as { response?: { status?: number } })?.response?.status === 404;

const ext = (names: string[], active: boolean): AttachmentExtension[] =>
  names.map((name) => ({ name, active }));

// Basic policy the config is created with when it doesn't exist yet: images
// and common documents on, everything else listed but off.
const basicFileTypes = (): AttachmentFileType[] => [
  {
    type: "image",
    enabled: true,
    extensions: ext(["jpg", "jpeg", "png"], true),
  },
  {
    type: "document",
    enabled: true,
    extensions: [...ext(["pdf", "doc", "docx"], true), ...ext(["txt"], false)],
  },
  {
    type: "spreadsheet",
    enabled: false,
    extensions: ext(["xls", "xlsx", "csv"], false),
  },
  {
    type: "presentation",
    enabled: false,
    extensions: ext(["ppt", "pptx"], false),
  },
  { type: "audio", enabled: false, extensions: ext(["mp3", "wav"], false) },
  { type: "video", enabled: false, extensions: ext(["mp4", "mov"], false) },
  { type: "archive", enabled: false, extensions: ext(["zip"], false) },
];

export const BASIC_ATTACHMENT_CONFIG: AttachmentConfigValue = {
  citizen: {
    enabled: true,
    file_types: basicFileTypes(),
    max_file_size_mb: 20,
    max_files_per_upload: 5,
  },
  internal: {
    enabled: true,
    file_types: basicFileTypes(),
    max_file_size_mb: 5,
    max_files_per_upload: 5,
  },
};

// Null when the row doesn't exist yet.
const fetchConfig = async (): Promise<AttachmentConfig | null> => {
  try {
    const response = await client.get<ApiResponse<AttachmentConfig>>(
      `/admin/configs/${MODULE}/${NAME}`,
    );
    const config = response.data.data;
    if (!config?.id) return null;
    return {
      id: config.id,
      value: {
        citizen: normalizeAudience(config.value?.citizen),
        internal: normalizeAudience(config.value?.internal),
      },
    };
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
};

// Shared so two mounts don't both POST the row.
let creating: Promise<AttachmentConfig | null> | null = null;
const createBasicConfig = () => {
  creating ??= (async () => {
    try {
      await client.post("/admin/configs", {
        module: MODULE,
        name: NAME,
        value: BASIC_ATTACHMENT_CONFIG,
        value_type: "json",
        visibility: "public",
        description: "Attachment limits and allowed file types",
      });
    } catch (err) {
      // Created elsewhere meanwhile: use that row.
      const existing = await fetchConfig().catch(() => null);
      if (existing) return existing;
      throw err;
    }
    return fetchConfig();
  })().finally(() => {
    creating = null;
  });
  return creating;
};

export const attachmentConfigApi = {
  get: fetchConfig,

  /** Admin read: creates the row with the basic policy when it is missing. */
  getOrCreate: async (): Promise<AttachmentConfig | null> =>
    (await fetchConfig()) ?? createBasicConfig(),

  update: async (id: string, value: AttachmentConfigValue) => {
    const response = await client.put<ApiResponse<AttachmentConfig>>(
      `/admin/configs/${id}`,
      { value },
    );
    return response.data;
  },
};
