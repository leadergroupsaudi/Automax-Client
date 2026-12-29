import React, { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Edit2,
  Trash2,
  X,
  Check,
  FolderTree,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  Info,
  Layers,
  Download,
  Upload,
  Clock,
  Eye,
  Users,
  Briefcase,
  Power,
  Search,
  MoreHorizontal,
  FileSpreadsheet,
} from "lucide-react";
import {
  classificationApi,
  lookupApi,
  userApi,
  departmentApi,
  escalationPolicyApi,
} from "../../api/admin";
import axios from "axios";
import { errorLogApi } from "../../api/errorLogs";
import type {
  Classification,
  ClassificationCreateRequest,
  ClassificationUpdateRequest,
  ClassificationCriticality,
  ClassificationCriticalityCreateRequest,
  LookupValue,
  User,
  Department,
  EscalationPolicy,
} from "../../types";
import { cn } from "@/lib/utils";
import { HierarchicalTreeSelect, MultiSelect } from "../../components/ui";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import { toast } from "sonner";
import { loadExcelJS } from "@/utils/loadExcelJS";
import { saveAs } from "file-saver";

// Draft criticality row: max_closing_minutes stays nullable in the form so the
// input can render empty until the admin types a value; normalized to a number
// (defaulting to 0) when building the API payload on submit.
type CriticalityDraft = Omit<
  ClassificationCriticalityCreateRequest,
  "max_closing_minutes"
> & {
  max_closing_minutes: number | null;
};

interface ClassificationFormData {
  name: string;
  name_ar: string;
  description: string;
  description_ar: string;
  parent_id: string;
  parent_name: string;
  sort_order: number;
  types: string[];
  is_nasaq: boolean;
  criticalities: CriticalityDraft[];
}

const initialFormData: ClassificationFormData = {
  name: "",
  name_ar: "",
  description: "",
  description_ar: "",
  parent_id: "",
  parent_name: "",
  sort_order: 0,
  types: ["incident", "request"],
  is_nasaq: false,
  criticalities: [],
};

// Per-type chip styling
const TYPE_CHIP: Record<
  string,
  { badge: string; chip: string; active: string }
> = {
  incident: {
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    chip: "border-blue-300 text-blue-600 dark:border-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20",
    active:
      "bg-blue-500 border-blue-500 text-white dark:bg-blue-600 dark:border-blue-600",
  },
  request: {
    badge:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    chip: "border-emerald-300 text-emerald-600 dark:border-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20",
    active:
      "bg-emerald-500 border-emerald-500 text-white dark:bg-emerald-600 dark:border-emerald-600",
  },
  complaint: {
    badge:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    chip: "border-amber-300 text-amber-600 dark:border-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20",
    active:
      "bg-amber-500 border-amber-500 text-white dark:bg-amber-600 dark:border-amber-600",
  },
  query: {
    badge:
      "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
    chip: "border-purple-300 text-purple-600 dark:border-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20",
    active:
      "bg-purple-500 border-purple-500 text-white dark:bg-purple-600 dark:border-purple-600",
  },
  mobile: {
    badge: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
    chip: "border-cyan-300 text-cyan-600 dark:border-cyan-700 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-900/20",
    active:
      "bg-cyan-500 border-cyan-500 text-white dark:bg-cyan-600 dark:border-cyan-600",
  },
  ivr: {
    badge: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
    chip: "border-rose-300 text-rose-600 dark:border-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20",
    active:
      "bg-rose-500 border-rose-500 text-white dark:bg-rose-600 dark:border-rose-600",
  },
};

const ALL_TYPES = [
  "incident",
  "request",
  "complaint",
  "query",
  "mobile",
  "ivr",
];

const levelGradients = [
  "from-[hsl(var(--primary))] to-[hsl(var(--accent))]",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-blue-500 to-cyan-500",
  "from-rose-500 to-pink-500",
];

const levelBadgeColors = [
  "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]",
  "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]",
  "bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning))]",
  "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]",
];

interface TreeNodeProps {
  classification: Classification;
  level: number;
  onAdd: (parentId: string, parentName: string) => void;
  onEdit: (cls: Classification) => void;
  onDelete: (id: string, hasChildren: boolean) => void;
  onView: (cls: Classification) => void;
  onToggleActive: (cls: Classification) => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  t: (key: string) => string;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  classification,
  level,
  onAdd,
  onEdit,
  onDelete,
  onView,
  onToggleActive,
  canCreate,
  canEdit,
  canDelete,
  t,
}) => {
  const [expanded, setExpanded] = useState(true);
  const { i18n } = useTranslation();
  const hasChildren = !!(
    classification.children && classification.children.length > 0
  );
  const gradient = levelGradients[level % levelGradients.length];
  const badgeColor = levelBadgeColors[level % levelBadgeColors.length];
  const displayName =
    i18n.language === "ar" && classification.name_ar
      ? classification.name_ar
      : classification.name;

  return (
    <div>
      <div
        className="flex items-center justify-between py-3.5 px-4 hover:bg-[hsl(var(--muted)/0.5)] transition-colors group"
        style={{ paddingLeft: `${level * 28 + 20}px` }}
      >
        <div className="flex items-center gap-3">
          {hasChildren ? (
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1.5 hover:bg-[hsl(var(--muted))] rounded-lg transition-colors"
            >
              {expanded ? (
                <ChevronDown className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              )}
            </button>
          ) : (
            <span className="w-7" />
          )}
          <div
            className={cn(
              "w-10 h-10 bg-gradient-to-br rounded-xl flex items-center justify-center shadow-md",
              gradient,
            )}
          >
            <FolderTree className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[hsl(var(--foreground))]">
              {displayName}
            </h4>
            {classification.description && (
              <p className="text-xs text-[hsl(var(--muted-foreground))] line-clamp-1">
                {classification.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "px-2.5 py-1 text-xs font-medium rounded-lg",
              badgeColor,
            )}
          >
            {t("classifications.level")} {classification.level}
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {(classification.types ?? []).map((type) => (
              <span
                key={type}
                className={cn(
                  "px-2 py-0.5 text-xs font-medium rounded-md",
                  TYPE_CHIP[type]?.badge ??
                    "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
                )}
              >
                {t(`classifications.${type}`)}
              </span>
            ))}
          </div>
          <span
            className={cn(
              "px-2.5 py-1 text-xs font-medium rounded-lg",
              classification.is_active
                ? "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
                : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
            )}
          >
            {classification.is_active
              ? t("classifications.active")
              : t("classifications.inactive")}
          </span>
          {!hasChildren && classification.is_nasaq && (
            <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]">
              {t("classifications.nasaq")}
            </span>
          )}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onView(classification)}
              className="p-2 text-[hsl(var(--muted-foreground))] hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title={t("classifications.viewAssignedUsersDepartments")}
            >
              <Eye className="w-4 h-4" />
            </button>
            {canCreate && (
              <button
                onClick={() => onAdd(classification.id, displayName)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--success))] hover:bg-[hsl(var(--success)/0.1)] rounded-lg transition-colors"
                title={t("classifications.addChildClassification")}
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => onToggleActive(classification)}
                className={cn(
                  "p-2 rounded-lg transition-colors",
                  classification.is_active
                    ? "text-[hsl(var(--success))] hover:bg-[hsl(var(--success)/0.1)]"
                    : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted)/0.5)]",
                )}
                title={
                  classification.is_active
                    ? t("classifications.deactivate")
                    : t("classifications.activate")
                }
              >
                <Power className="w-4 h-4" />
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => onEdit(classification)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.1)] rounded-lg transition-colors"
                title={t("common.edit")}
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => onDelete(classification.id, hasChildren)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.1)] rounded-lg transition-colors"
                title={t("common.delete")}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
      {expanded && hasChildren && (
        <div>
          {classification.children!.map((child) => (
            <TreeNode
              key={child.id}
              classification={child}
              level={level + 1}
              onAdd={onAdd}
              onEdit={onEdit}
              onDelete={onDelete}
              onView={onView}
              onToggleActive={onToggleActive}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const ClassificationsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClassification, setEditingClassification] =
    useState<Classification | null>(null);
  const [formData, setFormData] =
    useState<ClassificationFormData>(initialFormData);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    id: string;
    hasChildren: boolean;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportSelectedIds, setExportSelectedIds] = useState<string[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    errors: string[];
  } | null>(null);
  const [viewingClassification, setViewingClassification] =
    useState<Classification | null>(null);
  const [viewUsers, setViewUsers] = useState<User[]>([]);
  const [viewDepartments, setViewDepartments] = useState<Department[]>([]);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewTab, setViewTab] = useState<"users" | "departments">("users");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const canCreateClassification =
    isSuperAdmin || hasPermission(PERMISSIONS.CLASSIFICATIONS_CREATE);
  const canEditClassification =
    isSuperAdmin || hasPermission(PERMISSIONS.CLASSIFICATIONS_UPDATE);
  const canDeleteClassification =
    isSuperAdmin || hasPermission(PERMISSIONS.CLASSIFICATIONS_DELETE);

  const { data: treeData, isLoading } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
  });

  const filterTreeNodes = useCallback(
    (nodes: Classification[], q: string): Classification[] => {
      if (!q) return nodes;
      return nodes.reduce<Classification[]>((acc, node) => {
        const name =
          i18n.language === "ar" && node.name_ar ? node.name_ar : node.name;
        if (name.toLowerCase().includes(q)) {
          acc.push(node);
        } else {
          const filteredChildren = filterTreeNodes(node.children ?? [], q);
          if (filteredChildren.length > 0)
            acc.push({ ...node, children: filteredChildren });
        }
        return acc;
      }, []);
    },
    [i18n.language],
  );

  const displayedTreeNodes = useMemo(() => {
    if (!search) return treeData?.data ?? [];
    return filterTreeNodes(treeData?.data ?? [], search.toLowerCase().trim());
  }, [treeData?.data, search, filterTreeNodes]);

  const { data: classificationsList } = useQuery({
    queryKey: ["admin", "classifications", "list"],
    queryFn: () => classificationApi.list(),
  });

  // Fetch PRIORITY lookup values for criticality configuration
  const { data: priorityLookupData } = useQuery({
    queryKey: ["admin", "lookups", "priority"],
    queryFn: async () => {
      const categories = await lookupApi.listCategories();
      const priorityCategory = categories.data?.find(
        (cat) => cat.code === "PRIORITY",
      );
      if (priorityCategory) {
        return await lookupApi.listValues(priorityCategory.id);
      }
      return { data: [] };
    },
  });

  const priorityValues: LookupValue[] = priorityLookupData?.data || [];

  const { data: escalationPoliciesData } = useQuery({
    queryKey: ["escalation-policies"],
    queryFn: () => escalationPolicyApi.list(),
  });
  const escalationPolicies: EscalationPolicy[] =
    escalationPoliciesData?.data?.filter((p) => p.is_active) || [];

  const createMutation = useMutation({
    mutationFn: (data: ClassificationCreateRequest) =>
      classificationApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "classifications"] });
      closeModal();
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.error || t("classifications.createFailed"),
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: ClassificationUpdateRequest;
    }) => classificationApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "classifications"] });
      closeModal();
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.error || t("classifications.updateFailed"),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => classificationApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "classifications"] });
      setDeleteConfirm(null);
    },
    onError: (err: any) => {
      setDeleteError(
        err?.response?.data?.error || t("classifications.deleteError"),
      );
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      classificationApi.update(id, { is_active: isActive } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "classifications"] });
    },
    onError: (error: any) => {
      const errorMsg = error?.response?.data?.error;
      toast.error(errorMsg);
    },
  });

  const openCreateModal = (parentId: string = "", parentName: string = "") => {
    setEditingClassification(null);
    // Initialize criticalities with default values (0 hours, unset minutes) for each priority
    const defaultCriticalities = priorityValues.map((priority) => ({
      criticality_id: priority.id,
      max_closing_hours: 0,
      max_closing_minutes: null as number | null,
      escalation_policy_id: undefined as string | undefined,
    }));
    setFormData({
      ...initialFormData,
      parent_id: parentId,
      parent_name: parentName,
      criticalities: defaultCriticalities,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (classification: Classification) => {
    const parentCls = classificationsList?.data?.find(
      (c: Classification) => c.id === classification.parent_id,
    );
    setEditingClassification(classification);

    // Initialize criticalities - use existing values or defaults
    const existingCriticalities = classification.criticalities || [];
    const criticalities = priorityValues.map((priority) => {
      const existing = existingCriticalities.find(
        (c) => c.criticality_id === priority.id,
      );
      if (existing) {
        return {
          criticality_id: existing.criticality_id,
          max_closing_hours: existing.max_closing_hours,
          max_closing_minutes: existing.max_closing_minutes,
          escalation_policy_id: (existing as any).escalation_policy_id as
            | string
            | undefined,
        };
      }
      return {
        criticality_id: priority.id,
        max_closing_hours: 0,
        max_closing_minutes: null as number | null,
        escalation_policy_id: undefined as string | undefined,
      };
    });

    setFormData({
      name: classification.name,
      name_ar: classification.name_ar || "",
      description: classification.description,
      description_ar: classification.description_ar || "",
      parent_id: classification.parent_id || "",
      parent_name: parentCls?.name || "",
      sort_order: classification.sort_order,
      types: classification.types?.length
        ? classification.types
        : ["incident", "request"],
      is_nasaq: classification.is_nasaq || false,
      criticalities,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingClassification(null);
    setFormData(initialFormData);
    setErrors({});
  };

  const openViewModal = async (classification: Classification) => {
    setViewingClassification(classification);
    setViewTab("users");
    setViewLoading(true);
    try {
      const [usersRes, deptsRes] = await Promise.all([
        userApi.list(1, 100, "", [], [], [], [classification.id]),
        departmentApi.list(),
      ]);
      setViewUsers(usersRes.data || []);
      const allDepts: Department[] = deptsRes.data || [];
      setViewDepartments(
        allDepts.filter((d) =>
          d.classifications?.some((c) => c.id === classification.id),
        ),
      );
    } finally {
      setViewLoading(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    const name = formData.name.trim();
    if (!name) {
      newErrors.name = t("common.nameRequired");
    } else if (!/[A-Za-z]/.test(name)) {
      newErrors.name = t("common.nameInvalid");
    } else if (!/^[A-Za-z0-9\s'",.&()/-]+$/.test(name)) {
      newErrors.name = t("common.nameAllowedCharacters");
    }

    if (formData.types.length === 0) {
      newErrors.types = t("classifications.typesRequired");
    }
    const hasInvalidCriticality = formData.criticalities.some(
      (c) =>
        c.max_closing_hours < 0 ||
        c.max_closing_hours > 840 ||
        (c.max_closing_minutes ?? 0) < 0 ||
        (c.max_closing_minutes ?? 0) > 59,
    );

    if (hasInvalidCriticality) {
      newErrors.criticalities = t("classifications.criticalityRequired");
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const trimmedName = formData.name.trim();
    const trimmedNameAr = formData.name_ar.trim();

    // Only leaf classifications (no children) may be marked NASAQ - the backend
    // rejects is_nasaq=true for a classification that has sub-classifications.
    const isLeafClassification =
      !editingClassification ||
      !editingClassification.children ||
      editingClassification.children.length === 0;

    const payload = {
      name: trimmedName,
      name_ar: trimmedNameAr || undefined,
      description: formData.description,
      description_ar: formData.description_ar || undefined,
      parent_id: formData.parent_id || undefined,
      sort_order: formData.sort_order,
      types: formData.types,
      is_nasaq: isLeafClassification ? formData.is_nasaq : false,
      criticalities: formData.criticalities.map((c) => ({
        ...c,
        max_closing_minutes: c.max_closing_minutes ?? 0,
      })),
    };

    if (editingClassification) {
      updateMutation.mutate({ id: editingClassification.id, data: payload });
    } else {
      createMutation.mutate(payload as ClassificationCreateRequest);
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

  const validateClassificationName = (name: string): string | undefined => {
    const trimmed = name.trim();
    if (!trimmed) return t("common.nameRequired");
    if (!/[A-Za-z]/.test(trimmed)) return t("common.nameInvalid");
    if (!/^[A-Za-z0-9\s'",.&()/-]+$/.test(trimmed))
      return t("common.nameAllowedCharacters");
    return undefined;
  };

  const parseImportTypesField = (
    raw: string,
  ): { types: string[]; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return {
        types: [],
        error: t("classifications.importTypesRequired"),
      };
    }
    const tokens = trimmed
      .split(/[,;]/)
      .map((tok) => tok.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) {
      return {
        types: [],
        error: t("classifications.importTypesRequired"),
      };
    }
    const invalid = tokens.filter((tok) => !ALL_TYPES.includes(tok));
    if (invalid.length > 0) {
      return {
        types: [],
        error: t("classifications.importInvalidTypes", {
          invalid: invalid.join(", "),
          allowed: ALL_TYPES.join(", "),
        }),
      };
    }
    return { types: Array.from(new Set(tokens)) };
  };

  type ImportCriticality = {
    criticality_id: string;
    max_closing_hours: number;
    max_closing_minutes: number;
    escalation_policy_id?: string;
  };

  const parseImportCriticalitiesField = (
    raw: string,
  ): { criticalities: ImportCriticality[]; error?: string } => {
    const trimmed = raw.trim();
    if (!trimmed) return { criticalities: [] };

    const entries = trimmed
      .split(";")
      .map((entry) => entry.trim())
      .filter(Boolean);

    const criticalities: ImportCriticality[] = [];

    for (const entry of entries) {
      const match = entry.match(
        /^(.+?):\s*(\d+)\s*h\s*(\d+)\s*m(?:\s*\((.+)\))?$/i,
      );
      if (!match) {
        return {
          criticalities: [],
          error: t("classifications.importInvalidCriticalityFormat", {
            entry,
          }),
        };
      }
      const [, priorityNameRaw, hoursRaw, minutesRaw, policyNameRaw] = match;
      const priorityName = priorityNameRaw.trim();
      const hours = parseInt(hoursRaw, 10);
      const minutes = parseInt(minutesRaw, 10);

      const priority = priorityValues.find(
        (p) => p.name.trim().toLowerCase() === priorityName.toLowerCase(),
      );
      if (!priority) {
        return {
          criticalities: [],
          error: t("classifications.importUnknownCriticality", {
            name: priorityName,
            allowed: priorityValues.map((p) => p.name).join(", "),
          }),
        };
      }

      if (hours < 0 || hours > 840 || minutes < 0 || minutes > 59) {
        return {
          criticalities: [],
          error: t("classifications.importInvalidClosingTime", {
            name: priorityName,
          }),
        };
      }

      let escalationPolicyId: string | undefined;
      if (policyNameRaw) {
        const policyName = policyNameRaw.trim();
        const policy = escalationPolicies.find(
          (p) => p.name.trim().toLowerCase() === policyName.toLowerCase(),
        );
        if (!policy) {
          return {
            criticalities: [],
            error: t("classifications.importEscalationPolicyNotFound", {
              name: policyName,
            }),
          };
        }
        escalationPolicyId = policy.id;
      }

      criticalities.push({
        criticality_id: priority.id,
        max_closing_hours: hours,
        max_closing_minutes: minutes,
        escalation_policy_id: escalationPolicyId,
      });
    }

    return { criticalities };
  };

  const resolveImportParentClassification = (
    parentNameRaw: string,
  ): { id?: string; error?: string } => {
    const parentName = parentNameRaw.trim();
    if (!parentName) return {};
    const match = classificationsList?.data?.find(
      (c: Classification) =>
        c.name.trim().toLowerCase() === parentName.toLowerCase() ||
        (c.name_ar &&
          c.name_ar.trim().toLowerCase() === parentName.toLowerCase()),
    );
    if (!match) {
      return {
        error: t("classifications.importParentNotFound", {
          parent: parentName,
        }),
      };
    }
    return { id: match.id };
  };

  const flattenClassificationTree = (
    nodes: Classification[],
  ): Classification[] => {
    const result: Classification[] = [];
    nodes.forEach((node) => {
      result.push(node);
      if (node.children?.length) {
        result.push(...flattenClassificationTree(node.children));
      }
    });
    return result;
  };

  const getAllClassificationIds = (nodes: Classification[] = []): string[] => {
    return flattenClassificationTree(nodes).map((node) => node.id);
  };

  const openClassificationExportModal = () => {
    setExportSelectedIds(getAllClassificationIds(treeData?.data ?? []));
    setIsExportModalOpen(true);
  };

  const handleExportJson = async () => {
    try {
      setIsExporting(true);
      const blob = await classificationApi.export();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `classifications_export_${new Date().toISOString().split("T")[0]}.json`;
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

  const handleExportExcel = async (selectedIds?: string[]) => {
    try {
      setIsExporting(true);
      const list = selectedIds?.length
        ? flattenClassificationTree(classificationsList?.data ?? []).filter(
            (c) => selectedIds.includes(c.id),
          )
        : (classificationsList?.data ?? []);

      const nameById = new Map<string, string>();
      list.forEach((c: Classification) => nameById.set(c.id, c.name));

      const priorityNameById = new Map<string, string>();
      priorityValues.forEach((p) => priorityNameById.set(p.id, p.name));
      const escalationPolicyNameById = new Map<string, string>();
      escalationPolicies.forEach((p) =>
        escalationPolicyNameById.set(p.id, p.name),
      );

      const formatCriticalities = (
        criticalities?: ClassificationCriticality[],
      ) => {
        if (!criticalities?.length) return "";
        return criticalities
          .map((c) => {
            const priorityName =
              priorityNameById.get(c.criticality_id) || c.criticality_id;
            const policyName = c.escalation_policy_id
              ? escalationPolicyNameById.get(c.escalation_policy_id)
              : undefined;
            const time = `${c.max_closing_hours}h ${c.max_closing_minutes}m`;
            return policyName
              ? `${priorityName}: ${time} (${policyName})`
              : `${priorityName}: ${time}`;
          })
          .join("; ");
      };

      const workbook = new (await loadExcelJS()).Workbook();
      const worksheet = workbook.addWorksheet("Classifications");

      worksheet.columns = [
        { header: "classification_code", key: "code", width: 24 },
        { header: "name", key: "name", width: 26 },
        { header: "name_ar", key: "name_ar", width: 26 },
        { header: "description", key: "description", width: 30 },
        { header: "description_ar", key: "description_ar", width: 30 },
        {
          header: "parent_classification",
          key: "parent_classification",
          width: 26,
        },
        { header: "level", key: "level", width: 8 },
        { header: "path", key: "path", width: 26 },
        { header: "types", key: "types", width: 24 },
        { header: "sort_order", key: "sort_order", width: 12 },
        { header: "is_active", key: "is_active", width: 10 },
        { header: "is_nasaq", key: "is_nasaq", width: 10 },
        { header: "criticalities", key: "criticalities", width: 40 },
      ];

      list.forEach((c: Classification) => {
        worksheet.addRow({
          code: (c as Classification & { code?: string }).code || "",
          name: c.name,
          name_ar: c.name_ar || "",
          description: c.description || "",
          description_ar: c.description_ar || "",
          parent_classification: c.parent_id
            ? nameById.get(c.parent_id) || ""
            : "",
          level: c.level,
          path: c.path || "",
          types: (c.types ?? []).join(", "),
          sort_order: c.sort_order,
          is_active: c.is_active ? "Yes" : "No",
          is_nasaq: c.is_nasaq ? "Yes" : "No",
          criticalities: formatCriticalities(c.criticalities),
        });
      });

      if (selectedIds?.length) {
        setIsExportModalOpen(false);
      }

      const excelBuffer = await workbook.xlsx.writeBuffer();
      const excelBlob = new Blob([excelBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(
        excelBlob,
        `classifications_export_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const workbook = new (await loadExcelJS()).Workbook();
    const worksheet = workbook.addWorksheet("Classifications");

    worksheet.columns = [
      { header: "name (Required)", key: "name", width: 26 },
      { header: "name_ar (Optional)", key: "name_ar", width: 26 },
      { header: "description (Optional)", key: "description", width: 30 },
      {
        header: "description_ar (Optional)",
        key: "description_ar",
        width: 30,
      },
      {
        header: "parent_classification (Optional)",
        key: "parent_classification",
        width: 30,
      },
      { header: "types (Required)", key: "types", width: 34 },
      { header: "sort_order (Optional)", key: "sort_order", width: 12 },
      { header: "criticalities (Optional)", key: "criticalities", width: 50 },
    ];

    const excelBuffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, "classifications_import_template.xlsx");
  };

  const handleImportFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      const name = file.name.toLowerCase();
      if (!name.endsWith(".json") && !name.endsWith(".xlsx")) {
        toast.error(
          t("classifications.validJsonOrExcelRequired", {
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

  const closeImportModal = () => {
    if (isImporting) return;
    setIsImportModalOpen(false);
    setImportFile(null);
  };

  const handleImport = async () => {
    const file = importFile;
    if (!file) return;

    try {
      setIsImporting(true);

      if (!file.name.toLowerCase().endsWith(".xlsx")) {
        const result = await classificationApi.import(file);
        setImportResult(result.data || null);
        queryClient.invalidateQueries({
          queryKey: ["admin", "classifications"],
        });
        setIsImportModalOpen(false);
        setImportFile(null);
        return;
      }

      const arrayBuffer = await file.arrayBuffer();
      const workbook = new (await loadExcelJS()).Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) {
        throw new Error("Worksheet not found");
      }

      const headers: string[] = [];
      worksheet.getRow(1).eachCell((cell) => {
        headers.push(cell.text ?? "");
      });

      const rawRows: Record<string, string>[] = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;

        const obj: Record<string, string> = {};
        headers.forEach((header, index) => {
          obj[header] = row.getCell(index + 1).text || "";
        });

        rawRows.push(obj);
      });

      const normalizedRows = rawRows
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

      if (normalizedRows.length === 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import classifications",
          error_type: "invalid_file",
          message: "No data found in the import file",
          related_type: "import_file",
          related_label: file.name,
        });
        setImportResult({
          imported: 0,
          skipped: 0,
          errors: [t("classifications.importEmptyFile")],
        });
        return;
      }

      const errors: string[] = [];

      const existingNames = new Set(
        (classificationsList?.data ?? []).map(
          (item: Classification) =>
            `${(item.parent_id || "").trim().toLowerCase()}|${(item.name || "").trim().toLowerCase()}`,
        ),
      );

      const keyCounts = new Map<string, number[]>();
      normalizedRows.forEach((row, index) => {
        const key = `${(row.parent_classification || "").trim().toLowerCase()}|${(row.name || "").trim().toLowerCase()}`;
        const rows = keyCounts.get(key) || [];
        rows.push(index + 1);
        keyCounts.set(key, rows);
      });

      const duplicateRowNumbers = new Set<number>();
      for (const [key, rows] of keyCounts) {
        const [, name] = key.split("|");
        if (rows.length > 1 && name) {
          rows.slice(1).forEach((r) => duplicateRowNumbers.add(r));
          errors.push(
            t("classifications.importDuplicateNameInRows", {
              name,
              rows: rows.join(", "),
            }),
          );
        }

        if (existingNames.has(key) && name) {
          const firstRow = rows[0];
          duplicateRowNumbers.add(firstRow ?? rows[0]);
          errors.push(t("classifications.importDuplicateNameExists", { name }));
        }
      }

      const validPayloads: Array<Record<string, unknown>> = [];

      normalizedRows.forEach((row, index) => {
        const rowNum = index + 1;
        const rowLabel = t("classifications.rowLabel", { number: rowNum });

        if (duplicateRowNumbers.has(rowNum)) {
          errors.push(
            `${rowLabel}: ${t("classifications.importSkippedDuplicateRow")}`,
          );
          return;
        }

        const rowErrors: string[] = [];

        const nameError = validateClassificationName(row.name || "");
        if (nameError) rowErrors.push(`${rowLabel}: ${nameError}`);

        const { types, error: typesError } = parseImportTypesField(
          row.types || "",
        );
        if (typesError) rowErrors.push(`${rowLabel}: ${typesError}`);

        const { id: parentId, error: parentError } =
          resolveImportParentClassification(row.parent_classification || "");
        if (parentError) rowErrors.push(`${rowLabel}: ${parentError}`);

        const { criticalities, error: criticalitiesError } =
          parseImportCriticalitiesField(row.criticalities || "");
        if (criticalitiesError)
          rowErrors.push(`${rowLabel}: ${criticalitiesError}`);

        const sortOrderRaw = String(row.sort_order || "").trim();
        let sortOrder = 0;
        if (sortOrderRaw) {
          const parsedSortOrder = Number(sortOrderRaw);
          if (!Number.isInteger(parsedSortOrder) || parsedSortOrder < 0) {
            rowErrors.push(
              `${rowLabel}: ${t("classifications.importInvalidSortOrder")}`,
            );
          } else {
            sortOrder = parsedSortOrder;
          }
        }

        if (rowErrors.length > 0) {
          errors.push(...rowErrors);
          return;
        }

        validPayloads.push({
          name: row.name.trim(),
          name_ar: row.name_ar?.trim() || undefined,
          description: row.description?.trim() || "",
          description_ar: row.description_ar?.trim() || undefined,
          parent_id: parentId,
          types,
          criticalities: criticalities.length ? criticalities : undefined,
          sort_order: sortOrder,
        });
      });

      const skippedCount = normalizedRows.length - validPayloads.length;

      if (errors.length > 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import classifications",
          error_type: "row_failed",
          severity: "low",
          message: `${errors.length} row error(s) in the import file`,
          details: errors.slice(0, 20).join("\n"),
          related_type: "import_file",
          related_label: file.name,
        });
      }

      if (validPayloads.length === 0) {
        setImportResult({
          imported: 0,
          skipped: skippedCount,
          errors,
        });
        return;
      }

      const jsonBlob = new Blob([JSON.stringify(validPayloads, null, 2)], {
        type: "application/json",
      });
      const jsonFile = new File([jsonBlob], "classifications_import.json", {
        type: "application/json",
      });

      const result = await classificationApi.import(jsonFile);
      const data = result.data as {
        imported: number;
        skipped: number;
        errors: string[];
      };
      setImportResult({
        imported: data.imported,
        skipped: data.skipped + skippedCount,
        errors: [...errors, ...(data.errors || [])],
      });
      queryClient.invalidateQueries({ queryKey: ["admin", "classifications"] });
      setIsImportModalOpen(false);
      setImportFile(null);
    } catch (error) {
      console.error("Import failed:", error);
      // File could not be read/parsed in the browser, so the API never saw it.
      // (Server-side failures are already logged by the backend.)
      if (!axios.isAxiosError(error)) {
        void errorLogApi.Report({
          module: "import",
          action: "Import classifications",
          error_type: "invalid_file",
          message:
            error instanceof Error
              ? error.message
              : "The import file could not be read",
          related_type: "import_file",
          related_label: file.name,
        });
      }
      toast.error(t("classifications.importFailed"));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
              <FolderTree className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h2 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("classifications.title")}
            </h2>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {t("classifications.subtitle")}
          </p>
        </div>
      </div>

      {/* Info Card */}
      <div className="bg-gradient-to-r from-[hsl(var(--primary)/0.05)] to-[hsl(var(--accent)/0.05)] border border-[hsl(var(--primary)/0.2)] rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center flex-shrink-0">
            <Info className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[hsl(var(--foreground))] mb-1">
              {t("classifications.aboutTitle")}
            </h4>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              {t("classifications.aboutDescription")}
            </p>
          </div>
        </div>
      </div>

      {/* Classification Tree */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {/* Header with Add Root Button */}
        <div className="px-6 py-4 bg-[hsl(var(--muted)/0.5)] border-b border-[hsl(var(--border))] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.2)]">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {t("classifications.hierarchy")}
              </h3>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {treeData?.data?.length || 0}{" "}
                {t("classifications.rootClassifications")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Button
                variant="outline"
                size="lg"
                icon={<MoreHorizontal className="w-4 h-4" />}
                onClick={() => setIsActionsMenuOpen((v) => !v)}
              >
                {t("common.moreActions", { defaultValue: "More Actions" })}
                {
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 transition-transform",
                      isActionsMenuOpen && "rotate-180",
                    )}
                  />
                }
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
                        openClassificationExportModal();
                      }}
                      disabled={isExporting}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      {isExporting
                        ? t("common.exporting")
                        : t("classifications.exportExcel", {
                            defaultValue: "Export Excel",
                          })}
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
                        : t("classifications.exportJson", {
                            defaultValue: "Export JSON",
                          })}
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
                      {t("classifications.downloadTemplate", {
                        defaultValue: "Download Excel Template",
                      })}
                    </button>
                  </div>
                </>
              )}
            </div>
            <Button
              variant="outline"
              size="lg"
              icon={<Upload className="w-4 h-4" />}
              onClick={() => setIsImportModalOpen(true)}
            >
              {t("common.import")}
            </Button>
            {canCreateClassification && (
              <button
                onClick={() => openCreateModal()}
                className="flex items-center gap-2 px-4 py-2 bg-linear-to-r from-primary to-accent text-[hsl(var(--primary-foreground))] rounded-lg hover:bg-[hsl(var(--primary)/0.9)] transition-colors text-sm font-medium shadow-md shadow-[hsl(var(--primary)/0.25)]"
              >
                <Plus className="w-4 h-4" />
                {t("classifications.addRootClassification")}
              </button>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="px-6 py-3 border-b border-[hsl(var(--border))]">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]" />
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
            />
          </div>
        </div>

        {/* Tree Content */}
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-10 h-10 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("classifications.loading")}
            </p>
          </div>
        ) : treeData?.data?.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[hsl(var(--primary)/0.25)]">
              <FolderTree className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("classifications.noClassificationsYet")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))] mb-6">
              {t("classifications.createFirstClassification")}
            </p>
            {canCreateClassification && (
              <Button
                size="xl"
                onClick={() => openCreateModal()}
                icon={<Plus className="w-4 h-4" />}
              >
                {t("classifications.createClassification")}
              </Button>
            )}
          </div>
        ) : displayedTreeNodes.length === 0 && search ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-[hsl(var(--muted))] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("classifications.noSearchResults", {
                defaultValue: "No classifications found",
              })}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("classifications.tryDifferentSearch", {
                defaultValue: "Try a different search term",
              })}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[hsl(var(--border))]">
            {displayedTreeNodes.map((cls: Classification) => (
              <TreeNode
                key={cls.id}
                classification={cls}
                level={0}
                onAdd={openCreateModal}
                onEdit={openEditModal}
                onDelete={(id, hasChildren) =>
                  setDeleteConfirm({ id, hasChildren })
                }
                onView={openViewModal}
                onToggleActive={(c) =>
                  toggleActiveMutation.mutate({
                    id: c.id,
                    isActive: !c.is_active,
                  })
                }
                canCreate={canCreateClassification}
                canEdit={canEditClassification}
                canDelete={canDeleteClassification}
                t={t}
              />
            ))}
          </div>
        )}
      </div>

      {isExportModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-lg w-full animate-scale-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
              <div>
                <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                  {t("classifications.selectClassificationsToExport")}
                </h3>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                  {t("classifications.allClassificationsSelectedByDefault")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <HierarchicalTreeSelect
                data={treeData?.data ?? []}
                selectedIds={exportSelectedIds}
                onSelectionChange={setExportSelectedIds}
                colorScheme="primary"
                maxHeight="280px"
                leafOnly={false}
                label={t("classifications.title")}
              />
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))]">
              <Button
                className="text-muted-foreground"
                size="xl"
                variant="ghost"
                onClick={() => setIsExportModalOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="xl"
                onClick={() => handleExportExcel(exportSelectedIds)}
                disabled={exportSelectedIds.length === 0}
                icon={<Download className="w-4 h-4" />}
              >
                {t("common.exportExcel")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View Assigned Users & Departments Modal */}
      {viewingClassification && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col animate-scale-in">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-10 h-10 bg-gradient-to-br rounded-xl flex items-center justify-center shadow-lg",
                    levelGradients[
                      viewingClassification.level % levelGradients.length
                    ],
                  )}
                >
                  <FolderTree className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {i18n.language === "ar" && viewingClassification.name_ar
                      ? viewingClassification.name_ar
                      : viewingClassification.name}
                  </h3>
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    {t("classifications.level")}
                    {viewingClassification.level} ·{" "}
                    {(viewingClassification.types ?? []).join(", ")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingClassification(null)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {/* Tabs */}
            <div className="flex border-b border-[hsl(var(--border))] flex-shrink-0 px-6">
              <button
                onClick={() => setViewTab("users")}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px",
                  viewTab === "users"
                    ? "border-[hsl(var(--primary))] text-[hsl(var(--primary))]"
                    : "border-transparent text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <Users className="w-4 h-4" />
                {t("users.title")}
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-xs font-semibold",
                    viewTab === "users"
                      ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
                      : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                  )}
                >
                  {viewUsers.length}
                </span>
              </button>
              <button
                onClick={() => setViewTab("departments")}
                className={cn(
                  "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px",
                  viewTab === "departments"
                    ? "border-[hsl(var(--primary))] text-[hsl(var(--primary))]"
                    : "border-transparent text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <Briefcase className="w-4 h-4" />
                {t("users.departments")}
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded-full text-xs font-semibold",
                    viewTab === "departments"
                      ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
                      : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                  )}
                >
                  {viewDepartments.length}
                </span>
              </button>
            </div>
            {/* Tab Content */}
            <div className="overflow-y-auto flex-1 p-4">
              {viewLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : viewTab === "users" ? (
                viewUsers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-12 h-12 bg-[hsl(var(--muted))] rounded-xl flex items-center justify-center mb-3">
                      <Users className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
                    </div>
                    <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {t("classifications.noUsersAssigned")}
                    </p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                      {t(
                        "classifications.noUsersAreAssignedToThisClassification",
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {viewUsers.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center gap-3 p-3 bg-[hsl(var(--muted)/0.3)] hover:bg-[hsl(var(--muted)/0.5)] rounded-lg transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {user.first_name?.[0]}
                          {user.last_name?.[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">
                            {user.first_name} {user.last_name}
                          </p>
                          <p className="text-xs text-[hsl(var(--muted-foreground))] truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : viewDepartments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-12 h-12 bg-[hsl(var(--muted))] rounded-xl flex items-center justify-center mb-3">
                    <Briefcase className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
                  </div>
                  <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                    {t("users.noDepartmentsAssigned")}
                  </p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                    {t(
                      "classifications.noDepartmentsAreAssignedToThisClassification",
                    )}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {viewDepartments.map((dept) => (
                    <div
                      key={dept.id}
                      className="flex items-center gap-3 p-3 bg-[hsl(var(--muted)/0.3)] hover:bg-[hsl(var(--muted)/0.5)] rounded-lg transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center flex-shrink-0">
                        <Briefcase className="w-4 h-4 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">
                          {dept.name}
                        </p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] font-mono truncate">
                          {dept.code}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-md flex-shrink-0",
                          dept.type === "internal"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                        )}
                      >
                        {dept.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Footer */}
            <div className="flex justify-end px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)] flex-shrink-0">
              <Button size="xl" onClick={() => setViewingClassification(null)}>
                {t("common.close")}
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
                    {t("classifications.importClassifications", {
                      defaultValue: "Import Classifications",
                    })}
                  </h3>
                </div>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 ml-11">
                  {t("classifications.uploadJsonOrExcelToImport", {
                    defaultValue:
                      "Upload a JSON (.json) or Excel (.xlsx) file to import classifications",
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
                  {t("classifications.selectJsonOrExcelFile", {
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
                        {t("classifications.validJsonOrExcelRequired", {
                          defaultValue:
                            "Valid JSON (.json) or Excel (.xlsx) file required",
                        })}
                      </li>
                      <li>
                        {t("classifications.importRowErrorsNote", {
                          defaultValue:
                            "Rows that fail validation are skipped and listed after import",
                        })}
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <Button
                className="text-muted-foreground"
                size="xl"
                variant="ghost"
                onClick={closeImportModal}
                disabled={isImporting}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="xl"
                onClick={handleImport}
                disabled={!importFile}
                loading={isImporting}
                icon={!isImporting ? <Upload className="w-4 h-4" /> : undefined}
              >
                {isImporting
                  ? t("common.importing")
                  : t("classifications.importClassifications", {
                      defaultValue: "Import Classifications",
                    })}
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
              <div className="flex items-start gap-4 mb-6">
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
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("goals.components.import.completedHeading")}
                  </h3>
                  <div className="mt-3 space-y-2">
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      <span className="font-medium text-[hsl(var(--success))]">
                        {importResult.imported}
                      </span>{" "}
                      {t("classifications.classificationsImportedSuccessfully")}
                    </p>
                    {importResult.skipped > 0 && (
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        <span className="font-medium text-[hsl(var(--warning))]">
                          {importResult.skipped}
                        </span>{" "}
                        {t("classifications.classificationsSkipped")}
                      </p>
                    )}
                    {importResult.errors.length > 0 && (
                      <div className="mt-3 max-h-40 overflow-y-auto">
                        <p className="text-xs font-medium text-[hsl(var(--destructive))] mb-2">
                          {t("classifications.errors")}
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
              </div>
              <div className="flex justify-end">
                <Button size="xl" onClick={() => setImportResult(null)}>
                  {t("common.close")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
            <div className="p-6">
              <div className="flex items-start gap-4 ">
                <div className="w-12 h-12 bg-[hsl(var(--destructive)/0.1)] rounded-xl flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-[hsl(var(--destructive))]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("classifications.deleteConfirmTitle")}
                  </h3>
                  {deleteConfirm.hasChildren ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-sm font-medium text-[hsl(var(--destructive))]">
                        {t("classifications.deleteHasChildrenTitle")}
                      </p>
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        {t("classifications.deleteHasChildrenMessage")}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                      {t("classifications.deleteConfirmMessage")}
                    </p>
                  )}
                </div>
              </div>
              {deleteError && (
                <div className="mt-3 rounded-md border border-[hsl(var(--destructive))] bg-[hsl(var(--destructive)/0.1)] px-4 py-3 text-sm font-medium text-[hsl(var(--destructive))]">
                  {deleteError}
                </div>
              )}
              {!deleteError ? (
                <div className="flex justify-end mt-6 gap-3">
                  <Button
                    className="text-muted-foreground"
                    size="xl"
                    variant="ghost"
                    onClick={() => {
                      setDeleteConfirm(null);
                      setDeleteError(null);
                    }}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    size="xl"
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(deleteConfirm.id)}
                    loading={deleteMutation.isPending}
                  >
                    {deleteMutation.isPending
                      ? t("classifications.deleting")
                      : t("classifications.deleteClassification")}
                  </Button>
                </div>
              ) : (
                <div className="flex justify-end mt-6 gap-3">
                  <Button
                    size="xl"
                    variant="outline"
                    onClick={() => {
                      setDeleteConfirm(null);
                      setDeleteError(null);
                    }}
                  >
                    {t("common.close")}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full animate-scale-in max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  <FolderTree className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {editingClassification
                      ? t("classifications.editClassification")
                      : t("classifications.createClassification")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {editingClassification
                      ? t("classifications.updateDetails")
                      : formData.parent_name
                        ? `${t("classifications.addingUnder")} "${formData.parent_name}"`
                        : t("classifications.addNewRoot")}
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

            {/* Modal Body - Scrollable */}
            <form
              onSubmit={handleSubmit}
              className="p-6 pb-0 space-y-4 overflow-y-auto flex-1"
            >
              {/* Parent Info Banner (when adding child) */}
              {!editingClassification && formData.parent_name && (
                <div className="flex items-center gap-3 p-3 bg-[hsl(var(--primary)/0.05)] border border-[hsl(var(--primary)/0.2)] rounded-xl">
                  <FolderTree className="w-5 h-5 text-[hsl(var(--primary))]" />
                  <div>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {t("classifications.parentClassification")}
                    </p>
                    <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {formData.parent_name}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("classifications.name")}
                    <span className="text-[hsl(var(--destructive))] ml-1">
                      *
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder={t("classifications.namePlaceholder")}
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                  {errors.name && (
                    <p className="text-xs text-[hsl(var(--destructive))] mt-1">
                      {errors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("classifications.nameAr", "Name (Arabic)")}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    placeholder="الاسم بالعربية"
                    value={formData.name_ar}
                    onChange={(e) =>
                      setFormData({ ...formData, name_ar: e.target.value })
                    }
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                </div>
              </div>

              {/* Only show parent selector when editing */}
              {editingClassification && (
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("classifications.parentClassification")}
                  </label>
                  <Select
                    value={formData.parent_id}
                    disabled={true}
                    onChange={(v) => setFormData({ ...formData, parent_id: v })}
                    options={[
                      { value: "", label: t("locations.noneRootLevel") },
                      ...(classificationsList?.data ?? [])
                        .filter(
                          (c: Classification) =>
                            c.id !== editingClassification?.id,
                        )
                        .map((cls: Classification) => ({
                          value: String(cls.id),
                          label: `${"—".repeat(cls.level)} ${
                            i18n.language === "ar" && cls.name_ar
                              ? cls.name_ar
                              : cls.name
                          }`,
                        })),
                    ]}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("classifications.description")}
                  </label>
                  <textarea
                    placeholder={t("classifications.descriptionPlaceholder")}
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={3}
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("classifications.descriptionAr", "Description (Arabic)")}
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
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                  />
                </div>
              </div>

              <MultiSelect
                label={
                  <>
                    {t("classifications.type")}
                    <span className="text-[hsl(var(--destructive))] ml-1">
                      *
                    </span>
                  </>
                }
                options={ALL_TYPES.map((type) => ({
                  value: type,
                  label: t(`classifications.${type}`),
                }))}
                value={formData.types}
                onChange={(types) => setFormData({ ...formData, types })}
                placeholder={t("classifications.selectTypes", {
                  defaultValue: "Select types…",
                })}
                helperText={t("classifications.typeHelp")}
                error={
                  formData.types.length === 0
                    ? t("classifications.typesRequired", {
                        defaultValue: "Select at least one type",
                      })
                    : undefined
                }
                showFooter
              />

              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("classifications.sortOrder")}
                </label>
                <input
                  type="number"
                  value={formData.sort_order}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      sort_order: parseInt(e.target.value) || 0,
                    })
                  }
                  className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                  min={0}
                />
                <p className="mt-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                  {t("classifications.sortOrderHelp")}
                </p>
              </div>

              {/* NASAQ - only a leaf classification (no sub-classifications) may be marked */}
              {editingClassification &&
              editingClassification.children &&
              editingClassification.children.length > 0 ? (
                <div className="flex items-start gap-2 p-3 bg-[hsl(var(--muted)/0.3)] rounded-xl border border-[hsl(var(--border))]">
                  <Info className="w-4 h-4 text-[hsl(var(--muted-foreground))] mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    {t("classifications.nasaqDisabledParent")}
                  </p>
                </div>
              ) : (
                <div>
                  <label className="flex items-center gap-3 p-3 bg-[hsl(var(--muted)/0.3)] rounded-xl border border-[hsl(var(--border))] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_nasaq}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          is_nasaq: e.target.checked,
                        })
                      }
                      className="rounded border-[hsl(var(--border))]"
                    />
                    <div>
                      <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                        {t("classifications.nasaq")}
                      </p>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        {t("classifications.nasaqHelp")}
                      </p>
                    </div>
                  </label>
                </div>
              )}

              {/* Criticality Configuration Section */}
              <div className="border-t border-[hsl(var(--border))] pt-4 mt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-5 h-5 text-[hsl(var(--primary))]" />
                  <div>
                    <label className="block text-sm font-semibold text-[hsl(var(--foreground))]">
                      {t("classifications.maxClosingTimeByCriticality")}
                    </label>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {t("classifications.criticalitySettingsHelp")}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {priorityValues.map((priority) => {
                    const criticality = formData.criticalities.find(
                      (c) => c.criticality_id === priority.id,
                    );
                    const index = formData.criticalities.findIndex(
                      (c) => c.criticality_id === priority.id,
                    );

                    return (
                      <div
                        key={priority.id}
                        className="flex items-center gap-3 p-3 bg-[hsl(var(--muted)/0.3)] rounded-xl border border-[hsl(var(--border))]"
                        style={{
                          borderLeftColor: priority.color || "#6B7280",
                          borderLeftWidth: "4px",
                        }}
                      >
                        <div
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{
                            backgroundColor: priority.color || "#6B7280",
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">
                            {i18n.language === "ar" && priority.name_ar
                              ? priority.name_ar
                              : priority.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div>
                            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-0.5">
                              {t("classifications.hours")}
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="840"
                              value={criticality?.max_closing_hours || 0}
                              onChange={(e) => {
                                const newCriticalities = [
                                  ...formData.criticalities,
                                ];
                                if (index >= 0) {
                                  newCriticalities[index] = {
                                    ...newCriticalities[index],
                                    max_closing_hours:
                                      parseInt(e.target.value) || 0,
                                  };
                                }
                                setFormData({
                                  ...formData,
                                  criticalities: newCriticalities,
                                });
                              }}
                              className="w-20 px-2 py-1.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                              placeholder={"0"}
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-0.5">
                              {t("classifications.minutes")}
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="59"
                              value={criticality?.max_closing_minutes ?? ""}
                              onChange={(e) => {
                                const newCriticalities = [
                                  ...formData.criticalities,
                                ];
                                if (index >= 0) {
                                  const rawValue = e.target.value;
                                  newCriticalities[index] = {
                                    ...newCriticalities[index],
                                    max_closing_minutes:
                                      rawValue === ""
                                        ? null
                                        : Math.min(
                                            59,
                                            parseInt(rawValue, 10) || 0,
                                          ),
                                  };
                                }
                                setFormData({
                                  ...formData,
                                  criticalities: newCriticalities,
                                });
                              }}
                              className="w-20 px-2 py-1.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                              placeholder={"0"}
                            />
                          </div>
                          {escalationPolicies.length > 0 && (
                            <div>
                              <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-0.5">
                                {t("classifications.escalationPolicy")}
                              </label>
                              <Select
                                size="default"
                                className="min-w-[140px]"
                                value={
                                  (criticality as any)?.escalation_policy_id ||
                                  ""
                                }
                                onChange={(v) => {
                                  const newCriticalities = [
                                    ...formData.criticalities,
                                  ];
                                  if (index >= 0) {
                                    (
                                      newCriticalities[index] as any
                                    ).escalation_policy_id = v || undefined;
                                  }
                                  setFormData({
                                    ...formData,
                                    criticalities: newCriticalities,
                                  });
                                }}
                                options={[
                                  {
                                    value: "",
                                    label: `— ${t("common.none")} —`,
                                  },
                                  ...escalationPolicies.map((p) => ({
                                    value: String(p.id),
                                    label: p.name,
                                  })),
                                ]}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer - Fixed at bottom */}
              <div className="flex justify-end gap-3 py-4 border-t border-[hsl(var(--border))] flex-shrink-0 sticky bottom-0 bg-[hsl(var(--card))] ">
                <Button
                  className="text-muted-foreground"
                  size="xl"
                  variant="ghost"
                  type="button"
                  onClick={closeModal}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  size="xl"
                  type="submit"
                  loading={createMutation.isPending || updateMutation.isPending}
                  icon={
                    !(createMutation.isPending || updateMutation.isPending) ? (
                      <Check className="w-4 h-4" />
                    ) : undefined
                  }
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? t("classifications.saving")
                    : editingClassification
                      ? t("common.update")
                      : t("common.create")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
