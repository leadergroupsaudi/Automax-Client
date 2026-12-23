import React, { useMemo, useRef, useState } from "react";
import { AutoComplaintToggle } from "@/components/settings/AutoComplaintToggle";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { settingsApi } from "../../api/settings";
import {
  ATTACHMENT_CONFIG_QUERY_KEY,
  attachmentConfigApi,
  type AttachmentConfigValue,
} from "../../api/attachmentConfig";
import type { Settings } from "../../types";
import { useTranslation } from "react-i18next";
import { supportedLanguages } from "../../i18n";
import {
  Save,
  Settings as SettingsIcon,
  Image,
  FileText,
  Globe,
  Mail,
  Phone,
  ToggleLeft,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { AttachmentConfigCard } from "@/components/settings/AttachmentConfigCard";
import { BrandingImageUpload } from "@/components/settings/BrandingImageUpload";
import { brandingAttachment } from "@/utils/publicUrl";
import { UnsavedChangesDialog } from "@/components/common/UnsavedChangesDialog";
import { useUnsavedChangesPrompt } from "@/hooks/useUnsavedChangesPrompt";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { getActiveExtensions } from "@/utils/attachmentPolicy";
import {
  MAP_CONFIG_QUERY_KEY,
  mapConfigApi,
  parseMapCenter,
  parseMapConfig,
  type MapDefaultCenter,
} from "@/api/mapConfig";
import {
  MapConfigCard,
  type MapCenterDraft,
} from "@/components/settings/MapConfigCard";
import { IncidentDraftConfigCard } from "@/components/settings/IncidentDraftConfigCard";
import { ThemeConfigCard } from "@/components/settings/ThemeConfigCard";
import { ConfigCardActions } from "@/components/settings/ConfigCardActions";

const SETTINGS_QUERY_KEY = ["settings"];
const MAP_CONFIG_ADMIN_QUERY_KEY = [...MAP_CONFIG_QUERY_KEY, "admin"];

const toMapCenterDraft = (center: MapDefaultCenter | null): MapCenterDraft => {
  return center
    ? {
        latitude: String(center.latitude),
        longitude: String(center.longitude),
        zoom: String(center.zoom),
      }
    : { latitude: "", longitude: "", zoom: "" };
};

// Validated center from the form, or null if latitude/longitude/zoom are invalid.
const fromMapCenterDraft = (draft: MapCenterDraft): MapDefaultCenter | null => {
  const num = /^-?\d+(\.\d+)?$/;
  if (!num.test(draft.latitude.trim()) || !num.test(draft.longitude.trim())) {
    return null;
  }
  const zoomText = draft.zoom.trim();
  if (zoomText) {
    const zoom = Number(zoomText);
    if (!Number.isInteger(zoom) || zoom < 1 || zoom > 20) return null;
  }
  return parseMapCenter({
    latitude: draft.latitude.trim(),
    longitude: draft.longitude.trim(),
    zoom: zoomText || undefined,
  });
};

// Editable subset of the settings, with defaults for missing values.
const toSettingsForm = (data?: Settings) => ({
  app_name: data?.app_name || "",
  app_tagline: data?.app_tagline || "",
  app_description: data?.app_description || "",
  logo_url: data?.logo_url || "",
  logo_small_url: data?.logo_small_url || "",
  favicon_url: data?.favicon_url || "",
  logo_alt_text: data?.logo_alt_text || "",
  copyright_text: data?.copyright_text || "",
  contact_email: data?.contact_email || "",
  contact_phone: data?.contact_phone || "",
  feature1_title: data?.feature1_title || "",
  feature1_description: data?.feature1_description || "",
  feature2_title: data?.feature2_title || "",
  feature2_description: data?.feature2_description || "",
  feature3_title: data?.feature3_title || "",
  feature3_description: data?.feature3_description || "",
  date_format: data?.date_format || "",
  time_format: data?.time_format || "",
  default_language: data?.default_language || "",
  show_evaluate_button: data?.show_evaluate_button ?? false,
  error_log_retention_value: data?.error_log_retention_value ?? 12,
  error_log_retention_unit: (data?.error_log_retention_unit ?? "months") as
    | "days"
    | "months",
  auth_setting: {
    totp_enabled: data?.auth_setting?.totp_enabled ?? false,
    show_forgot_password: data?.auth_setting?.show_forgot_password ?? true,
  },
});

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const hasValidAttachmentLimits = (value: AttachmentConfigValue) =>
  Object.values(value).every(
    (audience) =>
      audience.max_file_size_mb >= 1 && audience.max_files_per_upload >= 1,
  );

// "Select None" for a user group means nobody in it can upload attachments.
// Returns "citizen", "internal" or "both" when that happens, else null.
const getGroupWithNoFileTypes = (value: AttachmentConfigValue) => {
  const citizenNone = getActiveExtensions(value.citizen).length === 0;
  const internalNone = getActiveExtensions(value.internal).length === 0;
  if (citizenNone && internalNone) return "both";
  if (citizenNone) return "citizen";
  if (internalNone) return "internal";
  return null;
};

type NoFileTypesGroup = NonNullable<ReturnType<typeof getGroupWithNoFileTypes>>;

// English fallbacks for the "no file types allowed" prompt.
const NO_FILE_TYPES_TEXT: Record<
  NoFileTypesGroup,
  { title: string; message: string }
> = {
  citizen: {
    title: "Turn off citizen attachments?",
    message:
      "No file types will be allowed. Citizens will not be able to upload attachments in the chatbot or portal. Files already uploaded are not affected.",
  },
  internal: {
    title: "Turn off internal user attachments?",
    message:
      "No file types will be allowed. Internal users will not be able to upload attachments. Files already uploaded are not affected.",
  },
  both: {
    title: "Turn off all attachments?",
    message:
      "No file types will be allowed. Citizens and internal users will not be able to upload attachments. Files already uploaded are not affected.",
  },
};

export const SettingsManagementPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  // Settings API
  const { data: settingsResponse, isLoading } = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () => settingsApi.get(),
  });
  const savedSettings = useMemo(
    () => toSettingsForm(settingsResponse?.data),
    [settingsResponse],
  );
  const [formData, setFormData] = useState(savedSettings);
  const [brandingUploadCount, setBrandingUploadCount] = useState(0);
  // When saved settings change (initial load, save, or a branding upload),
  // adopt the server values but keep any fields the user is still editing.
  const prevSavedRef = useRef(savedSettings);
  React.useEffect(() => {
    const prevSaved = prevSavedRef.current;
    prevSavedRef.current = savedSettings;
    setFormData((current) => {
      const next = { ...savedSettings };
      for (const key of Object.keys(next) as (keyof typeof next)[]) {
        if (!isSame(current[key], prevSaved[key])) {
          (next as Record<string, unknown>)[key] = current[key];
        }
      }
      return next;
    });
  }, [savedSettings]);

  // Config API (attachment_config)
  const { data: attachmentConfig, isError: attachmentConfigFailed } = useQuery({
    queryKey: ATTACHMENT_CONFIG_QUERY_KEY,
    queryFn: attachmentConfigApi.getOrCreate,
  });
  const [attachmentDraft, setAttachmentDraft] = useState(
    attachmentConfig?.value,
  );
  React.useEffect(
    () => setAttachmentDraft(attachmentConfig?.value),
    [attachmentConfig],
  );

  // Config API (map/map_config): default center + search toggle in one row.
  const {
    data: mapConfigRow,
    isError: mapConfigFailed,
    isPending: mapConfigLoading,
  } = useQuery({
    queryKey: MAP_CONFIG_ADMIN_QUERY_KEY,
    queryFn: mapConfigApi.getRow,
  });
  const savedMapConfig = useMemo(
    () => parseMapConfig(mapConfigRow?.value),
    [mapConfigRow],
  );
  const savedMapCenter = useMemo(
    () => toMapCenterDraft(savedMapConfig.default_center),
    [savedMapConfig],
  );
  const [mapCenterDraft, setMapCenterDraft] = useState(savedMapCenter);

  const prevSavedMapCenterRef = useRef(savedMapCenter);
  React.useEffect(() => {
    const prevSaved = prevSavedMapCenterRef.current;
    prevSavedMapCenterRef.current = savedMapCenter;
    setMapCenterDraft((current) => {
      const next = { ...savedMapCenter };
      for (const key of Object.keys(next) as (keyof MapCenterDraft)[]) {
        if (current[key] !== prevSaved[key]) next[key] = current[key];
      }
      return next;
    });
  }, [savedMapCenter]);

  const savedMapSearchEnabled = savedMapConfig.search_enabled;
  const [mapSearchDraft, setMapSearchDraft] = useState(savedMapSearchEnabled);
  React.useEffect(
    () => setMapSearchDraft(savedMapSearchEnabled),
    [savedMapSearchEnabled],
  );

  const isSettingsDirty = !isSame(formData, savedSettings);
  const isAttachmentDirty = !isSame(attachmentDraft, attachmentConfig?.value);
  const isMapCenterDirty = !isSame(mapCenterDraft, savedMapCenter);
  const isMapSearchDirty = mapSearchDraft !== savedMapSearchEnabled;
  const isMapConfigDirty =
    !mapConfigLoading &&
    !mapConfigFailed &&
    (isMapCenterDirty || isMapSearchDirty);
  // Anything unsaved on the page, for the leave prompt.
  const isDirty = isSettingsDirty || isAttachmentDirty || isMapConfigDirty;

  const showSaveError = (error: any) =>
    toast.error(
      error?.response?.data?.error ||
        t("settings.saveFailed", "Failed to update settings"),
    );

  // Main settings: saved by the bottom save bar.
  const settingsMutation = useMutation({
    mutationFn: async () => {
      await settingsApi.update(formData);
      await queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
    },
    onSuccess: () =>
      toast.success(t("settings.saved", "Settings updated successfully")),
    onError: showSaveError,
  });

  // Config API cards: each saved from its own card.
  const attachmentMutation = useMutation({
    mutationFn: async () => {
      if (!attachmentConfig || !attachmentDraft) return;
      await attachmentConfigApi.update(attachmentConfig.id, attachmentDraft);
      await queryClient.invalidateQueries({
        queryKey: ATTACHMENT_CONFIG_QUERY_KEY,
      });
    },
    onSuccess: () =>
      toast.success(
        t("settings.attachments.saved", "Attachment settings saved."),
      ),
    onError: showSaveError,
  });

  const mapMutation = useMutation({
    mutationFn: async () => {
      // The whole row is written; an unchanged center keeps its saved value.
      await mapConfigApi.save(mapConfigRow ?? null, {
        default_center: isMapCenterDirty
          ? fromMapCenterDraft(mapCenterDraft)
          : savedMapConfig.default_center,
        search_enabled: mapSearchDraft,
      });
      // Prefix match: refreshes both the admin row and the maps' value.
      await queryClient.invalidateQueries({ queryKey: MAP_CONFIG_QUERY_KEY });
    },
    onSuccess: () =>
      toast.success(t("settings.map.saved", "Map settings saved.")),
    onError: showSaveError,
  });

  const isBusy = settingsMutation.isPending || brandingUploadCount > 0;
  const trackBrandingUpload = (uploading: boolean) =>
    setBrandingUploadCount((count) =>
      Math.max(0, count + (uploading ? 1 : -1)),
    );
  // Branding uploads are saved server-side; refetch so the page, header and
  // favicon (SettingsContext shares this query key) pick up the new URL.
  const refetchSettings = () =>
    queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });

  // The open "no file types allowed" prompt: which group, and how to answer.
  const [noFileTypesPrompt, setNoFileTypesPrompt] = useState<{
    group: NoFileTypesGroup;
    resolve: (confirmed: boolean) => void;
  } | null>(null);
  const askToConfirmNoFileTypes = (group: NoFileTypesGroup) =>
    new Promise<boolean>((resolve) => setNoFileTypesPrompt({ group, resolve }));
  const answerNoFileTypesPrompt = (confirmed: boolean) => {
    noFileTypesPrompt?.resolve(confirmed);
    setNoFileTypesPrompt(null);
  };

  /** Runs a save; true when it succeeded (errors are toasted by the mutation). */
  const run = async (save: () => Promise<unknown>) => {
    try {
      await save();
      return true;
    } catch {
      return false;
    }
  };

  const saveSettings = async () => {
    if (brandingUploadCount > 0) {
      toast.error(
        t(
          "settings.branding.waitForUpload",
          "Wait for logo uploads to finish before saving.",
        ),
      );
      return false;
    }
    return run(settingsMutation.mutateAsync);
  };

  const saveAttachments = async () => {
    if (!attachmentDraft) return false;
    if (!hasValidAttachmentLimits(attachmentDraft)) {
      toast.error(
        t(
          "settings.attachments.invalidLimits",
          "File size and file count must be at least 1.",
        ),
      );
      return false;
    }
    const emptyGroup = getGroupWithNoFileTypes(attachmentDraft);
    if (emptyGroup && !(await askToConfirmNoFileTypes(emptyGroup))) {
      return false;
    }
    return run(attachmentMutation.mutateAsync);
  };

  const saveMap = async () => {
    if (isMapCenterDirty && !fromMapCenterDraft(mapCenterDraft)) {
      toast.error(
        t(
          "settings.map.invalid",
          "Enter a valid map center: latitude -90 to 90, longitude -180 to 180, zoom 1 to 20.",
        ),
      );
      return false;
    }
    return run(mapMutation.mutateAsync);
  };

  // "Save" in the leave prompt: everything with changes, stopping at a failure.
  const saveAll = async () => {
    if (isSettingsDirty && !(await saveSettings())) return false;
    if (isAttachmentDirty && !(await saveAttachments())) return false;
    if (isMapConfigDirty && !(await saveMap())) return false;
    return true;
  };

  const discardSettings = () => setFormData(savedSettings);
  const discardAttachments = () => setAttachmentDraft(attachmentConfig?.value);
  const discardMap = () => {
    setMapCenterDraft(savedMapCenter);
    setMapSearchDraft(savedMapSearchEnabled);
  };

  const leavePrompt = useUnsavedChangesPrompt(
    isDirty || brandingUploadCount > 0,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void saveSettings();
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[hsl(var(--muted-foreground))]">
            {t("settings.loadingSettings")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-linear-to-br from-primary to-accent rounded-xl">
            <SettingsIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-[hsl(var(--foreground))]">
              {t("settings.systemSettings")}
            </h1>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t(
                "settings.configureApplicationBrandingLogosAndSystemPreferences",
              )}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8" noValidate>
        {/* Application Branding Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <FileText className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("settings.applicationBranding")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.applicationName")}
              </label>
              <input
                type="text"
                name="app_name"
                value={formData.app_name}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder={t("settings.eGAutomax")}
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.tagline")}
              </label>
              <input
                type="text"
                name="app_tagline"
                value={formData.app_tagline}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder={t("settings.eGStreamlineYourWorkflowAutomation")}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("common.description")}
              </label>
              <textarea
                name="app_description"
                value={formData.app_description}
                onChange={handleChange}
                rows={3}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder={t("settings.shortDescriptionOfYourApplication")}
              />
            </div>
          </div>
        </div>

        {/* Logo Configuration Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <Image className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("settings.logoConfiguration")}
            </h2>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <BrandingImageUpload
                field="logo_url"
                label={t("settings.mainLogoUrl", "Main logo")}
                value={formData.logo_url}
                attachment={brandingAttachment(
                  settingsResponse?.data,
                  "logo_url",
                )}
                hint={t(
                  "settings.branding.mainLogoHint",
                  "SVG or PNG, ~512×128 · max 5 MB",
                )}
                onUploaded={refetchSettings}
                onRemove={() =>
                  setFormData((prev) => ({ ...prev, logo_url: "" }))
                }
                onUploadingChange={trackBrandingUpload}
              />
              <BrandingImageUpload
                field="logo_small_url"
                label={t("settings.smallLogoUrlOptional", "Small/mobile logo")}
                value={formData.logo_small_url}
                attachment={brandingAttachment(
                  settingsResponse?.data,
                  "logo_small_url",
                )}
                variant="square"
                hint={t(
                  "settings.branding.smallLogoHint",
                  "Square SVG or PNG, ~128×128 · max 5 MB",
                )}
                onUploaded={refetchSettings}
                onRemove={() =>
                  setFormData((prev) => ({ ...prev, logo_small_url: "" }))
                }
                onUploadingChange={trackBrandingUpload}
              />
              <BrandingImageUpload
                field="favicon_url"
                label={t("settings.faviconUrl", "Favicon")}
                value={formData.favicon_url}
                attachment={brandingAttachment(
                  settingsResponse?.data,
                  "favicon_url",
                )}
                variant="square"
                hint={t(
                  "settings.branding.faviconHint",
                  "ICO or PNG, 32×32 or 64×64",
                )}
                onUploaded={refetchSettings}
                onRemove={() =>
                  setFormData((prev) => ({ ...prev, favicon_url: "" }))
                }
                onUploadingChange={trackBrandingUpload}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.logoAltText")}
              </label>
              <input
                type="text"
                name="logo_alt_text"
                value={formData.logo_alt_text}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder={t("settings.forAccessibilityEGCompanyLogo")}
              />
            </div>
          </div>
        </div>

        {/* Brand theme: primary, secondary and accent colours, saved separately */}
        <ThemeConfigCard />

        {/* Contact Information Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <Globe className="w-5 h-5 text-amber-600" />
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("common.contactInfo")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                {t("settings.contactEmail")}
              </label>
              <input
                type="email"
                name="contact_email"
                value={formData.contact_email}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                placeholder={t("settings.contactExampleCom")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2 flex items-center gap-2">
                <Phone className="w-4 h-4" />
                {t("settings.contactPhone")}
              </label>
              <input
                type="tel"
                name="contact_phone"
                value={formData.contact_phone}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                placeholder="+1 (555) 123-4567"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.copyrightText")}
              </label>
              <input
                type="text"
                name="copyright_text"
                value={formData.copyright_text}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                placeholder={t("settings.2024CompanyNameAllRightsReserved")}
              />
            </div>
          </div>
        </div>

        {/* Feature Descriptions Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <FileText className="w-5 h-5 text-rose-600" />
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("settings.featureHighlightsLoginPage")}
            </h2>
          </div>

          <div className="space-y-6">
            {[1, 2, 3].map((num) => (
              <div key={num} className="p-4 bg-[hsl(var(--muted))] rounded-lg">
                <h3 className="text-sm font-semibold text-[hsl(var(--foreground))] mb-3">
                  {t("settings.feature")}
                  {num}
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("incidents.incidentTitle")}
                    </label>
                    <input
                      type="text"
                      name={`feature${num}_title`}
                      value={
                        formData[
                          `feature${num}_title` as keyof typeof formData
                        ] as string
                      }
                      onChange={handleChange}
                      className="w-full px-3 py-2 rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] text-sm"
                      placeholder={t("settings.featureTitle")}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1">
                      {t("common.description")}
                    </label>
                    <textarea
                      name={`feature${num}_description`}
                      value={
                        formData[
                          `feature${num}_description` as keyof typeof formData
                        ] as string
                      }
                      onChange={handleChange}
                      rows={2}
                      className="w-full px-3 py-2 rounded border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] text-sm"
                      placeholder={t("settings.featureDescription")}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* System Configuration Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <SettingsIcon className="w-5 h-5 text-indigo-600" />
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("settings.systemConfiguration")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.dateFormat")}
              </label>
              <input
                type="text"
                name="date_format"
                value={formData.date_format}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder={t("settings.yyyyMmDd")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.timeFormat")}
              </label>
              <input
                type="text"
                name="time_format"
                value={formData.time_format}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder={t("settings.hhMmSs")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("settings.defaultLanguage")}
              </label>
              <select
                name="default_language"
                value={formData.default_language}
                onChange={handleChange}
                className="w-full px-4 py-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                {supportedLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} ({lang.name}){lang.rtl ? " ←→" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Attachment Configuration Section (config API) */}
        {attachmentDraft ? (
          <AttachmentConfigCard
            value={attachmentDraft}
            onChange={setAttachmentDraft}
            actions={
              <ConfigCardActions
                dirty={isAttachmentDirty}
                saving={attachmentMutation.isPending}
                saveLabel={t(
                  "settings.attachments.save",
                  "Save attachment settings",
                )}
                onSave={() => void saveAttachments()}
                onCancel={discardAttachments}
              />
            }
          />
        ) : (
          <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))] flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
            {attachmentConfigFailed || attachmentConfig === null ? (
              t(
                "settings.attachments.loadFailed",
                "Couldn't load the attachment configuration.",
              )
            ) : (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t(
                  "settings.attachments.loading",
                  "Loading attachment configuration...",
                )}
              </>
            )}
          </div>
        )}

        {/* Map Configuration Section (config API: map/map_config) */}
        {mapConfigFailed ? (
          <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))] text-sm text-[hsl(var(--muted-foreground))]">
            {t(
              "settings.map.loadFailed",
              "Couldn't load the map configuration.",
            )}
          </div>
        ) : (
          <MapConfigCard
            value={mapCenterDraft}
            onChange={setMapCenterDraft}
            notConfigured={
              !mapConfigLoading && savedMapConfig.default_center === null
            }
            disabled={mapConfigLoading}
            searchEnabled={mapSearchDraft}
            onSearchEnabledChange={setMapSearchDraft}
            actions={
              <ConfigCardActions
                dirty={isMapConfigDirty}
                saving={mapMutation.isPending}
                disabled={mapConfigLoading}
                saveLabel={t("settings.map.save", "Save map settings")}
                onSave={() => void saveMap()}
                onCancel={discardMap}
              />
            }
          />
        )}

        {/* Incident drafts (incidents/draft_settings), saved separately */}
        <IncidentDraftConfigCard />

        {/* Auth Configuration Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <ShieldCheck className="w-5 h-5 text-cyan-600" />
            <div>
              <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
                {t("settings.authConfiguration", "Auth Configuration")}
              </h2>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {t(
                  "settings.authConfigurationDesc",
                  "Manage authentication verification requirements.",
                )}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <label className="flex items-start gap-3 p-4 bg-[hsl(var(--muted))] rounded-lg cursor-pointer">
              <input
                type="checkbox"
                name="enable_totp_verification"
                checked={formData.auth_setting.totp_enabled}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    auth_setting: {
                      ...prev.auth_setting,
                      totp_enabled: e.target.checked,
                    },
                  }))
                }
                className="mt-1 h-4 w-4 rounded border-[hsl(var(--border))] text-cyan-600 focus:ring-2 focus:ring-cyan-500"
              />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">
                  {t(
                    "settings.enableTotpVerification",
                    "Enable TOTP Verification",
                  )}
                </span>
                <span className="block text-xs text-[hsl(var(--muted-foreground))] mt-1">
                  {t(
                    "settings.enableTotpVerificationDesc",
                    "Require time-based one-time passcode verification during authentication.",
                  )}
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 p-4 bg-[hsl(var(--muted))] rounded-lg cursor-pointer">
              <input
                type="checkbox"
                name="show_forgot_password"
                checked={formData.auth_setting.show_forgot_password}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    auth_setting: {
                      ...prev.auth_setting,
                      show_forgot_password: e.target.checked,
                    },
                  }))
                }
                className="mt-1 h-4 w-4 rounded border-[hsl(var(--border))] text-cyan-600 focus:ring-2 focus:ring-cyan-500"
              />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">
                  {t("settings.showForgotPassword", "Show Forgot Password")}
                </span>
                <span className="block text-xs text-[hsl(var(--muted-foreground))] mt-1">
                  {t(
                    "settings.showForgotPasswordDesc",
                    "Show the forgot password link on the login page.",
                  )}
                </span>
              </span>
            </label>
          </div>
        </div>
        {/* Feature Toggles Section */}
        <div className="bg-[hsl(var(--card))] rounded-xl p-6 shadow-sm border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3 mb-6">
            <ToggleLeft className="w-5 h-5 text-violet-600" />
            <div>
              <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
                {t("settings.featureToggles", "Feature Toggles")}
              </h2>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {t(
                  "settings.featureTogglesDesc",
                  "Enable or disable optional features",
                )}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <AutoComplaintToggle />
            <div className="flex items-center justify-between p-4 bg-[hsl(var(--muted))] rounded-lg">
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
                  {t("settings.manualEvaluateButton", "Manual Evaluate Button")}
                </h3>
                <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                  {t(
                    "settings.manualEvaluateButtonDesc",
                    "Show manual feedback trigger button on complaint/query detail pages. Enable this when automated WhatsApp feedback is unavailable.",
                  )}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formData.show_evaluate_button}
                onClick={() =>
                  setFormData((prev) => ({
                    ...prev,
                    show_evaluate_button: !prev.show_evaluate_button,
                  }))
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 ${
                  formData.show_evaluate_button
                    ? "bg-violet-600"
                    : "bg-gray-300 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    formData.show_evaluate_button
                      ? "translate-x-6"
                      : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
        <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
            {t("settings.errorLogRetention", "Error Log Retention")}
          </h3>
          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1 mb-4">
            {t(
              "settings.errorLogRetentionDesc",
              "Error logs older than this period are deleted automatically.",
            )}
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={3650}
              value={formData.error_log_retention_value}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  error_log_retention_value: Number(e.target.value),
                }))
              }
              className="w-28 px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)]"
            />
            <select
              value={formData.error_log_retention_unit}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  error_log_retention_unit: e.target.value as "days" | "months",
                }))
              }
              className="px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)]"
            >
              <option value="days">{t("settings.days", "Days")}</option>
              <option value="months">{t("settings.months", "Months")}</option>
            </select>
          </div>
        </div>

        {/* Save bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]">
          <p className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
            <span
              className={`w-2 h-2 rounded-full ${isSettingsDirty ? "bg-amber-500" : "bg-emerald-500"}`}
            />
            {isSettingsDirty
              ? t("common.unsavedChangesTitle", "You have unsaved changes")
              : t("settings.allChangesSaved", "All changes saved")}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={discardSettings}
              disabled={!isSettingsDirty || isBusy}
              className="px-5 py-2.5 rounded-lg border border-[hsl(var(--border))] text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t("common.discard", "Discard")}
            </button>
            <button
              type="submit"
              disabled={!isSettingsDirty || isBusy}
              className="px-6 py-2.5 bg-gradient-to-r from-primary to-accent text-white rounded-lg hover:from-accent hover:to-primary disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-medium shadow-lg shadow-violet-500/30"
            >
              {isBusy ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Save className="w-5 h-5" />
              )}
              {isBusy
                ? t("common.saving", "Saving...")
                : t("settings.saveSettings", "Save Settings")}
            </button>
          </div>
        </div>
      </form>

      <UnsavedChangesDialog
        isOpen={leavePrompt.isOpen}
        onLeave={leavePrompt.leave}
        onStay={leavePrompt.stay}
        onSave={saveAll}
        isSaving={
          isBusy || attachmentMutation.isPending || mapMutation.isPending
        }
      />

      <ConfirmDialog
        isOpen={noFileTypesPrompt !== null}
        title={t(
          `settings.attachments.noFileTypes.${noFileTypesPrompt?.group}.title`,
          NO_FILE_TYPES_TEXT[noFileTypesPrompt?.group ?? "both"].title,
        )}
        message={t(
          `settings.attachments.noFileTypes.${noFileTypesPrompt?.group}.message`,
          NO_FILE_TYPES_TEXT[noFileTypesPrompt?.group ?? "both"].message,
        )}
        confirmLabel={t(
          "settings.attachments.noFileTypes.confirm",
          "Yes, allow none",
        )}
        onConfirm={() => answerNoFileTypesPrompt(true)}
        onCancel={() => answerNoFileTypesPrompt(false)}
      />
    </div>
  );
};
