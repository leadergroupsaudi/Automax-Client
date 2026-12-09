import React, { useState, useMemo, useCallback, useRef } from "react";
import { USER_PHONE_REQUIRED } from "@/utils/fieldConfig";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Mail,
  Shield,
  Building2,
  Filter,
  Download,
  RefreshCw,
  Plus,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Users as UsersIcon,
  X,
  Check,
  MapPin,
  Upload,
  Info,
  Phone,
  AlertTriangle,
  Key,
  Crown,
  EyeOff,
  ChevronDown,
  FileSpreadsheet,
  Fingerprint,
} from "lucide-react";
import {
  Button,
  HierarchicalTreeSelect,
  PasswordChecklist,
  getPasswordRequirements,
  type TreeNode,
} from "../../components/ui";
import CallablePhone from "@/components/common/CallablePhone";
import {
  userApi,
  departmentApi,
  locationApi,
  roleApi,
  classificationApi,
  // extensionApi, // Extension assignment disabled for user create/edit
} from "../../api/admin";
import axios from "axios";
import { errorLogApi } from "../../api/errorLogs";
import { ldapApi } from "../../api/ldap";
import { toast } from "sonner";
import type { User, Role, UpdateProfileRequest, Department } from "../../types";
import type { LDAPUserListItem } from "../../api/ldap";
import { loadExcelJS } from "@/utils/loadExcelJS";
import { saveAs } from "file-saver";
import { cn, getLocalizedName } from "@/lib/utils";
import { FolderTree } from "lucide-react";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import { useAuthStore } from "../../stores/authStore";
import i18n from "@/i18n";
import { ConfirmationModal } from "@/components/common/ConfirmationModal";
import { useSettings } from "@/contexts/SettingsContext";
import { EmptyState } from "@/components/common/EmptyState";

interface UserFormData {
  first_name: string;
  last_name: string;
  username: string;
  phone: string;
  extension: string;
  department_id: string;
  location_id: string;
  department_ids: string[];
  location_ids: string[];
  classification_ids: string[];
  role_ids: string[];
  is_active: boolean;
  is_ad_user: boolean;
  // Nafath login: on = national_id is required and saved; off = removed.
  nafath_login: boolean;
  national_id: string;
  bypass_login_totp?: boolean;
  enable_login_totp?: boolean;
}

// A real National ID (citizen 1…, Iqama 2…). Users without one hold a random
// placeholder in national_id, which must be shown as empty.
const NATIONAL_ID_REGEX = /^[12]\d{9}$/;
const realNationalId = (id?: string) =>
  id && NATIONAL_ID_REGEX.test(id) ? id : "";

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}> = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.3)] disabled:opacity-50 disabled:cursor-not-allowed",
      checked
        ? "bg-[hsl(var(--primary))]"
        : "bg-[hsl(var(--muted-foreground)/0.3)]",
    )}
  >
    <span
      className={cn(
        "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ease-in-out",
        checked ? "translate-x-6" : "translate-x-1",
      )}
    />
  </button>
);

const TotpToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ title, description, checked, onChange }) => (
  <div className="flex items-start justify-between gap-3 p-4 bg-[hsl(var(--muted))] rounded-lg">
    <span className="flex-1">
      <span className="block text-sm font-semibold text-[hsl(var(--foreground))]">
        {title}
      </span>
      <span className="block text-xs text-[hsl(var(--muted-foreground))] mt-1">
        {description}
      </span>
    </span>
    <ToggleSwitch checked={checked} onChange={onChange} />
  </div>
);

// Nafath login toggle with its National ID field, shown in the add and edit
// user forms while Nafath login is enabled (like the AD user toggle).
const NafathLoginFields: React.FC<{
  enabled: boolean;
  nationalId: string;
  error?: string;
  description?: string;
  onEnabledChange: (checked: boolean) => void;
  onNationalIdChange: (value: string) => void;
  inputClassName: string;
  renderError: (message?: string) => React.ReactNode;
}> = ({
  enabled,
  nationalId,
  error,
  description,
  onEnabledChange,
  onNationalIdChange,
  inputClassName,
  renderError,
}) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <TotpToggleRow
        title={t("users.nafathUserToggle", "Nafath login (National ID)")}
        description={
          description ??
          t(
            "users.nafathUserToggleDesc",
            "Signs in with the National ID and approval in the Nafath app.",
          )
        }
        checked={enabled}
        onChange={onEnabledChange}
      />
      {enabled && (
        <div>
          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
            {t("users.nationalId", "National ID / Iqama number")}{" "}
            <span className="text-[hsl(var(--destructive))]">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="1xxxxxxxxx"
            value={nationalId}
            onChange={(e) =>
              onNationalIdChange(e.target.value.replace(/\D/g, ""))
            }
            className={inputClassName}
            data-testid="national-id-input"
          />
          {renderError(error)}
          <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
            {t(
              "users.nationalIdHint",
              "10 digits: starts with 1 for citizens, 2 for residents (Iqama).",
            )}
          </p>
        </div>
      )}
    </div>
  );
};

type UserFieldErrors = Partial<
  Record<
    "email" | "username" | "password" | "phone" | "national_id" | "form",
    string
  >
>;

const USER_PASSWORD_POLICY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;

interface UserImportResult {
  imported: number;
  skipped: number;
  total?: number;
  errors: string[];
  note?: string;
  failed?: unknown[];
  failed_records?: unknown[];
}

const initialFormData: UserFormData = {
  first_name: "",
  last_name: "",
  username: "",
  phone: "",
  extension: "",
  department_id: "",
  location_id: "",
  department_ids: [],
  location_ids: [],
  classification_ids: [],
  role_ids: [],
  is_active: true,
  is_ad_user: false,
  nafath_login: false,
  national_id: "",
};

export const UsersPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const { user: currentUser } = useAuthStore();
  const { settings } = useSettings();
  const shouldVerifyTotp = settings?.auth_setting.totp_enabled === true;
  // Guards against out-of-order resolution when department selection
  // changes again before a previous department-details lookup finishes.
  const editDeptLookupSeqRef = useRef(0);
  const createDeptLookupSeqRef = useRef(0);
  // True while department-derived locations/classifications are being fetched.
  // Used to show loading state on location/classification selectors and disable Save.
  const [editDeptLoading, setEditDeptLoading] = useState(false);
  const [createDeptLoading, setCreateDeptLoading] = useState(false);
  const [page, setPage] = useState(1);

  const canCreateUser = isSuperAdmin || hasPermission(PERMISSIONS.USERS_CREATE);
  const canUpdateUser = isSuperAdmin || hasPermission(PERMISSIONS.USERS_UPDATE);
  // The "Add AD User" picker browses the directory over LDAP. With AD-Baseer
  // (no directory API) AD users are added through the normal form instead.
  // The "Active Directory user" toggle only shows where an AD login (LDAP or
  // AD-Baseer) is configured; the backend refuses AD users elsewhere.
  const { data: directoryStatus } = useQuery({
    queryKey: ["ldap", "directory-status"],
    queryFn: async () => (await ldapApi.directoryStatus()).data,
    enabled: canCreateUser || canUpdateUser,
    staleTime: 5 * 60 * 1000,
  });
  const adDirectoryEnabled = directoryStatus?.enabled ?? false;
  const adUsersEnabled = directoryStatus?.ad_users ?? false;
  const nafathUsersEnabled = directoryStatus?.nafath_users ?? false;
  const canPasswordReset = hasPermission(PERMISSIONS.USER_RESET_PASSWORD);

  const [search, setSearch] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterRoleIds, setFilterRoleIds] = useState<string[]>([]);
  const [filterDepartmentIds, setFilterDepartmentIds] = useState<string[]>([]);
  const [filterLocationIds, setFilterLocationIds] = useState<string[]>([]);
  const [filterClassificationIds, setFilterClassificationIds] = useState<
    string[]
  >([]);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{
    top: number;
    right: number;
    left: number;
  } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isADModalOpen, setIsADModalOpen] = useState(false);
  const [adUsers, setAdUsers] = useState<LDAPUserListItem[]>([]);
  const [adUsersLoading, setAdUsersLoading] = useState(false);
  const [adSearchQuery, setAdSearchQuery] = useState("");
  const [adRegistering, setAdRegistering] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<UserFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<UserFieldErrors>({});
  const [createFormData, setCreateFormData] = useState({
    email: "",
    username: "",
    password: "",
    first_name: "",
    last_name: "",
    phone: "",
    extension: "",
    department_id: "",
    location_id: "",
    department_ids: [] as string[],
    location_ids: [] as string[],
    classification_ids: [] as string[],
    role_ids: [] as string[],
    is_ad_user: false,
    nafath_login: false,
    national_id: "",
    bypass_login_totp: false,
    enable_login_totp: false,
  });
  const [createFormErrors, setCreateFormErrors] = useState<UserFieldErrors>({});
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<UserImportResult | null>(
    null,
  );
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const limit = 10;

  const [deptSearch, setDeptSearch] = useState("");
  const [locSearch, setLocSearch] = useState("");
  const [classSearch, setClassSearch] = useState("");
  const [showDeleteConfirmation, setShowDeleteConfirmation] =
    useState<boolean>(false);
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const passwordRequirementLabels = useMemo(
    () => ({
      minLength: t("users.passwordRequirementMinLength"),
      uppercase: t("users.passwordRequirementUppercase"),
      lowercase: t("users.passwordRequirementLowercase"),
      number: t("users.passwordRequirementNumber"),
      specialChar: t("users.passwordRequirementSpecialChar"),
    }),
    [t],
  );

  const passwordRequirements = useMemo(
    () =>
      getPasswordRequirements(
        createFormData.password,
        passwordRequirementLabels,
      ),
    [createFormData.password, passwordRequirementLabels],
  );

  const isCreatePasswordValid = passwordRequirements.every(
    (requirement) => requirement.valid,
  );

  const adminResetPasswordRequirements = useMemo(
    () => getPasswordRequirements(newPassword, passwordRequirementLabels),
    [newPassword, passwordRequirementLabels],
  );

  const isAdminResetPasswordValid = adminResetPasswordRequirements.every(
    (requirement) => requirement.valid,
  );
  const doAdminResetPasswordsMatch =
    newPassword === confirmPassword && confirmPassword.length > 0;

  const filterTreeNodes = useCallback(
    (nodes: TreeNode[], search: string): TreeNode[] => {
      if (!search) return nodes;
      return nodes.reduce<TreeNode[]>((acc, node) => {
        if (node.name.toLowerCase().includes(search.toLowerCase())) {
          acc.push(node);
        } else {
          const filteredChildren = filterTreeNodes(node.children ?? [], search);
          if (filteredChildren.length > 0)
            acc.push({ ...node, children: filteredChildren });
        }
        return acc;
      }, []);
    },
    [],
  );

  const flattenTree = useCallback(
    (
      nodes: TreeNode[],
      map: Record<string, string> = {},
    ): Record<string, string> => {
      for (const node of nodes) {
        map[node.id] = node.name;
        if (node.children) flattenTree(node.children, map);
      }
      return map;
    },
    [],
  );

  const pruneTreeToIds = useCallback(
    (nodes: TreeNode[], allowedIds: Set<string> | null): TreeNode[] => {
      if (!allowedIds) return nodes;

      return nodes.reduce<TreeNode[]>((acc, node) => {
        const children = node.children
          ? pruneTreeToIds(node.children, allowedIds)
          : undefined;
        const isAllowed = allowedIds.has(node.id);

        if (isAllowed || children?.length) {
          acc.push({
            ...node,
            children: isAllowed
              ? children
              : children?.length
                ? children
                : undefined,
          });
        }

        return acc;
      }, []);
    },
    [],
  );

  const collectUserAccessIds = useCallback(
    (
      items: Array<{ id: string }> | undefined,
      fallbackIds: Array<string | null | undefined> = [],
    ): Set<string> => {
      const ids = new Set<string>();
      items?.forEach((item) => ids.add(item.id));
      fallbackIds.forEach((id) => {
        if (id) ids.add(id);
      });
      return ids;
    },
    [],
  );

  const currentUserDepartmentIds = useMemo(
    () =>
      collectUserAccessIds(currentUser?.departments, [
        currentUser?.department_id,
        currentUser?.dept_manager_department_id,
      ]),
    [
      collectUserAccessIds,
      currentUser?.department_id,
      currentUser?.departments,
      currentUser?.dept_manager_department_id,
    ],
  );

  const currentUserLocationIds = useMemo(
    () =>
      collectUserAccessIds(currentUser?.locations, [
        currentUser?.location_id,
        currentUser?.dept_manager_location_id,
      ]),
    [
      collectUserAccessIds,
      currentUser?.dept_manager_location_id,
      currentUser?.location_id,
      currentUser?.locations,
    ],
  );

  const currentUserClassificationIds = useMemo(
    () =>
      collectUserAccessIds(currentUser?.classifications, [
        currentUser?.dept_manager_classification_id,
      ]),
    [
      collectUserAccessIds,
      currentUser?.classifications,
      currentUser?.dept_manager_classification_id,
    ],
  );

  const scopedDepartmentIds = isSuperAdmin ? null : currentUserDepartmentIds;
  const scopedLocationIds = isSuperAdmin ? null : currentUserLocationIds;
  const scopedClassificationIds = isSuperAdmin
    ? null
    : currentUserClassificationIds;

  const limitIdsToScope = useCallback(
    (ids: string[], allowedIds: Set<string> | null) =>
      allowedIds ? ids.filter((id) => allowedIds.has(id)) : ids,
    [],
  );

  const activeFilterCount =
    filterRoleIds.length +
    filterDepartmentIds.length +
    filterLocationIds.length +
    filterClassificationIds.length;

  const clearAllFilters = () => {
    setFilterRoleIds([]);
    setFilterDepartmentIds([]);
    setFilterLocationIds([]);
    setFilterClassificationIds([]);
    setPage(1);
  };

  const toggleRoleId = async (id: string) => {
    const wasSelected = filterRoleIds.includes(id);
    const newIds = wasSelected
      ? filterRoleIds.filter((x) => x !== id)
      : [...filterRoleIds, id];
    setFilterRoleIds(newIds);
    setPage(1);

    if (!wasSelected) {
      const role = rolesData?.data?.find((r) => r.id === id);
      if (role?.is_department_manager) {
        try {
          const resp = await userApi.list(1, 1000, "", [id], [], [], []);
          const users = resp.data || [];
          console.log("[DM Scope] Users fetched:", users.length, users);
          const deptSet = new Set<string>();
          const classSet = new Set<string>();
          const locSet = new Set<string>();
          for (const u of users) {
            if (u.departments?.length)
              u.departments.forEach((d) => deptSet.add(d.id));
            else if (u.department_id) deptSet.add(u.department_id);
            if (u.classifications?.length)
              u.classifications.forEach((c) => classSet.add(c.id));
            if (u.locations?.length)
              u.locations.forEach((l) => locSet.add(l.id));
            else if (u.location_id) locSet.add(u.location_id);
          }
          console.log("[DM Scope] Extracted:", {
            dept: Array.from(deptSet),
            class: Array.from(classSet),
            loc: Array.from(locSet),
          });
          if (deptSet.size) setFilterDepartmentIds(Array.from(deptSet));
          if (classSet.size) setFilterClassificationIds(Array.from(classSet));
          if (locSet.size) setFilterLocationIds(Array.from(locSet));
        } catch (e) {
          console.error("[DM Scope] Failed:", e);
        }
      }
    }
  };

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: [
      "admin",
      "users",
      page,
      limit,
      search,
      filterRoleIds,
      filterDepartmentIds,
      filterLocationIds,
      filterClassificationIds,
    ],
    queryFn: () =>
      userApi.list(
        page,
        limit,
        search,
        filterRoleIds,
        filterDepartmentIds,
        filterLocationIds,
        filterClassificationIds,
      ),
  });

  const { data: departmentsTreeData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });

  const { data: locationsTreeData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });

  const { data: rolesData } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => roleApi.list(),
  });

  const { data: classificationsTreeData } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
  });

  // Transform tree data to TreeNode format
  const transformToTreeNodes = useCallback((data: unknown[]): TreeNode[] => {
    return (data || []).map((item: unknown) => {
      const node = item as {
        id: string;
        name: string;
        name_ar?: string;
        children?: unknown[];
        types?: string[];
      };
      return {
        id: node.id,
        name: node.name,
        name_ar: node.name_ar,
        types: node.types,
        children: node.children
          ? transformToTreeNodes(node.children)
          : undefined,
      };
    });
  }, []);

  const departmentsTree = useMemo(
    () => transformToTreeNodes(departmentsTreeData?.data || []),
    [departmentsTreeData?.data, transformToTreeNodes],
  );
  const locationsTree = useMemo(
    () => transformToTreeNodes(locationsTreeData?.data || []),
    [locationsTreeData?.data, transformToTreeNodes],
  );
  const classificationsTree = useMemo(
    () => transformToTreeNodes(classificationsTreeData?.data || []),
    [classificationsTreeData?.data, transformToTreeNodes],
  );

  const scopedDepartmentsTree = useMemo(
    () => pruneTreeToIds(departmentsTree, scopedDepartmentIds),
    [departmentsTree, pruneTreeToIds, scopedDepartmentIds],
  );
  const scopedLocationsTree = useMemo(
    () => pruneTreeToIds(locationsTree, scopedLocationIds),
    [locationsTree, pruneTreeToIds, scopedLocationIds],
  );
  const scopedClassificationsTree = useMemo(
    () => pruneTreeToIds(classificationsTree, scopedClassificationIds),
    [classificationsTree, pruneTreeToIds, scopedClassificationIds],
  );

  const filteredDepartmentsTree = useMemo(
    () => filterTreeNodes(scopedDepartmentsTree, deptSearch),
    [scopedDepartmentsTree, deptSearch, filterTreeNodes],
  );
  const filteredLocationsTree = useMemo(
    () => filterTreeNodes(scopedLocationsTree, locSearch),
    [scopedLocationsTree, locSearch, filterTreeNodes],
  );
  const filteredClassificationsTree = useMemo(
    () => filterTreeNodes(scopedClassificationsTree, classSearch),
    [scopedClassificationsTree, classSearch, filterTreeNodes],
  );

  const departmentNameMap = useMemo(
    () => flattenTree(departmentsTree),
    [departmentsTree, flattenTree],
  );
  const locationNameMap = useMemo(
    () => flattenTree(locationsTree),
    [locationsTree, flattenTree],
  );
  const classificationNameMap = useMemo(
    () => flattenTree(classificationsTree),
    [classificationsTree, flattenTree],
  );
  const roleNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    const roles = (rolesData?.data || []) as Array<{
      id: string;
      name: string;
    }>;
    for (const r of roles) map[r.id] = r.name;
    return map;
  }, [rolesData?.data]);

  const roleIdsBypassTotp = useCallback(
    (roleIds: string[]) => {
      const roles = (rolesData?.data || []) as Role[];
      return roleIds.some(
        (id) => roles.find((r) => r.id === id)?.bypass_login_totp,
      );
    },
    [rolesData?.data],
  );

  const editRoleBypassesTotp = roleIdsBypassTotp(formData.role_ids);
  const showEditBypassTotpToggle = shouldVerifyTotp && !editRoleBypassesTotp;
  const showEditEnableTotpToggle = shouldVerifyTotp && editRoleBypassesTotp;

  const createRoleBypassesTotp = roleIdsBypassTotp(createFormData.role_ids);
  const showCreateBypassTotpToggle =
    shouldVerifyTotp && !createRoleBypassesTotp;
  const showCreateEnableTotpToggle = shouldVerifyTotp && createRoleBypassesTotp;

  // Handle dropdown positioning
  const handleDropdownToggle = useCallback(
    (userId: string) => {
      if (activeDropdown === userId) {
        setActiveDropdown(null);
        setDropdownPosition(null);
      } else {
        const button = document.getElementById(`action-btn-${userId}`);
        if (button) {
          const rect = button.getBoundingClientRect();
          setDropdownPosition({
            top: rect.bottom + 4,
            right: window.innerWidth - rect.right,
            left: rect.left,
          });
        }
        setActiveDropdown(userId);
      }
    },
    [activeDropdown],
  );

  const closeDropdown = useCallback(() => {
    setActiveDropdown(null);
    setDropdownPosition(null);
  }, []);

  const getApiFieldErrors = useCallback((error: any): UserFieldErrors => {
    const apiErrors = error.response?.data?.errors;
    if (apiErrors) {
      const fieldErrors: UserFieldErrors = {};

      Object.entries(apiErrors).forEach(([field, message]) => {
        const lowerField = field.toLowerCase();

        if (lowerField === "email") {
          fieldErrors.email = message as string;
        } else if (lowerField === "username") {
          fieldErrors.username = message as string;
        } else if (lowerField === "password") {
          fieldErrors.password = message as string;
        } else if (lowerField === "phone") {
          fieldErrors.phone = message as string;
        } else {
          fieldErrors.form = message as string;
        }
      });

      return fieldErrors;
    }
    const message =
      error.response?.data?.error || error.message || t("users.updateFailed");

    const lowerMessage = message.toLowerCase();

    if (/national id|nafath|الهوية|نفاذ/.test(lowerMessage)) {
      return { national_id: message };
    }

    if (lowerMessage.includes("email")) {
      return { email: message };
    }

    if (lowerMessage.includes("user")) {
      return { username: message };
    }

    if (lowerMessage.includes("password")) {
      return { password: message };
    }

    if (lowerMessage.includes("phone")) {
      return { phone: message };
    }

    return { form: message };
  }, []);

  const getInputClassName = useCallback(
    (hasError?: boolean, extraClassName = "") =>
      cn(
        "w-full px-4 py-2.5 bg-[hsl(var(--background))] border rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all",
        hasError
          ? "border-[hsl(var(--destructive))]"
          : "border-[hsl(var(--border))]",
        extraClassName,
      ),
    [],
  );

  const renderFieldError = (message?: string) =>
    message ? (
      <p className="mt-1 text-xs font-medium text-[hsl(var(--destructive))]">
        {message}
      </p>
    ) : null;

  // Extension assignment disabled for user create/edit — not needed.
  // const canAssignExtensions = hasPermission(PERMISSIONS.EXTENSIONS_ASSIGN);

  // const hasAgentRole = createFormData.role_ids.some((id) => {
  //   const role = (rolesData?.data as Role[])?.find((r) => r.id === id);
  //   return role?.permissions?.some(
  //     (p) => p.code === PERMISSIONS.DASHBOARD_CALL_CENTRE,
  //   );
  // });
  // const editHasAgentRole = formData.role_ids.some((id) => {
  //   const role = (rolesData?.data as Role[])?.find((r) => r.id === id);
  //   return role?.permissions?.some(
  //     (p) => p.code === PERMISSIONS.DASHBOARD_CALL_CENTRE,
  //   );
  // });

  // const updateAssignExtensionMutation = useMutation({
  //   mutationFn: (payload: { user_id: string; extension: string }) =>
  //     extensionApi.assign(payload),
  //   onSuccess: () => {
  //     toast.success(
  //       t("users.userUpdatedSuccessfully") + " (Extension assigned)",
  //     );
  //     closeModal();
  //   },
  //   onError: (error: any) => {
  //     toast.warning(
  //       t("users.userUpdatedSuccessfully") +
  //         " but failed to assign extension: " +
  //         getApiErrorMessage(error, "Error"),
  //     );
  //     closeModal();
  //   },
  // });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProfileRequest }) =>
      userApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });

      // Extension assignment disabled — always take the non-assignment path.
      // if (
      //   canAssignExtensions &&
      //   editHasAgentRole &&
      //   formData.extension &&
      //   editingUser?.id
      // ) {
      //   updateAssignExtensionMutation.mutate({
      //     user_id: editingUser.id,
      //     extension: formData.extension,
      //   });
      // } else {
      //   toast.success(t("users.userUpdatedSuccessfully"));
      //   closeModal();
      // }
      toast.success(t("users.userUpdatedSuccessfully"));
      closeModal();
    },
    onError: (error: any) => {
      const fieldErros = getApiFieldErrors(error);
      setFormErrors(fieldErros);

      if (Object.keys(fieldErros).length > 0) {
        toast.error(t("errors.validationError"));
      }
    },
  });

  // const { data: extensionsData, isLoading: extensionsLoading } = useQuery({
  //   queryKey: ["extensions"],
  //   queryFn: () => extensionApi.list(),
  //   enabled: canAssignExtensions && hasAgentRole && isCreateModalOpen,
  // });

  // const availableExtensions = (extensionsData?.data || []).filter(
  //   (ext: any) => ext.status === "available",
  // );

  // const assignExtensionMutation = useMutation({
  //   mutationFn: (payload: { user_id: string; extension: string }) =>
  //     extensionApi.assign(payload),
  //   onSuccess: () => {
  //     toast.success(
  //       t("users.userCreatedSuccessfully") + " (Extension assigned)",
  //     );
  //     closeCreateModal();
  //   },
  //   onError: (error: any) => {
  //     toast.warning(
  //       t("users.userCreatedSuccessfully") +
  //         " but failed to assign extension: " +
  //         getApiErrorMessage(error, "Error"),
  //     );
  //     closeCreateModal();
  //   },
  // });

  const createMutation = useMutation({
    mutationFn: (params: { data: typeof createFormData; avatar?: File }) =>
      userApi.create(params.data, params.avatar),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });

      // Extension assignment disabled — always take the non-assignment path.
      // const newUserId =
      //   response.data?.id ||
      //   (response as any)?.id ||
      //   (response as any)?.data?.user?.id;

      // if (
      //   canAssignExtensions &&
      //   hasAgentRole &&
      //   createFormData.extension &&
      //   newUserId
      // ) {
      //   assignExtensionMutation.mutate({
      //     user_id: newUserId,
      //     extension: createFormData.extension,
      //   });
      // } else {
      //   toast.success(t("users.userCreatedSuccessfully"));
      //   closeCreateModal();
      // }
      toast.success(t("users.userCreatedSuccessfully"));
      closeCreateModal();
    },
    onError: (error: any) => {
      const errorMessage = getApiFieldErrors(error);
      setCreateFormErrors(errorMessage);
      if (Object.keys(errorMessage).length > 0) {
        toast.error(t("errors.validationError"));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => userApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      setDeleteLoading(false);
      setShowDeleteConfirmation(false);
      toast.success(t("users.userDeletedSuccessfully"));
      closeDropdown();
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error || error.message || t("users.deleteFailed");
      setDeleteLoading(false);
      setShowDeleteConfirmation(false);
      toast.error(t("common.error"), {
        description: errorMessage,
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      userApi.adminPasswordReset(id, newPassword),
    onSuccess: () => {
      toast.success(
        t("users.passwordResetSuccessfully", {
          defaultValue: "Password reset successfully",
        }),
      );
      setShowPasswordForm(false);
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.error ||
          t("users.passwordResetFailed", {
            defaultValue: "Failed to reset password",
          }),
      );
    },
  });

  const openCreateModal = () => {
    setCreateFormData({
      email: "",
      username: "",
      password: "",
      first_name: "",
      last_name: "",
      phone: "",
      extension: "",
      department_id: "",
      location_id: "",
      department_ids: [],
      location_ids: [],
      classification_ids: [],
      role_ids: [],
      is_ad_user: false,
      nafath_login: false,
      national_id: "",
      bypass_login_totp: false,
      enable_login_totp: false,
    });
    setAvatarFile(null);
    setAvatarPreview(null);
    setCreateFormErrors({});
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setCreateFormData({
      email: "",
      username: "",
      password: "",
      first_name: "",
      last_name: "",
      phone: "",
      extension: "",
      department_id: "",
      location_id: "",
      department_ids: [],
      location_ids: [],
      classification_ids: [],
      role_ids: [],
      is_ad_user: false,
      nafath_login: false,
      national_id: "",
      bypass_login_totp: false,
      enable_login_totp: false,
    });
    setAvatarFile(null);
    setAvatarPreview(null);
    setCreateFormErrors({});
  };
  // const PHONE_REGEX = /^\+?\d+(?: \d+)*$/; //optional country code , allows spaces between numbers.
  const PHONE_REGEX = /^\+?\d+$/; // Optional country code (+), digits only.
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: UserFieldErrors = {};

    if (!createFormData.email.trim()) {
      errors.email = t("validation.fieldRequired", {
        field: t("users.email"),
      });
    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(createFormData.email.trim())
    ) {
      errors.email = t("auth.invalidEmail");
    }

    if (!createFormData.username.trim()) {
      errors.username = t("validation.fieldRequired", {
        field: t("users.username"),
      });
    } else if (
      !createFormData.is_ad_user &&
      !/^[a-zA-Z0-9]+$/.test(createFormData.username.trim())
    ) {
      errors.username = t("auth.usernameAlphanumericOnly", {
        defaultValue: "Username can only contain letters and numbers.",
      });
    }

    // AD users sign in through Active Directory: no password is stored.
    if (createFormData.is_ad_user) {
      // nothing to check
    } else if (!createFormData.password.trim()) {
      errors.password = t("validation.fieldRequired", {
        field: t("auth.password"),
      });
    } else if (!USER_PASSWORD_POLICY_REGEX.test(createFormData.password)) {
      errors.password = t("users.passwordPolicy");
    }

    if (USER_PHONE_REQUIRED && !createFormData.phone.trim()) {
      errors.phone = t("validation.fieldRequired", {
        field: t("users.phone"),
      });
    } else if (
      createFormData.phone.trim() &&
      !PHONE_REGEX.test(createFormData.phone.trim())
    ) {
      errors.phone = t("users.invalidPhone");
    }

    if (
      nafathUsersEnabled &&
      createFormData.nafath_login &&
      !NATIONAL_ID_REGEX.test(createFormData.national_id)
    ) {
      errors.national_id = t(
        "users.nationalIdInvalid",
        "Enter a 10-digit National ID starting with 1 (citizen) or 2 (Iqama).",
      );
    }

    setCreateFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error(t("errors.validationError"));
      return;
    }

    createMutation.mutate({
      data: {
        ...createFormData,
        national_id:
          nafathUsersEnabled && createFormData.nafath_login
            ? createFormData.national_id
            : "",
        password: createFormData.is_ad_user ? "" : createFormData.password,
        extension: "",
        phone: createFormData.phone.trim(),
        bypass_login_totp: showCreateBypassTotpToggle
          ? !!createFormData.bypass_login_totp
          : false,
        enable_login_totp: showCreateEnableTotpToggle
          ? !!createFormData.enable_login_totp
          : false,
      },
      avatar: avatarFile || undefined,
    });
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
  };

  const toggleCreateRole = (roleId: string) => {
    setCreateFormData((prev) => ({
      ...prev,
      role_ids: prev.role_ids.includes(roleId)
        ? prev.role_ids.filter((id) => id !== roleId)
        : [...prev.role_ids, roleId],
    }));
  };

  const openEditModal = (user: User) => {
    const classificationIds = user.classifications?.map((c) => c.id) || [];
    const locationIds = user.locations?.map((l) => l.id) || [];

    setEditingUser(user);
    setFormErrors({});
    setFormData({
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      username: user.username,
      phone: user.phone || "",
      extension: (user as any).extension || "",
      department_id: user.department_id || "",
      location_id: user.location_id || "",
      department_ids: user.departments?.map((d) => d.id) || [],
      location_ids: locationIds,
      classification_ids: classificationIds,
      role_ids: user.roles?.map((r) => r.id) || [],
      is_active: user.is_active,
      is_ad_user: !!user.is_ad_user,
      nafath_login: !!realNationalId(user.national_id),
      national_id: realNationalId(user.national_id),
      bypass_login_totp: user.bypass_login_totp ?? false,
      enable_login_totp: user.enable_login_totp ?? false,
    });
    setIsModalOpen(true);
    setActiveDropdown(null);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setFormData(initialFormData);
    setFormErrors({});
    setShowPasswordForm(false);
    setNewPassword("");
    setConfirmPassword("");
  };

  const openViewModal = (user: User) => {
    setViewingUser(user);
    setIsViewModalOpen(true);
    closeDropdown();
  };

  const closeViewModal = () => {
    setIsViewModalOpen(false);
    setViewingUser(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const errors: UserFieldErrors = {};

    if (!formData.username.trim()) {
      errors.username = t("validation.fieldRequired", {
        field: t("users.username"),
      });
    }
    if (USER_PHONE_REQUIRED && !formData.phone.trim()) {
      errors.phone = t("validation.fieldRequired", {
        field: t("users.phone"),
      });
    } else if (
      formData.phone.trim() &&
      !PHONE_REGEX.test(formData.phone.trim())
    ) {
      errors.phone = t("users.invalidPhone");
    }

    if (
      nafathUsersEnabled &&
      formData.nafath_login &&
      !NATIONAL_ID_REGEX.test(formData.national_id)
    ) {
      errors.national_id = t(
        "users.nationalIdInvalid",
        "Enter a 10-digit National ID starting with 1 (citizen) or 2 (Iqama).",
      );
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error(t("errors.validationError"));
      return;
    }

    let phoneChanged = false;
    if ((editingUser.phone || "").trim() !== formData.phone.trim()) {
      phoneChanged = true;
    }
    const payload: UpdateProfileRequest = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      username: formData.username,
      mobile_verified: phoneChanged ? false : editingUser.mobile_verified,
      phone: formData.phone.trim(),
      extension: "",
      department_id: formData.department_id || undefined,
      location_id: formData.location_id || undefined,
      department_ids: formData.department_ids,
      location_ids: formData.location_ids,
      classification_ids: formData.classification_ids,
      role_ids: formData.role_ids,
      is_active: formData.is_active,
      is_ad_user: formData.is_ad_user,
      // Only sent while Nafath is enabled; off = remove the National ID.
      national_id: nafathUsersEnabled
        ? formData.nafath_login
          ? formData.national_id
          : ""
        : undefined,
      bypass_login_totp: showEditBypassTotpToggle
        ? !!formData.bypass_login_totp
        : false,
      enable_login_totp: showEditEnableTotpToggle
        ? !!formData.enable_login_totp
        : false,
    } as any;

    updateMutation.mutate({ id: editingUser.id, data: payload });
  };

  const toggleRole = (roleId: string) => {
    setFormData((prev) => ({
      ...prev,
      role_ids: prev.role_ids.includes(roleId)
        ? prev.role_ids.filter((id) => id !== roleId)
        : [...prev.role_ids, roleId],
    }));
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const blob = await userApi.export();
      const jsonText = await blob.text();
      const users = JSON.parse(jsonText);
      const resolveNames = (ids: unknown, map: Record<string, string>) =>
        ids instanceof Array
          ? ids
              .map((id: string) => map[id] || id)
              .filter(Boolean)
              .join(", ")
          : "";
      const workbook = new (await loadExcelJS()).Workbook();
      const worksheet = workbook.addWorksheet("Users");

      worksheet.columns = [
        { header: "username", key: "username", width: 20 },
        { header: "email", key: "email", width: 30 },
        { header: "first_name", key: "first_name", width: 20 },
        { header: "last_name", key: "last_name", width: 20 },
        { header: "phone", key: "phone", width: 20 },
        { header: "departments", key: "departments", width: 40 },
        { header: "locations", key: "locations", width: 40 },
        { header: "classifications", key: "classifications", width: 40 },
        { header: "roles", key: "roles", width: 40 },
        { header: "is_active", key: "is_active", width: 10 },
        { header: "is_super_admin", key: "is_super_admin", width: 16 },
        { header: "extension", key: "extension", width: 14 },
        {
          header: "last_login",
          key: "last_login",
          width: 20,
          style: { numFmt: "yyyy-mm-dd hh:mm" },
        },
        {
          header: "account_created",
          key: "account_created",
          width: 20,
          style: { numFmt: "yyyy-mm-dd hh:mm" },
        },
      ];
      // Excel stores dates without a timezone and ExcelJS writes them as
      // UTC, so shift to the viewer's local time to match the user details
      // view. Missing/invalid dates stay blank like other empty fields.
      const excelDate = (v: unknown): Date | "" => {
        if (!v) return "";
        const d = new Date(String(v));
        if (Number.isNaN(d.getTime())) return "";
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      };
      users.forEach((u: Record<string, unknown>) => {
        worksheet.addRow({
          username: u.username,
          email: u.email,
          first_name: u.first_name,
          last_name: u.last_name,
          phone: u.phone,
          departments: resolveNames(u.department_ids, departmentNameMap),
          locations: resolveNames(u.location_ids, locationNameMap),
          classifications: resolveNames(
            u.classification_ids,
            classificationNameMap,
          ),
          roles: resolveNames(u.role_ids, roleNameMap),
          is_active: u.is_active ? "Yes" : "No",
          is_super_admin: u.is_super_admin ? "Yes" : "No",
          extension: u.extension || "",
          last_login: excelDate(u.last_login_at),
          account_created: excelDate(u.created_at),
        });
      });

      const excelBuffer = await workbook.xlsx.writeBuffer();
      const excelBlob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(
        excelBlob,
        `users_export_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJson = async () => {
    try {
      setIsExporting(true);
      const blob = await userApi.export();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `users_export_${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const normalizeImportHeader = (header: string | undefined) => {
    if (!header) return "";

    return header
      .toString()
      .trim()
      .replace(/\s*\((required|optional)\)\s*$/i, "")
      .replace(/\s+/g, "_")
      .toLowerCase();
  };

  const isImportMetadataRow = (
    row: Record<string, string | number | boolean | null | undefined>,
  ) => {
    const values = Object.values(row).filter(
      (value) => value !== undefined && value !== null && value !== "",
    );

    if (values.length === 0) return true;

    return values.every((value) => {
      const normalized = String(value).trim().toLowerCase();
      return (
        normalized === "(required)" ||
        normalized === "(optional)" ||
        normalized === "required" ||
        normalized === "optional"
      );
    });
  };

  const handleDownloadTemplate = async () => {
    const workbook = new (await loadExcelJS()).Workbook();

    const worksheet = workbook.addWorksheet("Users");

    worksheet.columns = [
      { header: "username (Required)", key: "username", width: 20 },
      { header: "email (Required)", key: "email", width: 20 },
      { header: "first_name (Optional)", key: "first_name", width: 20 },
      { header: "last_name (Optional)", key: "last_name", width: 20 },
      {
        header: USER_PHONE_REQUIRED ? "phone (Required)" : "phone (Optional)",
        key: "phone",
        width: 20,
      },
      { header: "extension (Optional)", key: "extension", width: 20 },
    ];

    const excelBuffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, "users_import_template.xlsx");
  };

  const closeImportModal = () => {
    if (isImporting) return;
    setIsImportModalOpen(false);
    setImportFile(null);
  };
  const handleConfirmDelete = () => {
    setDeleteLoading(true);
    const user = filteredUsers?.find((u: User) => u.id === activeDropdown);
    if (user) {
      deleteMutation.mutate(user.id);
    }
  };

  const handleImportFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      const name = file.name.toLowerCase();
      if (!name.endsWith(".json") && !name.endsWith(".xlsx")) {
        toast.error(
          t("users.validJsonOrExcelRequired", {
            defaultValue:
              "Please select a valid JSON (.json) or Excel (.xlsx) file",
          }),
        );
        event.target.value = "";
        setImportFile(null);
        return;
      }
    }
    setImportFile(file);
  };

  const validateImportRows = (
    rows: Array<{ username?: string; email?: string; phone?: string }>,
  ): string[] => {
    const errors: string[] = [];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    const usernameSet = new Map<string, number[]>();
    const emailSet = new Map<string, number[]>();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;
      const rowLabel = `Row ${rowNum}`;

      if (!row.username?.trim()) {
        errors.push(
          `${rowLabel}: ${t("users.importUsernameRequired", { defaultValue: "Username is required" })}`,
        );
      } else if (!usernameRegex.test(row.username.trim())) {
        errors.push(
          `${rowLabel}: "${row.username}" - ${t("auth.usernameInvalidChars", { defaultValue: "Username can only contain letters, numbers, and underscores" })}`,
        );
      }
      if (!row.email?.trim()) {
        errors.push(
          `${rowLabel}: ${t("users.importEmailRequired", { defaultValue: "Email is required" })}`,
        );
      } else if (!emailRegex.test(row.email.trim())) {
        errors.push(
          `${rowLabel}: "${row.email}" - ${t("auth.invalidEmail", { defaultValue: "Invalid email format" })}`,
        );
      }

      if (USER_PHONE_REQUIRED && !row.phone?.trim()) {
        errors.push(
          `${rowLabel}: ${t("users.importPhoneRequired", { defaultValue: "Phone is required" })}`,
        );
      } else if (row.phone?.trim() && !PHONE_REGEX.test(row.phone.trim())) {
        errors.push(
          `${rowLabel}: "${row.phone}" - ${t("users.invalidPhone", { defaultValue: "Invalid phone format" })}`,
        );
      }

      if (row.username?.trim()) {
        const existing = usernameSet.get(row.username.trim()) || [];
        existing.push(rowNum);
        usernameSet.set(row.username.trim(), existing);
      }
      if (row.email?.trim()) {
        const existing = emailSet.get(row.email.trim()) || [];
        existing.push(rowNum);
        emailSet.set(row.email.trim(), existing);
      }
    }

    for (const [username, rows] of usernameSet) {
      if (rows.length > 1) {
        errors.push(
          t("users.importDuplicateUsername", {
            defaultValue: `Duplicate username "${username}" found in rows: ${rows.join(", ")}`,
          }),
        );
      }
    }
    for (const [email, rows] of emailSet) {
      if (rows.length > 1) {
        errors.push(
          t("users.importDuplicateEmail", {
            defaultValue: `Duplicate email "${email}" found in rows: ${rows.join(", ")}`,
          }),
        );
      }
    }

    return errors;
  };

  const handleImport = async () => {
    if (!importFile) return;
    try {
      setIsImporting(true);
      let jsonRows: Array<{
        username: string;
        email: string;
        first_name: string;
        last_name: string;
        phone: string;
        extension: string;
        is_active: boolean;
        is_super_admin: boolean;
      }>;
      if (importFile.name.toLowerCase().endsWith(".xlsx")) {
        const arrayBuffer = await importFile.arrayBuffer();
        const workbook = new (await loadExcelJS()).Workbook();
        await workbook.xlsx.load(arrayBuffer);
        const worksheet = workbook.getWorksheet(1);
        if (!worksheet) {
          throw new Error("Worksheet not found");
        }

        //sheet to json
        const headers: string[] = [];
        worksheet.getRow(1).eachCell((cell) => {
          headers.push(cell.text ?? "");
        });
        //building rows
        const rows: Record<string, string>[] = [];

        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;

          const obj: Record<string, string> = {};
          headers.forEach((header, index) => {
            obj[header] = row.getCell(index + 1).text || "";
          });

          rows.push(obj);
        });

        const normalizedRows = (rows || [])
          .filter((row) => !isImportMetadataRow(row))
          .map((row) => {
            const normalizedRow: Record<string, string> = {};

            Object.entries(row).forEach(([key, value]) => {
              const normalizedKey = normalizeImportHeader(key);
              if (normalizedKey) {
                normalizedRow[normalizedKey] = String(value ?? "");
              }
            });

            return normalizedRow;
          });

        jsonRows = normalizedRows.map((row) => ({
          username: row.username || "",
          email: row.email || "",
          first_name: row.first_name || "",
          last_name: row.last_name || "",
          phone: row.phone || "",
          extension: row.extension || "",
          is_active: true,
          is_super_admin: false,
        }));
      } else {
        const text = await importFile.text();
        jsonRows = JSON.parse(text);
      }

      if (jsonRows.length === 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import users",
          error_type: "invalid_file",
          message: "No data found in the import file",
          related_type: "import_file",
          related_label: importFile.name,
        });
        setImportResult({
          imported: 0,
          skipped: 0,
          total: 0,
          errors: [
            t("users.importEmptyFile", {
              defaultValue:
                "No data found in file. Please ensure the file contains user records.",
            }),
          ],
        } as UserImportResult);
        return;
      }

      const validationErrors = validateImportRows(jsonRows);
      const clientSkipped: string[] = [];

      const validRows = jsonRows.filter((row, i) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const usernameRegex = /^[a-zA-Z0-9_]+$/;
        const rowNum = i + 1;
        const rowErrors: string[] = [];

        if (!row.email?.trim() || !emailRegex.test(row.email.trim())) {
          rowErrors.push(
            `Row ${rowNum}: "${row.email || ""}" - Enter a valid email address`,
          );
        }
        if (!row.username?.trim() || !usernameRegex.test(row.username.trim())) {
          rowErrors.push(
            `Row ${rowNum}: "${row.username || ""}" - Invalid username`,
          );
        }
        if (USER_PHONE_REQUIRED && !row.phone?.trim()) {
          rowErrors.push(`Row ${rowNum}: Phone number is required`);
        } else if (row.phone?.trim() && !PHONE_REGEX.test(row.phone.trim())) {
          rowErrors.push(
            `Row ${rowNum}: "${row.phone}" - Invalid phone number`,
          );
        }

        if (rowErrors.length > 0) {
          clientSkipped.push(...rowErrors);
          return false;
        }
        return true;
      });

      if (clientSkipped.length > 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import users",
          error_type: "row_failed",
          severity: "low",
          message: `${clientSkipped.length} row error(s) in the import file`,
          details: clientSkipped.slice(0, 20).join("\n"),
          related_type: "import_file",
          related_label: importFile.name,
        });
      }

      if (validRows.length === 0) {
        setImportResult({
          imported: 0,
          skipped: jsonRows.length,
          total: jsonRows.length,
          errors: validationErrors,
        } as UserImportResult);
        return;
      }

      const jsonBlob = new Blob([JSON.stringify(validRows, null, 2)], {
        type: "application/json",
      });
      const jsonFile = new File([jsonBlob], "users_import.json", {
        type: "application/json",
      });

      const result = await userApi.import(jsonFile);
      const data = result.data as UserImportResult;
      setImportResult({
        imported: data.imported,
        skipped: data.skipped + clientSkipped.length,
        total: jsonRows.length,
        errors: [...clientSkipped, ...data.errors],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      setIsImportModalOpen(false);
      setImportFile(null);
    } catch (importError) {
      console.error("Import failed:", importError);
      // File could not be read/parsed in the browser, so the API never saw it.
      // (Server-side failures are already logged by the backend.)
      if (!axios.isAxiosError(importError)) {
        void errorLogApi.Report({
          module: "import",
          action: "Import users",
          error_type: "invalid_file",
          message:
            importError instanceof Error
              ? importError.message
              : "The import file could not be read",
          related_type: "import_file",
          related_label: importFile.name,
        });
      }
      toast.error(t("users.importFailed"));
    } finally {
      setIsImporting(false);
    }
  };

  const getSortedDepartments = (departments?: Department[]) => {
    if (!departments?.length) return [];

    return [...departments].sort((a, b) => {
      const aMatch = currentUser?.departments?.some((dept) => dept.id === a.id);

      const bMatch = currentUser?.departments?.some((dept) => dept.id === b.id);

      return Number(bMatch) - Number(aMatch);
    });
  };

  const filteredUsers = useMemo(() => {
    return (
      data?.data?.map((user) => ({
        ...user,
        departments: getSortedDepartments(user.departments),
      })) ?? []
    );
  }, [data?.data, currentUser?.departments]);

  const totalPages = data?.total_pages ?? 1;

  if (error) {
    return (
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[hsl(var(--destructive)/0.1)] rounded-2xl flex items-center justify-center mb-4">
            <XCircle className="w-8 h-8 text-[hsl(var(--destructive))]" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("users.failedToLoad")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6 text-center max-w-sm">
            {t("users.errorLoading")}
          </p>
          <Button
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t("common.tryAgain")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
              <UsersIcon className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("users.title")}
            </h1>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {t("users.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-start lg:justify-end gap-3">
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MoreHorizontal className="w-4 h-4" />}
              rightIcon={
                <ChevronDown
                  className={cn(
                    "w-4 h-4 transition-transform",
                    isActionsMenuOpen && "rotate-180",
                  )}
                />
              }
              onClick={() => setIsActionsMenuOpen((v) => !v)}
            >
              {t("common.moreActions", { defaultValue: "More Actions" })}
            </Button>
            {isActionsMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-[60]"
                  onClick={() => setIsActionsMenuOpen(false)}
                />
                <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-72 bg-[hsl(var(--card))] rounded-xl shadow-xl border border-[hsl(var(--border))] py-1.5 z-[70] animate-scale-in origin-top-right">
                  <button
                    onClick={() => {
                      setIsActionsMenuOpen(false);
                      handleExport();
                    }}
                    disabled={isExporting}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    {isExporting
                      ? t("common.exporting")
                      : t("common.exportExcel")}
                  </button>
                  <button
                    onClick={() => {
                      setIsActionsMenuOpen(false);
                      handleExportJson();
                    }}
                    disabled={isExporting}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    {isExporting
                      ? t("common.exporting")
                      : t("common.exportJson")}
                  </button>
                  <div className="my-1 border-t border-[hsl(var(--border))]" />
                  <button
                    onClick={() => {
                      setIsActionsMenuOpen(false);
                      handleDownloadTemplate();
                    }}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    {t("users.downloadTemplate", {
                      defaultValue: "Download User Import Template",
                    })}
                  </button>
                </div>
              </>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload className="w-4 h-4" />}
            onClick={() => setIsImportModalOpen(true)}
          >
            {t("common.import")}
          </Button>
          {canCreateUser && (
            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openCreateModal}
            >
              {t("users.addUser")}
            </Button>
          )}
          {canCreateUser && adDirectoryEnabled && (
            <Button
              leftIcon={<Building2 className="w-4 h-4" />}
              onClick={async () => {
                setIsADModalOpen(true);
                setAdUsersLoading(true);
                setAdSearchQuery("");
                try {
                  const res = await ldapApi.fetchUsers();
                  if (res.success && res.data) {
                    setAdUsers(res.data);
                  }
                } catch {
                  toast.error("Failed to fetch Active Directory users");
                } finally {
                  setAdUsersLoading(false);
                }
              }}
              variant="outline"
            >
              {t("users.AddAdUser")}
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm">
        <div className="p-4 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-5 h-5" />
            <input
              type="text"
              placeholder={t("users.searchPlaceholder")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-12 pr-4 py-3 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] focus:bg-[hsl(var(--background))] transition-all text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFilterOpen((v) => !v)}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border transition-all",
                isFilterOpen || activeFilterCount > 0
                  ? "bg-[hsl(var(--primary)/0.1)] border-[hsl(var(--primary)/0.3)] text-[hsl(var(--primary))]"
                  : "bg-transparent border-[hsl(var(--border))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]",
              )}
            >
              <Filter className="w-4 h-4" />
              {t("common.filter")}
              {activeFilterCount > 0 && (
                <span className="flex items-center justify-center w-5 h-5 text-xs font-bold bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-full">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.1)] rounded-lg border border-transparent transition-all"
              >
                <X className="w-3.5 h-3.5" />
                {t("common.clear")}
              </button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              isLoading={isFetching}
              leftIcon={
                !isFetching ? <RefreshCw className="w-4 h-4" /> : undefined
              }
            >
              {t("common.refresh")}
            </Button>
          </div>
        </div>

        {/* Filter Panel */}
        {isFilterOpen && (
          <div className="border-t border-[hsl(var(--border))] p-5 space-y-5">
            {/* Roles — flat chips */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> {t("users.roles")}
                  {filterRoleIds.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded">
                      {filterRoleIds.length}
                    </span>
                  )}
                </p>
                {filterRoleIds.length > 0 && (
                  <button
                    onClick={() => {
                      setFilterRoleIds([]);
                      setPage(1);
                    }}
                    className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                  >
                    {t("common.clear")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {rolesData?.data?.map((role: Role) => (
                  <button
                    key={role.id}
                    onClick={() => toggleRoleId(role.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                      filterRoleIds.includes(role.id)
                        ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] border-[hsl(var(--primary)/0.3)]"
                        : "bg-[hsl(var(--muted)/0.5)] text-[hsl(var(--foreground))] border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]",
                    )}
                  >
                    {filterRoleIds.includes(role.id) && (
                      <Check className="inline w-3 h-3 mr-1" />
                    )}
                    {role.is_department_manager && (
                      <Crown className="inline w-3 h-3 mr-1 text-indigo-500" />
                    )}
                    {role.name}
                  </button>
                ))}
                {!rolesData?.data?.length && (
                  <span className="text-xs text-[hsl(var(--muted-foreground))]">
                    {t("users.noRolesAvailable")}
                  </span>
                )}
              </div>
            </div>

            {/* Tree selects — 3-column grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Departments */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />{" "}
                    {t("users.department")}
                    {filterDepartmentIds.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-[hsl(var(--accent)/0.2)] text-[hsl(var(--accent-foreground))] rounded">
                        {filterDepartmentIds.length}
                      </span>
                    )}
                  </p>
                  {filterDepartmentIds.length > 0 && (
                    <button
                      onClick={() => {
                        setFilterDepartmentIds([]);
                        setPage(1);
                      }}
                      className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                    >
                      {t("common.clear")}
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                  <input
                    type="text"
                    placeholder={t("incidents.searchDepartments")}
                    value={deptSearch}
                    onChange={(e) => setDeptSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-1 focus:ring-[hsl(var(--primary)/0.3)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                </div>
                <div>
                  <HierarchicalTreeSelect
                    data={filteredDepartmentsTree}
                    selectedIds={filterDepartmentIds}
                    onSelectionChange={(ids) => {
                      setFilterDepartmentIds(ids);
                      setPage(1);
                    }}
                    emptyMessage="No departments found"
                    colorScheme="accent"
                    maxHeight="220px"
                  />
                </div>
              </div>

              {/* Locations */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> {t("users.location")}
                    {filterLocationIds.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-[hsl(var(--success)/0.2)] text-[hsl(var(--success))] rounded">
                        {filterLocationIds.length}
                      </span>
                    )}
                  </p>
                  {filterLocationIds.length > 0 && (
                    <button
                      onClick={() => {
                        setFilterLocationIds([]);
                        setPage(1);
                      }}
                      className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                    >
                      {t("common.clear")}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                  <input
                    type="text"
                    placeholder={t("users.searchLocations")}
                    value={locSearch}
                    onChange={(e) => setLocSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-1 focus:ring-[hsl(var(--primary)/0.3)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                </div>
                <div>
                  <HierarchicalTreeSelect
                    data={filteredLocationsTree}
                    selectedIds={filterLocationIds}
                    onSelectionChange={(ids) => {
                      setFilterLocationIds(ids);
                      setPage(1);
                    }}
                    emptyMessage="No locations found"
                    colorScheme="success"
                    maxHeight="220px"
                  />
                </div>
              </div>

              {/* Classifications */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider flex items-center gap-1.5">
                    <FolderTree className="w-3.5 h-3.5" />{" "}
                    {t("users.classifications")}
                    {filterClassificationIds.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-[hsl(var(--warning)/0.2)] text-[hsl(var(--warning))] rounded">
                        {filterClassificationIds.length}
                      </span>
                    )}
                  </p>
                  {filterClassificationIds.length > 0 && (
                    <button
                      onClick={() => {
                        setFilterClassificationIds([]);
                        setPage(1);
                      }}
                      className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                    >
                      {t("common.clear")}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                  <input
                    type="text"
                    placeholder={t("users.searchClassifications")}
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-1 focus:ring-[hsl(var(--primary)/0.3)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                </div>
                <div>
                  <HierarchicalTreeSelect
                    data={filteredClassificationsTree}
                    selectedIds={filterClassificationIds}
                    onSelectionChange={(ids) => {
                      setFilterClassificationIds(ids);
                      setPage(1);
                    }}
                    emptyMessage="No classifications found"
                    colorScheme="warning"
                    maxHeight="220px"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--primary)/0.1)] rounded-2xl mb-4">
              <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("users.loadingUsers")}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))]">
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.user")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.email")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.extension")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.phone")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.roles")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.department")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.location")}
                      </span>
                    </th>
                    <th className="px-6 py-4 text-start">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("users.status")}
                      </span>
                    </th>
                    <th className="sticky right-0 z-10 bg-[hsl(var(--card))] px-6 py-4 text-right">
                      <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("common.actions")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))]">
                  {filteredUsers?.map((user: User) => (
                    <tr
                      key={user.id}
                      className="hover:bg-[hsl(var(--muted)/0.5)] transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          {user.avatar ? (
                            <img
                              src={user.avatar}
                              alt={user.username}
                              className="w-10 h-10 rounded-xl object-cover ring-2 ring-[hsl(var(--border))]"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center ring-2 ring-[hsl(var(--primary)/0.2)]">
                              <span className="text-[hsl(var(--primary-foreground))] text-sm font-semibold">
                                {user.first_name?.[0] || user.username[0]}
                              </span>
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-[hsl(var(--foreground))] flex items-center gap-2">
                              {user.first_name} {user.last_name}
                              {user.is_ad_user && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-700 rounded-full">
                                  <Building2 className="w-3 h-3" />
                                  AD
                                </span>
                              )}
                              {realNationalId(user.national_id) && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded-full"
                                  title={t(
                                    "users.nafathBadgeTitle",
                                    "Can sign in with Nafath",
                                  )}
                                >
                                  <Fingerprint className="w-3 h-3" />
                                  {t("users.nafathBadge", "Nafath")}
                                </span>
                              )}
                            </p>
                            <p className="text-sm text-[hsl(var(--muted-foreground))]">
                              @{user.username}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Mail className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                          <span className="text-sm text-[hsl(var(--foreground))] truncate max-w-[200px]">
                            {user.email}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {(user as any).extension ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded-lg">
                            <Phone className="w-3 h-3" />
                            Ext.{" "}
                            <CallablePhone
                              number={(user as any).extension}
                              showIcon={false}
                            />
                          </span>
                        ) : (
                          <span className="text-sm text-[hsl(var(--muted-foreground))]">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {user.phone ? (
                          <div className="flex items-center gap-2">
                            {/* the + sign goes to the end when changing to arabic so adding dir="ltr" */}
                            <CallablePhone
                              number={user.phone}
                              className="text-sm"
                            />
                          </div>
                        ) : (
                          <span className="text-sm text-[hsl(var(--muted-foreground))]">
                            {t("users.noPhone")}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {user.is_super_admin && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-lg shadow-sm">
                              <Shield className="w-3 h-3" />
                              {t("profile.superAdmin")}
                            </span>
                          )}
                          {user.roles?.slice(0, 2).map((role) => (
                            <span
                              key={role.id}
                              className="px-2 py-1 text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded-lg inline-flex items-center gap-1"
                            >
                              {role.is_department_manager && (
                                <Crown className="w-3 h-3 text-indigo-500" />
                              )}
                              {getLocalizedName(role)}
                            </span>
                          ))}
                          {(user.roles?.length || 0) > 2 && (
                            <span className="px-2 py-1 text-xs font-medium bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-lg">
                              +{user.roles!.length - 2}
                            </span>
                          )}
                          {!user.is_super_admin &&
                            (!user.roles || user.roles.length === 0) && (
                              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                {t("users.noRoles")}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {user.departments && user.departments.length > 0 ? (
                            <>
                              {user.departments.slice(0, 2).map((dept) => (
                                <span
                                  key={dept.id}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-[hsl(var(--accent)/0.1)] rounded-lg"
                                >
                                  <Building2 className="w-3 h-3" />
                                  {getLocalizedName(dept)}
                                </span>
                              ))}
                              {user.departments.length > 2 && (
                                <span className="px-2 py-1 text-xs font-medium bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-lg">
                                  +{user.departments.length - 2}
                                </span>
                              )}
                            </>
                          ) : user.department ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs  bg-[hsl(var(--accent)/0.1)] rounded-lg">
                              <Building2 className="w-3 h-3" />
                              {getLocalizedName(user.department)}
                            </span>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              —
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {user.locations && user.locations.length > 0 ? (
                            <>
                              {user.locations.slice(0, 2).map((loc) => (
                                <span
                                  key={loc.id}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))] rounded-lg"
                                >
                                  <MapPin className="w-3 h-3" />
                                  {getLocalizedName(loc)}
                                </span>
                              ))}
                              {user.locations.length > 2 && (
                                <span className="px-2 py-1 text-xs font-medium bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-lg">
                                  +{user.locations.length - 2}
                                </span>
                              )}
                            </>
                          ) : user.location ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))] rounded-lg">
                              <MapPin className="w-3 h-3" />
                              {getLocalizedName(user.location)}
                            </span>
                          ) : (
                            <span className="text-sm text-[hsl(var(--muted-foreground))]">
                              —
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))] rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t("users.active")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-full">
                            <XCircle className="w-3.5 h-3.5" />
                            {t("users.inactive")}
                          </span>
                        )}
                      </td>
                      <td className="sticky right-0 z-10 bg-[hsl(var(--card))] group-hover:bg-[hsl(var(--muted))] px-6 py-4 text-right transition-colors">
                        <button
                          id={`action-btn-${user.id}`}
                          onClick={() => handleDropdownToggle(user.id)}
                          className="p-2 rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto hover:bg-[hsl(var(--muted))] transition-opacity"
                        >
                          <MoreHorizontal className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-[hsl(var(--border))] flex flex-col sm:flex-row items-center justify-between gap-4 bg-[hsl(var(--muted)/0.3)]">
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {t("common.showing")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {(page - 1) * limit + 1}
                </span>{" "}
                {t("users.to")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {Math.min(page * limit, data?.total_items || 0)}
                </span>{" "}
                {t("common.of")}{" "}
                <span className="font-semibold text-[hsl(var(--foreground))]">
                  {data?.total_items || 0}
                </span>{" "}
                {t("users.users")}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-5 h-5 rtl:-rotate-180" />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={cn(
                          "w-10 h-10 rounded-lg text-sm font-semibold transition-all",
                          page === pageNum
                            ? "bg-linear-to-br from-primary to-accent text-[hsl(var(--primary-foreground))] shadow-lg shadow-[hsl(var(--primary)/0.3)]"
                            : "text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] hover:border-[hsl(var(--border))] border border-transparent",
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-5 h-5 rtl:-rotate-180" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Action Dropdown - rendered as fixed portal */}
      {activeDropdown && dropdownPosition && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={closeDropdown} />
          <div
            className="fixed w-48 bg-[hsl(var(--card))] rounded-xl shadow-xl border border-[hsl(var(--border))] py-1.5 z-[70] animate-scale-in origin-top-right"
            style={{
              top: dropdownPosition.top,
              ...(i18n.language === "ar"
                ? { left: dropdownPosition.left }
                : { right: dropdownPosition.right }),
            }}
          >
            <button
              onClick={() => {
                const user = filteredUsers?.find(
                  (u: User) => u.id === activeDropdown,
                );
                if (user) {
                  openViewModal(user);
                }
              }}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
            >
              <Eye className="w-4 h-4" />
              {t("users.viewDetails")}
            </button>
            <button
              onClick={() => {
                const user = filteredUsers?.find(
                  (u: User) => u.id === activeDropdown,
                );
                if (user) {
                  openEditModal(user);
                  closeDropdown();
                }
              }}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
            >
              <Edit2 className="w-4 h-4" />
              {t("users.editUser")}
            </button>
            <div className="my-1 border-t border-[hsl(var(--border))]" />
            <button
              onClick={() => {
                setShowDeleteConfirmation(true);
              }}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.1)] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              {t("users.deleteUser")}
            </button>
          </div>
        </>
      )}

      {/* Edit User Modal */}
      {isModalOpen && editingUser && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  <UsersIcon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("users.editUser")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {editingUser.email}
                  </p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleSubmit}
              className="overflow-y-auto max-h-[calc(90vh-140px)]"
              noValidate
            >
              <div className="p-6 space-y-5">
                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.firstName")}
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.firstNamePlaceholder")}
                      value={formData.first_name}
                      onChange={(e) =>
                        setFormData({ ...formData, first_name: e.target.value })
                      }
                      className={getInputClassName()}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.lastName")}
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.lastNamePlaceholder")}
                      value={formData.last_name}
                      onChange={(e) =>
                        setFormData({ ...formData, last_name: e.target.value })
                      }
                      className={getInputClassName()}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.username")}{" "}
                      <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.usernamePlaceholder")}
                      value={formData.username}
                      onChange={(e) => {
                        setFormData({ ...formData, username: e.target.value });
                        if (formErrors.username || formErrors.form) {
                          setFormErrors((prev) => ({
                            ...prev,
                            username: undefined,
                            form: undefined,
                          }));
                        }
                      }}
                      className={getInputClassName(
                        !!formErrors?.username,
                        "font-mono",
                      )}
                    />
                    {renderFieldError(formErrors?.username)}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.phone")}{" "}
                      <span className="text-destructive">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.phonePlaceholder")}
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      className={getInputClassName(!!formErrors?.phone)}
                    />
                    {renderFieldError(formErrors?.phone)}
                  </div>
                </div>

                {/* Password Reset */}
                {canPasswordReset &&
                  canUpdateUser &&
                  !editingUser?.is_ad_user && (
                    <div className="border border-[hsl(var(--border))] rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPasswordForm(!showPasswordForm);
                          setNewPassword("");
                          setConfirmPassword("");
                        }}
                        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted)/0.5)] transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Key className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                          <span>
                            {t("users.resetPassword", {
                              defaultValue: "Reset Password",
                            })}
                          </span>
                        </div>
                        <ChevronDown
                          className={cn(
                            "w-4 h-4 text-[hsl(var(--muted-foreground))] transition-transform",
                            showPasswordForm && "rotate-180",
                          )}
                        />
                      </button>
                      {showPasswordForm && (
                        <div className="px-4 pb-4 space-y-3 border-t border-[hsl(var(--border))] pt-3">
                          <div>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                              {t("users.newPassword", {
                                defaultValue: "New Password",
                              })}
                            </label>
                            <div className="relative">
                              <input
                                type={showNewPassword ? "text" : "password"}
                                placeholder="••••••••"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full px-4 py-2.5 pr-10 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setShowNewPassword(!showNewPassword)
                                }
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                              >
                                {showNewPassword ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                              {t("users.confirmPassword", {
                                defaultValue: "Confirm Password",
                              })}
                            </label>
                            <div className="relative">
                              <input
                                type={showConfirmPassword ? "text" : "password"}
                                placeholder="••••••••"
                                value={confirmPassword}
                                onChange={(e) =>
                                  setConfirmPassword(e.target.value)
                                }
                                className="w-full px-4 py-2.5 pr-10 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setShowConfirmPassword(!showConfirmPassword)
                                }
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                              >
                                {showConfirmPassword ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                          {newPassword && (
                            <PasswordChecklist
                              requirements={adminResetPasswordRequirements}
                            />
                          )}
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              disabled={
                                !isAdminResetPasswordValid ||
                                !doAdminResetPasswordsMatch ||
                                resetPasswordMutation.isPending
                              }
                              onClick={() => {
                                if (!newPassword) {
                                  toast.error(
                                    t("users.passwordRequired", {
                                      defaultValue: "Password is required",
                                    }),
                                  );
                                  return;
                                }
                                if (!isAdminResetPasswordValid) {
                                  toast.error(t("users.passwordPolicy"));
                                  return;
                                }
                                if (newPassword !== confirmPassword) {
                                  toast.error(
                                    t("users.passwordsDoNotMatch", {
                                      defaultValue: "Passwords do not match",
                                    }),
                                  );
                                  return;
                                }
                                resetPasswordMutation.mutate({
                                  id: editingUser!.id,
                                  newPassword,
                                });
                              }}
                              isLoading={resetPasswordMutation.isPending}
                              leftIcon={
                                !resetPasswordMutation.isPending ? (
                                  <Key className="w-3.5 h-3.5" />
                                ) : undefined
                              }
                            >
                              {resetPasswordMutation.isPending
                                ? t("users.resetting", {
                                    defaultValue: "Resetting...",
                                  })
                                : t("users.updatePassword", {
                                    defaultValue: "Update Password",
                                  })}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {/* Departments (Hierarchical Multi-select) */}
                <HierarchicalTreeSelect
                  data={scopedDepartmentsTree}
                  selectedIds={formData.department_ids}
                  onSelectionChange={async (ids) => {
                    const seq = ++editDeptLookupSeqRef.current;
                    setFormData((prev) => ({ ...prev, department_ids: ids }));
                    setEditDeptLoading(true);

                    // Auto-populate classifications and locations from departments
                    try {
                      const allClassifications = new Set<string>();
                      const allLocations = new Set<string>();

                      const depts = await Promise.all(
                        ids.map((deptId) => departmentApi.getById(deptId)),
                      );
                      for (const dept of depts) {
                        if (dept.success && dept.data) {
                          // Add department's classifications
                          dept.data.classifications?.forEach((c) =>
                            allClassifications.add(c.id),
                          );
                          // Add department's locations
                          dept.data.locations?.forEach((l) =>
                            allLocations.add(l.id),
                          );
                        }
                      }

                      // Discard this result if a newer selection change has
                      // started since — prevents a stale response from
                      // overwriting the latest classification/location lists.
                      if (seq !== editDeptLookupSeqRef.current) return;

                      setFormData((prev) => ({
                        ...prev,
                        department_ids: ids,
                        classification_ids: limitIdsToScope(
                          Array.from(allClassifications),
                          scopedClassificationIds,
                        ),
                        location_ids: limitIdsToScope(
                          Array.from(allLocations),
                          scopedLocationIds,
                        ),
                      }));
                    } catch (error) {
                      console.error(
                        "Error fetching department details:",
                        error,
                      );
                      if (seq !== editDeptLookupSeqRef.current) return;
                      setFormData((prev) => ({ ...prev, department_ids: ids }));
                    } finally {
                      if (seq === editDeptLookupSeqRef.current) {
                        setEditDeptLoading(false);
                      }
                    }
                  }}
                  label={t("users.departments")}
                  icon={
                    <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  }
                  emptyMessage={t("users.noDepartmentsAvailable")}
                  colorScheme="accent"
                  maxHeight="180px"
                />

                {/* Locations (Hierarchical Multi-select) */}
                <div className="relative">
                  <HierarchicalTreeSelect
                    data={scopedLocationsTree}
                    selectedIds={formData.location_ids}
                    onSelectionChange={(ids) =>
                      setFormData({ ...formData, location_ids: ids })
                    }
                    label={t("users.locations")}
                    icon={
                      <MapPin className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    }
                    emptyMessage={t("users.noLocationsAvailable")}
                    colorScheme="success"
                    maxHeight="180px"
                  />
                  {editDeptLoading && (
                    <div className="absolute inset-0 bg-[hsl(var(--background)/0.6)] rounded-xl flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
                    </div>
                  )}
                </div>

                {/* Classifications (Hierarchical Multi-select) */}
                <div className="relative">
                  <HierarchicalTreeSelect
                    data={scopedClassificationsTree}
                    selectedIds={formData.classification_ids}
                    onSelectionChange={(ids) =>
                      setFormData({ ...formData, classification_ids: ids })
                    }
                    label={t("users.classifications")}
                    icon={
                      <FolderTree className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    }
                    emptyMessage={t("users.noClassificationsAvailable")}
                    colorScheme="warning"
                    maxHeight="180px"
                    hierarchyType="classification"
                  />
                  {editDeptLoading && (
                    <div className="absolute inset-0 bg-[hsl(var(--background)/0.6)] rounded-xl flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
                    </div>
                  )}
                </div>

                {/* Roles */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Shield className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    <label className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {t("users.roles")}
                    </label>
                    <span className="px-2 py-0.5 text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded-md">
                      {formData.role_ids.length} {t("common.selected")}
                    </span>
                  </div>
                  <div className="border border-[hsl(var(--border))] rounded-xl max-h-40 overflow-y-auto p-3">
                    <div className="flex flex-wrap gap-2">
                      {rolesData?.data?.length === 0 ? (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                          {t("users.noRolesAvailable")}
                        </p>
                      ) : (
                        rolesData?.data?.map((role: Role) => (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() => toggleRole(role.id)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-sm font-medium transition-all inline-flex items-center gap-1",
                              formData.role_ids.includes(role.id)
                                ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] ring-2 ring-[hsl(var(--primary)/0.2)]"
                                : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]",
                            )}
                          >
                            {role.is_department_manager && (
                              <Crown className="w-3.5 h-3.5 text-indigo-500" />
                            )}
                            {getLocalizedName(role)}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Active Directory user */}
                {adUsersEnabled && (
                  <TotpToggleRow
                    title={t("users.adUserToggle", "Active Directory user")}
                    description={
                      formData.is_ad_user && !editingUser.is_ad_user
                        ? t(
                            "users.adUserSwitchOnDesc",
                            "The user's local password will be removed. They will sign in with AD and OTP.",
                          )
                        : !formData.is_ad_user && editingUser.is_ad_user
                          ? t(
                              "users.adUserSwitchOffDesc",
                              "The user will have no password until you reset it.",
                            )
                          : t(
                              "users.adUserToggleDesc",
                              "Signs in with the AD username, password and OTP. No password is stored in Automax.",
                            )
                    }
                    checked={formData.is_ad_user}
                    onChange={(checked) =>
                      setFormData((prev) => ({ ...prev, is_ad_user: checked }))
                    }
                  />
                )}

                {/* Nafath login (National ID) */}
                {nafathUsersEnabled && (
                  <NafathLoginFields
                    enabled={formData.nafath_login}
                    nationalId={formData.national_id}
                    error={formErrors?.national_id}
                    description={
                      !formData.nafath_login &&
                      realNationalId(editingUser.national_id)
                        ? t(
                            "users.nafathSwitchOffDesc",
                            "The National ID will be removed. The user will no longer be able to sign in with Nafath.",
                          )
                        : undefined
                    }
                    onEnabledChange={(checked) =>
                      setFormData((prev) => ({
                        ...prev,
                        nafath_login: checked,
                      }))
                    }
                    onNationalIdChange={(value) => {
                      setFormData((prev) => ({ ...prev, national_id: value }));
                      setFormErrors((prev) => ({
                        ...prev,
                        national_id: undefined,
                      }));
                    }}
                    inputClassName={getInputClassName(
                      !!formErrors?.national_id,
                      "font-mono",
                    )}
                    renderError={renderFieldError}
                  />
                )}

                {/* Login TOTP override */}
                {showEditBypassTotpToggle && (
                  <TotpToggleRow
                    title={t("users.bypassTotp", "Bypass Login TOTP")}
                    description={t(
                      "users.bypassTotpDesc",
                      "No assigned role requires TOTP. Let this user skip TOTP verification during login.",
                    )}
                    checked={!!formData.bypass_login_totp}
                    onChange={(checked) =>
                      setFormData((prev) => ({
                        ...prev,
                        bypass_login_totp: checked,
                      }))
                    }
                  />
                )}
                {showEditEnableTotpToggle && (
                  <TotpToggleRow
                    title={t("users.enableTotp", "Enable Login TOTP")}
                    description={t(
                      "users.enableTotpDesc",
                      "An assigned role bypasses TOTP verification. Turn this on to still require it for this user.",
                    )}
                    checked={!!formData.enable_login_totp}
                    onChange={(checked) =>
                      setFormData((prev) => ({
                        ...prev,
                        enable_login_totp: checked,
                      }))
                    }
                  />
                )}

                {/* Extension assignment disabled for user create/edit.
                {canAssignExtensions && editHasAgentRole && (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.extension")}
                    </label>
                    <select
                      value={formData.extension}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extension: e.target.value,
                        })
                      }
                      className={getInputClassName()}
                      disabled={extensionsLoading}
                    >
                      <option value="">
                        {t("common.select", { defaultValue: "Select..." })}
                      </option>
                      {(editingUser as any)?.extension &&
                        !availableExtensions.some(
                          (e: any) =>
                            e.extension === (editingUser as any)?.extension,
                        ) && (
                          <option value={(editingUser as any).extension}>
                            {(editingUser as any).extension}
                          </option>
                        )}
                      {availableExtensions.map((ext: any) => (
                        <option key={ext.extension} value={ext.extension}>
                          {ext.extension}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                */}

                {/* Status */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    <label className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {t("users.status")}
                    </label>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, is_active: true })
                      }
                      className={cn(
                        "flex-1 px-4 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
                        formData.is_active
                          ? "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))] ring-2 ring-[hsl(var(--success)/0.2)]"
                          : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]",
                      )}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {t("users.active")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({ ...formData, is_active: false })
                      }
                      className={cn(
                        "flex-1 px-4 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
                        !formData.is_active
                          ? "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))] ring-2 ring-[hsl(var(--destructive)/0.2)]"
                          : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]",
                      )}
                    >
                      <XCircle className="w-4 h-4" />
                      {t("users.inactive")}
                    </button>
                  </div>
                </div>
                {formErrors?.form && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                    <div>{renderFieldError(formErrors.form)}</div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
                <Button variant="ghost" type="button" onClick={closeModal}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={editDeptLoading || updateMutation.isPending}
                  isLoading={updateMutation.isPending}
                  leftIcon={
                    !updateMutation.isPending ? (
                      <Check className="w-4 h-4" />
                    ) : undefined
                  }
                >
                  {editDeptLoading
                    ? t("users.loadingDepartments", "Loading departments...")
                    : updateMutation.isPending
                      ? t("users.saving")
                      : t("users.updateUser")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  <Plus className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("users.createNewUser")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {t("users.addNewUserToSystem")}
                  </p>
                </div>
              </div>
              <button
                onClick={closeCreateModal}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleCreateSubmit}
              className="overflow-y-auto max-h-[calc(90vh-140px)]"
              noValidate
            >
              <div className="p-6 space-y-5">
                {/* Avatar Upload */}
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    {avatarPreview ? (
                      <div className="relative">
                        <img
                          src={avatarPreview}
                          alt={t("users.avatarPreview")}
                          className="w-24 h-24 rounded-full object-cover ring-4 ring-[hsl(var(--primary)/0.2)]"
                        />
                        <button
                          type="button"
                          onClick={removeAvatar}
                          className="absolute -top-1 -right-1 p-1 bg-[hsl(var(--destructive))] text-white rounded-full hover:bg-[hsl(var(--destructive)/0.8)] transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center ring-4 ring-[hsl(var(--primary)/0.2)]">
                        <UsersIcon className="w-10 h-10 text-white" />
                      </div>
                    )}
                  </div>
                  <label className="cursor-pointer">
                    <span className="px-4 py-2 text-sm font-medium text-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.1)] rounded-lg hover:bg-[hsl(var(--primary)/0.2)] transition-colors">
                      {avatarPreview
                        ? t("users.changePhoto")
                        : t("users.uploadPhoto")}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Active Directory user */}
                {adUsersEnabled && (
                  <TotpToggleRow
                    title={t("users.adUserToggle", "Active Directory user")}
                    description={t(
                      "users.adUserToggleDesc",
                      "Signs in with the AD username, password and OTP. No password is stored in Automax.",
                    )}
                    checked={createFormData.is_ad_user}
                    onChange={(checked) => {
                      setCreateFormData((prev) => ({
                        ...prev,
                        is_ad_user: checked,
                        password: checked ? "" : prev.password,
                      }));
                      setCreateFormErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }}
                  />
                )}

                {/* Nafath login (National ID) */}
                {nafathUsersEnabled && (
                  <NafathLoginFields
                    enabled={createFormData.nafath_login}
                    nationalId={createFormData.national_id}
                    error={createFormErrors.national_id}
                    onEnabledChange={(checked) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        nafath_login: checked,
                      }))
                    }
                    onNationalIdChange={(value) => {
                      setCreateFormData((prev) => ({
                        ...prev,
                        national_id: value,
                      }));
                      setCreateFormErrors((prev) => ({
                        ...prev,
                        national_id: undefined,
                      }));
                    }}
                    inputClassName={getInputClassName(
                      !!createFormErrors.national_id,
                      "font-mono",
                    )}
                    renderError={renderFieldError}
                  />
                )}

                {/* Email & Username */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.email")}{" "}
                      <span className="text-[hsl(var(--destructive))]">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder={t("users.emailPlaceholder")}
                      value={createFormData.email}
                      onChange={(e) => {
                        setCreateFormData({
                          ...createFormData,
                          email: e.target.value,
                        });
                        if (createFormErrors.email || createFormErrors.form) {
                          setCreateFormErrors((prev) => ({
                            ...prev,
                            email: undefined,
                            form: undefined,
                          }));
                        }
                      }}
                      className={getInputClassName(!!createFormErrors.email)}
                    />
                    {renderFieldError(createFormErrors.email)}
                    {createFormData.is_ad_user && (
                      <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                        {t(
                          "users.adEmailHint",
                          "Must match the user's email in Active Directory.",
                        )}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.username")}{" "}
                      <span className="text-[hsl(var(--destructive))]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      placeholder={t("users.usernamePlaceholder")}
                      value={createFormData.username}
                      onChange={(e) => {
                        setCreateFormData({
                          ...createFormData,
                          // AD usernames must match the directory login,
                          // which may contain dots, hyphens, etc.
                          username: createFormData.is_ad_user
                            ? e.target.value
                            : e.target.value.replace(/[^a-zA-Z0-9]/g, ""),
                        });
                        if (
                          createFormErrors.username ||
                          createFormErrors.form
                        ) {
                          setCreateFormErrors((prev) => ({
                            ...prev,
                            username: undefined,
                            form: undefined,
                          }));
                        }
                      }}
                      className={getInputClassName(
                        !!createFormErrors.username,
                        "font-mono",
                      )}
                    />
                    {renderFieldError(createFormErrors.username)}
                    {createFormData.is_ad_user && (
                      <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                        {t(
                          "users.adUsernameHint",
                          "The AD login name the user types on the login screen.",
                        )}
                      </p>
                    )}
                  </div>
                </div>

                {/* Password (not stored for AD users) */}
                {!createFormData.is_ad_user && (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("auth.password")}{" "}
                      <span className="text-[hsl(var(--destructive))]">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      placeholder={t("users.enterPassword")}
                      value={createFormData.password}
                      onChange={(e) => {
                        setCreateFormData({
                          ...createFormData,
                          password: e.target.value,
                        });
                        if (
                          createFormErrors.password ||
                          createFormErrors.form
                        ) {
                          setCreateFormErrors((prev) => ({
                            ...prev,
                            password: undefined,
                            form: undefined,
                          }));
                        }
                      }}
                      className={getInputClassName(!!createFormErrors.password)}
                    />
                    {renderFieldError(createFormErrors.password)}
                    <PasswordChecklist requirements={passwordRequirements} />
                  </div>
                )}

                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.firstName")}
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.firstNamePlaceholder")}
                      value={createFormData.first_name}
                      onChange={(e) =>
                        setCreateFormData({
                          ...createFormData,
                          first_name: e.target.value,
                        })
                      }
                      className={getInputClassName()}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.lastName")}
                    </label>
                    <input
                      type="text"
                      placeholder={t("users.lastNamePlaceholder")}
                      value={createFormData.last_name}
                      onChange={(e) =>
                        setCreateFormData({
                          ...createFormData,
                          last_name: e.target.value,
                        })
                      }
                      className={getInputClassName()}
                    />
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("users.phone")}{" "}
                    {USER_PHONE_REQUIRED ? (
                      <span className="text-destructive">*</span>
                    ) : null}
                  </label>
                  <input
                    type="text"
                    placeholder={t("users.phonePlaceholder")}
                    value={createFormData.phone}
                    onChange={(e) =>
                      setCreateFormData({
                        ...createFormData,
                        phone: e.target.value,
                      })
                    }
                    className={getInputClassName(!!createFormErrors?.phone)}
                  />
                  {renderFieldError(createFormErrors?.phone)}
                </div>

                {/* Departments (Hierarchical Multi-select) */}
                <HierarchicalTreeSelect
                  data={scopedDepartmentsTree}
                  selectedIds={createFormData.department_ids}
                  onSelectionChange={async (ids) => {
                    // Auto-populate classifications and locations from departments
                    const seq = ++createDeptLookupSeqRef.current;
                    setCreateDeptLoading(true);
                    try {
                      const allClassifications = new Set<string>();
                      const allLocations = new Set<string>();

                      const depts = await Promise.all(
                        ids.map((deptId) => departmentApi.getById(deptId)),
                      );
                      for (const dept of depts) {
                        if (dept.success && dept.data) {
                          // Add department's classifications
                          dept.data.classifications?.forEach((c) =>
                            allClassifications.add(c.id),
                          );
                          // Add department's locations
                          dept.data.locations?.forEach((l) =>
                            allLocations.add(l.id),
                          );
                        }
                      }

                      // Discard this result if a newer selection change has
                      // started since — prevents a stale response from
                      // overwriting the latest classification/location lists.
                      if (seq !== createDeptLookupSeqRef.current) return;

                      setCreateFormData((prev) => ({
                        ...prev,
                        department_ids: ids,
                        classification_ids: limitIdsToScope(
                          Array.from(allClassifications),
                          scopedClassificationIds,
                        ),
                        location_ids: limitIdsToScope(
                          Array.from(allLocations),
                          scopedLocationIds,
                        ),
                      }));
                    } catch (error) {
                      console.error(
                        "Error fetching department details:",
                        error,
                      );
                      if (seq !== createDeptLookupSeqRef.current) return;
                      setCreateFormData((prev) => ({
                        ...prev,
                        department_ids: ids,
                      }));
                    } finally {
                      if (seq === createDeptLookupSeqRef.current) {
                        setCreateDeptLoading(false);
                      }
                    }
                  }}
                  label={t("users.departments")}
                  icon={
                    <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  }
                  emptyMessage={t("users.noDepartmentsAvailable")}
                  colorScheme="accent"
                  maxHeight="180px"
                />

                {/* Locations (Hierarchical Multi-select) */}
                <div className="relative">
                  <HierarchicalTreeSelect
                    data={scopedLocationsTree}
                    selectedIds={createFormData.location_ids}
                    onSelectionChange={(ids) =>
                      setCreateFormData({
                        ...createFormData,
                        location_ids: ids,
                      })
                    }
                    label={t("users.locations")}
                    icon={
                      <MapPin className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    }
                    emptyMessage={t("users.noLocationsAvailable")}
                    colorScheme="success"
                    maxHeight="180px"
                  />
                  {createDeptLoading && (
                    <div className="absolute inset-0 bg-[hsl(var(--background)/0.6)] rounded-xl flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
                    </div>
                  )}
                </div>

                {/* Classifications (Hierarchical Multi-select) */}
                <div className="relative">
                  <HierarchicalTreeSelect
                    data={scopedClassificationsTree}
                    selectedIds={createFormData.classification_ids}
                    onSelectionChange={(ids) =>
                      setCreateFormData({
                        ...createFormData,
                        classification_ids: ids,
                      })
                    }
                    label={t("users.classifications")}
                    icon={
                      <FolderTree className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    }
                    emptyMessage={t("users.noClassificationsAvailable")}
                    colorScheme="warning"
                    maxHeight="180px"
                    hierarchyType="classification"
                  />
                  {createDeptLoading && (
                    <div className="absolute inset-0 bg-[hsl(var(--background)/0.6)] rounded-xl flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
                    </div>
                  )}
                </div>

                {/* Roles */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Shield className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    <label className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {t("users.roles")}
                    </label>
                    <span className="px-2 py-0.5 text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded-md">
                      {createFormData.role_ids.length} {t("common.selected")}
                    </span>
                  </div>
                  <div className="border border-[hsl(var(--border))] rounded-xl max-h-40 overflow-y-auto p-3">
                    <div className="flex flex-wrap gap-2">
                      {rolesData?.data?.length === 0 ? (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                          {t("users.noRolesAvailable")}
                        </p>
                      ) : (
                        rolesData?.data?.map((role: Role) => (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() => toggleCreateRole(role.id)}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-sm font-medium transition-all inline-flex items-center gap-1",
                              createFormData.role_ids.includes(role.id)
                                ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] ring-2 ring-[hsl(var(--primary)/0.2)]"
                                : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]",
                            )}
                          >
                            {role.is_department_manager && (
                              <Crown className="w-3.5 h-3.5 text-indigo-500" />
                            )}
                            {role.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Login TOTP override */}
                {showCreateBypassTotpToggle && (
                  <TotpToggleRow
                    title={t("users.bypassTotp", "Bypass Login TOTP")}
                    description={t(
                      "users.bypassTotpDesc",
                      "No assigned role requires TOTP. Let this user skip TOTP verification during login.",
                    )}
                    checked={!!createFormData.bypass_login_totp}
                    onChange={(checked) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        bypass_login_totp: checked,
                      }))
                    }
                  />
                )}
                {showCreateEnableTotpToggle && (
                  <TotpToggleRow
                    title={t("users.enableTotp", "Enable Login TOTP")}
                    description={t(
                      "users.enableTotpDesc",
                      "An assigned role bypasses TOTP verification. Turn this on to still require it for this user.",
                    )}
                    checked={!!createFormData.enable_login_totp}
                    onChange={(checked) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        enable_login_totp: checked,
                      }))
                    }
                  />
                )}

                {/* Extension assignment disabled for user create/edit.
                {canAssignExtensions && hasAgentRole && (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("users.extension")}
                    </label>
                    <select
                      value={createFormData.extension}
                      onChange={(e) =>
                        setCreateFormData({
                          ...createFormData,
                          extension: e.target.value,
                        })
                      }
                      className={getInputClassName()}
                      disabled={extensionsLoading}
                    >
                      <option value="">
                        {t("common.select", { defaultValue: "Select..." })}
                      </option>
                      {availableExtensions.map((ext: any) => (
                        <option key={ext.extension} value={ext.extension}>
                          {ext.extension}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                */}

                {createFormErrors?.form && (
                  <div className=" flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                    <div>{renderFieldError(createFormErrors.form)}</div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={closeCreateModal}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    (!createFormData.is_ad_user && !isCreatePasswordValid) ||
                    createDeptLoading ||
                    createMutation.isPending
                  }
                  isLoading={createMutation.isPending}
                  leftIcon={
                    !createMutation.isPending ? (
                      <Check className="w-4 h-4" />
                    ) : undefined
                  }
                >
                  {createDeptLoading
                    ? t("users.loadingDepartments", "Loading departments...")
                    : createMutation.isPending
                      ? t("users.creating")
                      : t("users.createUser")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add AD User Modal */}
      {isADModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-600/25">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    Add Active Directory User
                  </h2>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    Search and select a user from Active Directory
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsADModalOpen(false)}
                className="p-2 rounded-lg hover:bg-[hsl(var(--muted))] transition-colors"
              >
                <X className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search AD users..."
                  value={adSearchQuery}
                  onChange={(e) => setAdSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] text-sm"
                />
              </div>

              {adUsersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[hsl(var(--primary))]" />
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {adUsers
                    .filter(
                      (u) =>
                        !adSearchQuery ||
                        u.username
                          .toLowerCase()
                          .includes(adSearchQuery.toLowerCase()) ||
                        (u.display_name &&
                          u.display_name
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())) ||
                        (u.email &&
                          u.email
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())) ||
                        (u.phone &&
                          u.phone
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())),
                    )
                    .map((adUser) => (
                      <div
                        key={adUser.dn}
                        className="flex items-center justify-between p-3 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted)/0.5)] transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">
                            {adUser.display_name || adUser.username}
                          </p>
                          <p className="text-xs text-[hsl(var(--muted-foreground))] truncate">
                            @{adUser.username}
                            {adUser.email && ` - ${adUser.email}`}
                            {adUser.phone && ` - ${adUser.phone}`}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          isLoading={adRegistering === adUser.username}
                          disabled={adRegistering === adUser.username}
                          onClick={async () => {
                            setAdRegistering(adUser.username);
                            try {
                              const res = await ldapApi.register({
                                username: adUser.username,
                              });
                              if (res.success) {
                                toast.success(
                                  `AD user "${adUser.username}" registered successfully`,
                                );
                                queryClient.invalidateQueries({
                                  queryKey: ["users"],
                                });
                                setIsADModalOpen(false);
                              } else {
                                toast.error(
                                  res.error || "Failed to register AD user",
                                );
                              }
                            } catch (err: any) {
                              const msg =
                                err?.response?.data?.error ||
                                "Failed to register AD user";
                              toast.error(msg);
                            } finally {
                              setAdRegistering(null);
                            }
                          }}
                        >
                          Add to System
                        </Button>
                      </div>
                    ))}
                  {adUsers.length === 0 && !adSearchQuery && (
                    <EmptyState
                      bare
                      size="sm"
                      message="No Active Directory users found"
                    />
                  )}
                  {adUsers.length > 0 &&
                    adSearchQuery &&
                    adUsers.filter(
                      (u) =>
                        u.username
                          .toLowerCase()
                          .includes(adSearchQuery.toLowerCase()) ||
                        (u.display_name &&
                          u.display_name
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())) ||
                        (u.email &&
                          u.email
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())) ||
                        (u.phone &&
                          u.phone
                            .toLowerCase()
                            .includes(adSearchQuery.toLowerCase())),
                    ).length === 0 && (
                      <div className="flex flex-col items-center justify-center py-12">
                        <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mb-3">
                          <span className="text-amber-600 text-xl font-bold">
                            !
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                          No results found
                        </p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                          No AD user matches &quot;{adSearchQuery}&quot;
                        </p>
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* View User Modal */}
      {isViewModalOpen && viewingUser && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  {viewingUser.avatar ? (
                    <img
                      src={viewingUser.avatar}
                      alt={viewingUser.username}
                      className="w-full h-full rounded-xl object-cover"
                    />
                  ) : (
                    <span className="text-lg font-semibold text-white">
                      {viewingUser.first_name?.[0]?.toUpperCase() ||
                        viewingUser.username[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {viewingUser.first_name} {viewingUser.last_name}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    @{viewingUser.username}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-medium",
                    viewingUser.is_active
                      ? "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
                      : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                  )}
                >
                  {viewingUser.is_active
                    ? t("users.active")
                    : t("users.inactive")}
                </span>
                <button
                  onClick={closeViewModal}
                  className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto max-h-[calc(90vh-140px)] p-6 space-y-6">
              {/* Contact Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.phone")}
                  </p>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {viewingUser.phone ? (
                      <CallablePhone
                        number={viewingUser.phone}
                        className="text-sm"
                      />
                    ) : (
                      t("users.notProvided")
                    )}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.extension")}
                  </p>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[hsl(var(--primary))]" />
                    <p className="text-sm text-[hsl(var(--foreground))]">
                      {(viewingUser as any).extension ? (
                        <CallablePhone
                          number={(viewingUser as any).extension}
                          showIcon={false}
                        />
                      ) : (
                        t("users.notProvided")
                      )}
                    </p>
                  </div>
                </div>
                <div className="space-y-1 col-span-2">
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.email")}
                  </p>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[hsl(var(--primary))]" />
                    <p className="text-sm text-[hsl(var(--foreground))]">
                      {viewingUser.email}
                    </p>
                  </div>
                </div>
              </div>

              {/* Departments */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.departments")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewingUser.departments &&
                  viewingUser.departments.length > 0 ? (
                    viewingUser.departments.map((dept) => (
                      <span
                        key={dept.id}
                        className="px-2.5 py-1 rounded-lg text-xs bg-[hsl(var(--accent)/0.1)]"
                      >
                        {dept.name}
                      </span>
                    ))
                  ) : viewingUser.department ? (
                    <span className="px-2.5 py-1 rounded-lg text-xs bg-[hsl(var(--accent)/0.1)]">
                      {viewingUser.department.name}
                    </span>
                  ) : (
                    <span className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t("users.noDepartmentsAssigned")}
                    </span>
                  )}
                </div>
              </div>

              {/* Locations */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.locations")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewingUser.locations && viewingUser.locations.length > 0 ? (
                    viewingUser.locations.map((loc) => (
                      <span
                        key={loc.id}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
                      >
                        {loc.name}
                      </span>
                    ))
                  ) : viewingUser.location ? (
                    <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]">
                      {viewingUser.location.name}
                    </span>
                  ) : (
                    <span className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t("users.noLocationsAssigned")}
                    </span>
                  )}
                </div>
              </div>

              {/* Classifications */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.classifications")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewingUser.classifications &&
                  viewingUser.classifications.length > 0 ? (
                    viewingUser.classifications.map((cls) => (
                      <span
                        key={cls.id}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning))]"
                      >
                        {cls.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t("users.noClassificationsAssigned")}
                    </span>
                  )}
                </div>
              </div>

              {/* Roles */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.roles")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewingUser.roles && viewingUser.roles.length > 0 ? (
                    viewingUser.roles.map((role) => (
                      <span
                        key={role.id}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] inline-flex items-center gap-1"
                      >
                        {role.is_department_manager && (
                          <Crown className="w-3 h-3 text-indigo-500" />
                        )}
                        {role.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t("users.noRolesAssigned")}
                    </span>
                  )}
                </div>
              </div>

              {/* Meta Info */}
              <div className="pt-4 border-t border-[hsl(var(--border))] grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.lastLogin")}
                  </p>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {viewingUser.last_login_at
                      ? new Date(viewingUser.last_login_at).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )
                      : t("users.never")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("users.accountCreated")}
                  </p>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {new Date(viewingUser.created_at).toLocaleDateString(
                      "en-US",
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      },
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <Button variant="ghost" onClick={closeViewModal}>
                {t("common.close")}
              </Button>
              <Button
                onClick={() => {
                  closeViewModal();
                  openEditModal(viewingUser);
                }}
                leftIcon={<Edit2 className="w-4 h-4" />}
              >
                {t("users.editUser")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-2xl shadow-2xl border border-[hsl(var(--border))] max-w-lg w-full">
            <div className="flex items-center justify-between p-6 border-b border-[hsl(var(--border))]">
              <div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
                    <Upload className="w-5 h-5 text-[hsl(var(--primary))]" />
                  </div>
                  <h3 className="text-xl font-bold text-[hsl(var(--foreground))]">
                    {t("users.importUsers")}
                  </h3>
                </div>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 ml-11">
                  {t("users.uploadJsonOrExcelToImport", {
                    defaultValue:
                      "Upload a JSON (.json) or Excel (.xlsx) file to import users",
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={closeImportModal}
                disabled={isImporting}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors disabled:opacity-50"
                aria-label={t("common.close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("users.selectJsonOrExcelFile", {
                    defaultValue: "Select JSON (.json) or Excel (.xlsx) file",
                  })}
                </label>
                <label
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border transition-all",
                    "bg-[hsl(var(--background))] border-[hsl(var(--border))]",
                    isImporting
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:border-[hsl(var(--primary))]",
                  )}
                >
                  <span className="px-4 py-2 rounded-lg text-sm font-medium bg-[hsl(var(--primary))] text-white whitespace-nowrap">
                    {t("common.chooseFile")}
                  </span>
                  <span className="text-sm text-[hsl(var(--muted-foreground))] truncate">
                    {importFile ? importFile.name : t("common.noFileChosen")}
                  </span>
                  <input
                    type="file"
                    accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    onChange={handleImportFileChange}
                    disabled={isImporting}
                    className="hidden"
                  />
                </label>
                {importFile && (
                  <p className="mt-2 text-sm text-[hsl(var(--muted-foreground))]">
                    {t("common.selected")}: {importFile.name} (
                    {(importFile.size / 1024).toFixed(2)} {t("common.kb")})
                  </p>
                )}
              </div>

              <div className="p-4 bg-[hsl(var(--muted)/0.5)] rounded-xl">
                <div className="flex gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-[hsl(var(--muted-foreground))]">
                    <p className="font-medium text-[hsl(var(--foreground))] mb-1">
                      {t("common.importNotes")}
                    </p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>
                        {t("users.validJsonOrExcelRequired", {
                          defaultValue:
                            "Valid JSON (.json) or Excel (.xlsx) file required",
                        })}
                      </li>
                      <li>{t("users.failedImportsDownloadNote")}</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <Button
                variant="ghost"
                onClick={closeImportModal}
                disabled={isImporting}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleImport}
                disabled={!importFile}
                isLoading={isImporting}
                leftIcon={
                  !isImporting ? <Upload className="w-4 h-4" /> : undefined
                }
              >
                {isImporting ? t("common.importing") : t("users.importUsers")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Result Modal */}
      {importResult && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
            <div className="p-6">
              <div className="flex flex-col items-start gap-4 mb-6">
                <div className="flex items-center gap-3 border-border border-0 border-b w-full pb-2">
                  <div
                    className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0",
                      importResult.skipped > 0
                        ? "bg-[hsl(var(--warning)/0.1)]"
                        : "bg-[hsl(var(--success)/0.1)]",
                    )}
                  >
                    <Info
                      className={cn(
                        "w-6 h-6",
                        importResult.skipped > 0
                          ? "text-[hsl(var(--warning))]"
                          : "text-[hsl(var(--success))]",
                      )}
                    />
                  </div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("goals.components.import.completedHeading")}
                  </h3>
                </div>

                <div className="mt-2 space-y-2">
                  <p className="text-base font-semibold text-[hsl(var(--foreground))]">
                    <span className="text-[hsl(var(--muted-foreground))]">
                      {t("users.totalRecords", { defaultValue: "Total" })}:
                    </span>{" "}
                    {importResult.total ??
                      importResult.imported + importResult.skipped}
                  </p>
                  <p className="text-base font-semibold text-[hsl(var(--foreground))]">
                    <span className="text-[hsl(var(--success))]">
                      {importResult.imported}
                    </span>{" "}
                    {t("users.imported")}
                  </p>
                  {importResult.skipped > 0 && (
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      {t("users.importSummary", {
                        success: importResult.imported,
                        errors: importResult.skipped,
                      })}
                    </p>
                  )}
                  {importResult.note && (
                    <div className="mt-3 p-3 bg-[hsl(var(--accent)/0.1)] border border-[hsl(var(--accent))] rounded-lg">
                      <p className="text-xs flex items-center gap-2 font-medium text-[hsl(var(--accent))]">
                        <AlertTriangle
                          className="text-yellow-500 mb-1"
                          size={28}
                        />
                        {importResult.note}
                      </p>
                    </div>
                  )}
                  {importResult.errors.length > 0 && (
                    <div className="mt-3 max-h-40 overflow-y-auto">
                      <p className="text-xs font-medium text-[hsl(var(--destructive))] mb-2">
                        {t("users.errors")}
                      </p>
                      <ul className="space-y-1">
                        {importResult.errors.map((error, index) => (
                          <li
                            key={index}
                            className="text-xs text-[hsl(var(--muted-foreground))] pl-3"
                          >
                            • {error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button onClick={() => setImportResult(null)}>
                  {t("common.close")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      <ConfirmationModal
        isOpen={showDeleteConfirmation}
        onConfirm={handleConfirmDelete}
        title={t("common.delete")}
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        onClose={() => setShowDeleteConfirmation(false)}
        message={`Are you sure you want to delete this user?`}
        isLoading={deleteLoading}
      />
    </div>
  );
};
