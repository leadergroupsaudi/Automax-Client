import React, { useMemo, useState } from "react";
import { CODE_FIELD_ENABLED } from "@/utils/fieldConfig";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Check } from "lucide-react";
import { toast } from "sonner";
import { permissionApi, roleApi } from "../../api/admin";
import type { RoleCreateRequest } from "../../types";
import { PermissionsEditor, type PermissionFilterMode } from "./RoleFormParts";
import {
  validateCode,
  validateRoleName,
  validateRequired,
} from "@/utils/validations";
import { useSettings } from "@/contexts/SettingsContext";

interface RoleFormData {
  name: string;
  name_ar: string;
  code: string;
  description: string;
  description_ar: string;
  permission_ids: string[];
  bypass_login_totp?: boolean;
}

const initialFormData: RoleFormData = {
  name: "",
  name_ar: "",
  code: "",
  description: "",
  description_ar: "",
  permission_ids: [],
};

export const RoleCreatePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { settings } = useSettings();

  const [formData, setFormData] = useState<RoleFormData>(initialFormData);
  const [permissionSearch, setPermissionSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [permissionFilter, setPermissionFilter] =
    useState<PermissionFilterMode>("all");
  const [error, setError] = useState<string | null>(null);

  const shouldVerifyTotp = settings?.auth_setting.totp_enabled === true;

  const { data: permissionsData } = useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: () => permissionApi.list(),
  });

  const allPermissions = useMemo(
    () => permissionsData?.data ?? [],
    [permissionsData],
  );

  const createMutation = useMutation({
    mutationFn: (data: RoleCreateRequest) => roleApi.create(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      toast.success(t("roles.createdSuccess"));
      const newId = (res as any)?.data?.id;
      if (newId) {
        navigate(`/admin/roles/${newId}/edit`, { replace: true });
      } else {
        navigate("/admin/roles", { replace: true });
      }
    },
    onError: (error: any) => {
      const message = error.response?.data?.error || error.message;
      setError(message);
      toast.error(message);
    },
  });

  const togglePermission = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      permission_ids: prev.permission_ids.includes(id)
        ? prev.permission_ids.filter((pid) => pid !== id)
        : [...prev.permission_ids, id],
    }));
  };

  const toggleManyPermissions = (ids: string[], selectAll: boolean) => {
    setFormData((prev) => {
      const set = new Set(prev.permission_ids);
      if (selectAll) ids.forEach((id) => set.add(id));
      else ids.forEach((id) => set.delete(id));
      return { ...prev, permission_ids: Array.from(set) };
    });
  };

  const clearAllPermissions = () => {
    setFormData((prev) => ({ ...prev, permission_ids: [] }));
  };

  //validations
  const validate = () => {
    const newErrors: Record<string, string> = {};

    const name = formData.name.trim();
    const name_ar = formData.name_ar.trim();
    const code = formData.code.trim();
    if (!validateRequired(name)) {
      newErrors.name = t("roles.nameRequired");
    } else if (!validateRoleName(name)) {
      newErrors.name = t("roles.invalidName");
    }
    if (name_ar && !/^[؀-ۿ0-9\s]+$/.test(name_ar)) {
      newErrors.name_ar = t("roles.invalidArabicName");
    }
    if (CODE_FIELD_ENABLED) {
      if (!validateRequired(code)) {
        newErrors.code = t("roles.codeRequired");
      } else if (!validateCode(code)) {
        newErrors.code = t("roles.invalidCode");
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formData.name.trim();
    const name_ar = formData.name_ar.trim();
    const code = formData.code.trim();

    if (!validate()) {
      toast.error(t("errors.validationError"));
      return;
    }

    createMutation.mutate({
      name,
      name_ar: name_ar || undefined,
      code,
      description: formData.description,
      description_ar: formData.description_ar.trim() || undefined,
      permission_ids: formData.permission_ids,
      bypass_login_totp: formData.bypass_login_totp,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to="/admin/roles"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          aria-label={t("roles.backToRoles")}
        >
          <ArrowLeft className="w-4 h-4 rtl:-rotate-180" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {t("roles.createRole")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("roles.addNewRole")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Basic info */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            {t("roles.basicInfo")}
          </h2>
          <div
            className={`grid grid-cols-1 ${
              CODE_FIELD_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2"
            } gap-6`}
          >
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t("roles.roleName")} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder={t("roles.eGContentManager")}
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (errors.name) {
                    setErrors((prev) => ({ ...prev, name: "" }));
                  }
                }}
                required
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] outline-none"
              />

              {errors.name && (
                <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t("roles.roleNameAr")}
              </label>
              <input
                type="text"
                dir="rtl"
                placeholder="الاسم بالعربية"
                value={formData.name_ar}
                onChange={(e) => {
                  setFormData({ ...formData, name_ar: e.target.value });
                  if (errors.name_ar) {
                    setErrors((prev) => ({ ...prev, name_ar: "" }));
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] outline-none"
              />

              {errors.name_ar && (
                <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                  {errors.name_ar}
                </p>
              )}
            </div>
            {CODE_FIELD_ENABLED ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("roles.roleCode")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t("roles.roleKeyExample")}
                  value={formData.code}
                  onChange={(e) => {
                    setFormData({ ...formData, code: e.target.value });

                    setErrors((prev) => ({ ...prev, code: "" }));
                  }}
                  required
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] outline-none"
                />
                <p className="mt-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                  {t("roles.roleCodeHint")}
                </p>

                {errors.code && (
                  <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                    {errors.code}
                  </p>
                )}
              </div>
            ) : null}
            <div
              className={CODE_FIELD_ENABLED ? "md:col-span-3" : "md:col-span-2"}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("common.description")}
                  </label>
                  <textarea
                    placeholder={t("roles.describeWhatThisRoleIsFor")}
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        description: e.target.value,
                      })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("roles.roleDescriptionAr")}
                  </label>
                  <textarea
                    dir="rtl"
                    placeholder="الوصف بالعربية"
                    value={formData.description_ar}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        description_ar: e.target.value,
                      })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] outline-none resize-none"
                  />
                </div>
              </div>
            </div>
          </div>
          {shouldVerifyTotp && (
            <label className="flex items-start gap-3 p-4 bg-[hsl(var(--muted))] rounded-lg cursor-pointer">
              <input
                type="checkbox"
                name="enable_totp_verification"
                checked={formData.bypass_login_totp}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    bypass_login_totp: e.target.checked,
                  }))
                }
                className="mt-1 h-4 w-4 rounded border-[hsl(var(--border))] text-cyan-600  "
              />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">
                  {t(
                    "settings.bypassTotpVerification",
                    "Bypass Login TOTP Verification",
                  )}
                </span>
                <span className="block text-xs text-[hsl(var(--muted-foreground))] mt-1">
                  {t(
                    "settings.bypassTotpVerificationDesc",
                    "Bypass time-based one-time passcode verification during authentication.",
                  )}
                </span>
              </span>
            </label>
          )}
        </div>

        {/* Permissions */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            {t("roles.permissions")}
          </h2>
          <PermissionsEditor
            permissions={allPermissions}
            selectedIds={formData.permission_ids}
            onToggle={togglePermission}
            onToggleMany={toggleManyPermissions}
            onClearAll={clearAllPermissions}
            search={permissionSearch}
            onSearchChange={setPermissionSearch}
            filter={permissionFilter}
            onFilterChange={setPermissionFilter}
          />
        </div>
        {error ? (
          <div className="p-4 bg-[hsl(var(--destructive)/0.1)] border border-[hsl(var(--destructive))] rounded-xl">
            <p className="text-sm text-[hsl(var(--destructive))]">{error}</p>
          </div>
        ) : null}
        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to="/admin/roles"
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            {t("common.cancel")}
          </Link>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.9)] text-[hsl(var(--primary-foreground))] rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createMutation.isPending ? (
              <Save className="w-4 h-4 animate-pulse" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            {createMutation.isPending
              ? t("common.loading")
              : t("roles.createRole")}
          </button>
        </div>
      </form>
    </div>
  );
};
