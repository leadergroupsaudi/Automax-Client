import React, { useState, useMemo, useCallback } from "react";
import { CODE_FIELD_ENABLED } from "@/utils/fieldConfig";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Plus,
  Edit2,
  Trash2,
  X,
  Check,
  MapPin,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  Globe,
  Building,
  Warehouse,
  Download,
  Upload,
  Info,
  Eye,
  Users,
  Briefcase,
  Power,
  Search,
  MoreHorizontal,
} from "lucide-react";
import { locationApi, userApi, departmentApi } from "../../api/admin";
import axios from "axios";
import { errorLogApi } from "../../api/errorLogs";
import { loadExcelJS } from "@/utils/loadExcelJS";
import { saveAs } from "file-saver";
import type {
  Location,
  LocationCreateRequest,
  LocationUpdateRequest,
  User,
  Department,
} from "../../types";
import { cn } from "@/lib/utils";
import { Button, HierarchicalTreeSelect } from "../../components/ui";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";

interface LocationFormData {
  name: string;
  name_ar: string;
  code: string;
  description: string;
  description_ar: string;
  type: string;
  parent_id: string;
  parent_name: string;
  address: string;
  external_id: string;
}

const initialFormData: LocationFormData = {
  name: "",
  name_ar: "",
  code: "",
  description: "",
  description_ar: "",
  type: "office",
  parent_id: "",
  parent_name: "",
  address: "",
  external_id: "",
};

const locationTypes = [
  { value: "country", label: "Country", icon: Globe },
  { value: "state", label: "State/Province", icon: MapPin },
  { value: "city", label: "City", icon: Building },
  { value: "district", label: "District", icon: MapPin },
  { value: "office", label: "Office", icon: Building },
  { value: "warehouse", label: "Warehouse", icon: Warehouse },
  { value: "branch", label: "Branch", icon: Building },
];

const typeGradients: Record<string, string> = {
  country: "from-[hsl(var(--primary))] to-[hsl(var(--accent))]",
  state: "from-blue-500 to-cyan-500",
  city: "from-emerald-500 to-teal-500",
  district: "from-amber-500 to-orange-500",
  office: "from-indigo-500 to-blue-500",
  warehouse: "from-orange-500 to-red-500",
  branch: "from-rose-500 to-pink-500",
};

const typeBadgeColors: Record<string, string> = {
  country: "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]",
  state: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  city: "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]",
  district: "bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning))]",
  office:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  warehouse:
    "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  branch: "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]",
};

interface TreeNodeProps {
  location: Location;
  level: number;
  onAdd: (parentId: string, parentName: string) => void;
  onEdit: (loc: Location) => void;
  onDelete: (id: string) => void;
  onView: (loc: Location) => void;
  onToggleActive: (loc: Location) => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  t: (key: string) => string;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  location,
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
  const hasChildren = location.children && location.children.length > 0;
  const gradient =
    typeGradients[location.type] ||
    "from-[hsl(var(--muted-foreground))] to-[hsl(var(--foreground))]";
  const displayName =
    i18n.language === "ar" && location.name_ar
      ? location.name_ar
      : location.name;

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
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-[hsl(var(--foreground))]">
                {displayName}
              </h4>
              <span
                className={cn(
                  "px-2 py-0.5 text-xs font-medium rounded-md capitalize",
                  typeBadgeColors[location.type] ||
                    "bg-[hsl(var(--muted))] text-[hsl(var(--foreground))]",
                )}
              >
                {location.type}
              </span>
            </div>
            <p className="text-xs text-[hsl(var(--muted-foreground))] font-mono">
              {location.code}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "px-2.5 py-1 text-xs font-medium rounded-lg",
              location.is_active
                ? "bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
                : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
            )}
          >
            {location.is_active
              ? t("locations.active")
              : t("locations.inactive")}
          </span>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onView(location)}
              className="p-2 text-[hsl(var(--muted-foreground))] hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title={t("locations.viewAssignedUsersDepartments")}
            >
              <Eye className="w-4 h-4" />
            </button>
            {canEdit && (
              <button
                onClick={() => onToggleActive(location)}
                className={cn(
                  "p-2 rounded-lg transition-colors",
                  location.is_active
                    ? "text-[hsl(var(--success))] hover:bg-[hsl(var(--success)/0.1)]"
                    : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted)/0.5)]",
                )}
                title={
                  location.is_active
                    ? t("locations.deactivate")
                    : t("locations.activate")
                }
              >
                <Power className="w-4 h-4" />
              </button>
            )}
            {canCreate && (
              <button
                onClick={() => onAdd(location.id, displayName)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--success))] hover:bg-[hsl(var(--success)/0.1)] rounded-lg transition-colors"
                title={t("locations.addChildLocation")}
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => onEdit(location)}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.1)] rounded-lg transition-colors"
                title={t("common.edit")}
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => onDelete(location.id)}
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
          {location.children!.map((child) => (
            <TreeNode
              key={child.id}
              location={child}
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

export const LocationsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [formData, setFormData] = useState<LocationFormData>(initialFormData);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    errors: string[];
  } | null>(null);
  const [viewingLocation, setViewingLocation] = useState<Location | null>(null);
  const [viewUsers, setViewUsers] = useState<User[]>([]);
  const [viewDepartments, setViewDepartments] = useState<Department[]>([]);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewTab, setViewTab] = useState<"users" | "departments">("users");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportSelectedIds, setExportSelectedIds] = useState<string[]>([]);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  const canCreateLocation =
    isSuperAdmin || hasPermission(PERMISSIONS.LOCATIONS_CREATE);
  const canEditLocation =
    isSuperAdmin || hasPermission(PERMISSIONS.LOCATIONS_UPDATE);
  const canDeleteLocation =
    isSuperAdmin || hasPermission(PERMISSIONS.LOCATIONS_DELETE);

  const { data: treeData, isLoading } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });

  const filterTreeNodes = useCallback(
    (nodes: Location[], q: string): Location[] => {
      if (!q) return nodes;
      return nodes.reduce<Location[]>((acc, node) => {
        const name =
          i18n.language === "ar" && node.name_ar ? node.name_ar : node.name;
        if (
          name.toLowerCase().includes(q) ||
          node.code.toLowerCase().includes(q)
        ) {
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

  const { data: locationsList } = useQuery({
    queryKey: ["admin", "locations", "list"],
    queryFn: () => locationApi.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data: LocationCreateRequest) => locationApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || t("locations.createFailed"));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: LocationUpdateRequest }) =>
      locationApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.error || t("locations.updateFailed"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => locationApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
      setDeleteConfirm(null);
    },
    onError: (err: any) => {
      setDeleteError(err?.response?.data?.error || t("locations.deleteError"));
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      locationApi.update(id, { is_active: isActive } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
    },
    onError: (error: any) => {
      const errorMsg = error?.response?.data?.error;
      toast.error(errorMsg);
    },
  });

  const openCreateModal = (parentId: string = "", parentName: string = "") => {
    setEditingLocation(null);
    setFormData({
      ...initialFormData,
      parent_id: parentId,
      parent_name: parentName,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (location: Location) => {
    const parentLoc = locationsList?.data?.find(
      (l: Location) => l.id === location.parent_id,
    );
    setEditingLocation(location);
    setFormData({
      name: location.name,
      name_ar: location.name_ar || "",
      code: location.code,
      description: location.description,
      description_ar: location.description_ar || "",
      type: location.type,
      parent_id: location.parent_id || "",
      parent_name: parentLoc?.name || "",
      address: location.address,
      external_id: location.external_id || "",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingLocation(null);
    setFormData(initialFormData);
    setErrors({});
  };

  const openViewModal = async (location: Location) => {
    setViewingLocation(location);
    setViewTab("users");
    setViewLoading(true);
    try {
      const [usersRes, deptsRes] = await Promise.all([
        userApi.list(1, 100, "", [], [], [location.id]),
        departmentApi.list(),
      ]);
      setViewUsers(usersRes.data || []);
      const allDepts: Department[] = deptsRes.data || [];
      setViewDepartments(
        allDepts.filter((d) => d.locations?.some((l) => l.id === location.id)),
      );
    } finally {
      setViewLoading(false);
    }
  };
  const validateLocationName = (name: string): string | undefined => {
    const trimmed = name.trim();
    if (!trimmed) return t("locations.nameRequired");
    if (!/[A-Za-z]/.test(trimmed)) return t("common.nameInvalid");
    if (!/^[A-Za-z0-9\s]+$/.test(trimmed)) {
      return t("locations.invalidName");
    }
    return undefined;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    const name = formData.name.trim();
    const name_ar = formData.name_ar.trim();

    const nameError = validateLocationName(name);
    if (nameError) {
      newErrors.name = nameError;
    }

    if (name_ar && !/^[\u0600-\u06FF0-9\s]+$/.test(name_ar)) {
      newErrors.name_ar = t("locations.invalidArabicName", {
        defaultValue:
          "Location name in Arabic can only contain Arabic letters, numbers and spaces",
      });
    }

    if (CODE_FIELD_ENABLED && !formData.code.trim()) {
      newErrors.code = t("locations.codeRequired", {
        defaultValue: "Location code is required",
      });
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const name = formData.name.trim();
    const name_ar = formData.name_ar.trim();

    if (!validateForm()) {
      toast.error(t("errors.validationError"));
      return;
    }

    const payload = {
      name,
      name_ar: name_ar || undefined,
      code: formData.code,
      description: formData.description,
      description_ar: formData.description_ar || undefined,
      type: formData.type,
      parent_id: formData.parent_id || undefined,
      address: formData.address,
      external_id: formData.external_id.trim() || undefined,
    };

    if (editingLocation) {
      updateMutation.mutate({ id: editingLocation.id, data: payload });
    } else {
      createMutation.mutate(payload as LocationCreateRequest);
    }
  };

  const normalizeImportHeader = (header: string | undefined) => {
    if (!header) return "";

    return header
      .toString()
      .trim()
      .replace(/\s*\((required|optional)\)\s*$/i, "")
      .replace(/[\s-]+/g, "_")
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

  const handleExportJson = async () => {
    try {
      setIsExporting(true);
      const blob = await locationApi.export();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `locations_export_${new Date().toISOString().split("T")[0]}.json`;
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

  const flattenLocations = (nodes: Location[]): Location[] => {
    const result: Location[] = [];
    nodes.forEach((node) => {
      result.push(node);
      if (node.children?.length) {
        result.push(...flattenLocations(node.children));
      }
    });
    return result;
  };

  const openLocationExportModal = () => {
    setExportSelectedIds(
      flattenLocations(locationsList?.data ?? []).map(
        (location) => location.id,
      ),
    );
    setIsExportModalOpen(true);
  };

  const handleExportExcel = async (selectedIds?: string[]) => {
    try {
      setIsExporting(true);
      const list =
        typeof selectedIds === "undefined"
          ? (locationsList?.data ?? [])
          : flattenLocations(locationsList?.data ?? []).filter((location) =>
              selectedIds.includes(location.id),
            );

      const workbook = new (await loadExcelJS()).Workbook();
      const worksheet = workbook.addWorksheet("Locations");

      worksheet.columns = [
        { header: "name", key: "name", width: 26 },
        { header: "name_ar", key: "name_ar", width: 26 },
        { header: "code", key: "code", width: 18 },
        { header: "external_reference", key: "external_id", width: 22 },
        { header: "description", key: "description", width: 30 },
        { header: "description_ar", key: "description_ar", width: 30 },
        { header: "type", key: "type", width: 18 },
        { header: "parent_location", key: "parent_location", width: 22 },
        { header: "address", key: "address", width: 30 },
        { header: "is_active", key: "is_active", width: 12 },
      ];

      const allLocations =
        typeof selectedIds === "undefined" ? flattenLocations(list) : list;
      const nameById = new Map<string, string>();
      allLocations.forEach((loc) => nameById.set(loc.id, loc.name));

      allLocations.forEach((loc) => {
        worksheet.addRow({
          name: loc.name,
          name_ar: loc.name_ar || "",
          code: loc.code,
          external_id: loc.external_id || "",
          description: loc.description || "",
          description_ar: loc.description_ar || "",
          type: loc.type,
          parent_location: loc.parent_id
            ? nameById.get(loc.parent_id) || ""
            : "",
          address: loc.address || "",
          is_active: loc.is_active ? "Yes" : "No",
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(
        blob,
        `locations_export_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
      if (selectedIds?.length) {
        setIsExportModalOpen(false);
      }
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const workbook = new (await loadExcelJS()).Workbook();
    const worksheet = workbook.addWorksheet("Locations");

    worksheet.columns = [
      { header: "name (Required)", key: "name", width: 26 },
      { header: "name_ar (Optional)", key: "name_ar", width: 26 },
      ...(!CODE_FIELD_ENABLED
        ? []
        : [{ header: "code (Required)", key: "code", width: 18 }]),
      { header: "description (Optional)", key: "description", width: 30 },
      { header: "description_ar (Optional)", key: "description_ar", width: 30 },
      { header: "type (Optional)", key: "type", width: 18 },
      {
        header: "parent_location (Optional)",
        key: "parent_location",
        width: 22,
      },
      { header: "address (Optional)", key: "address", width: 30 },
    ];

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, "locations_import_template.xlsx");
  };

  const handleImportFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const name = file.name.toLowerCase();
    if (!name.endsWith(".json") && !name.endsWith(".xlsx")) {
      toast.error(t("common.invalidImportFileType"));
      event.target.value = "";
      setImportFile(null);
      return;
    }

    setImportFile(file);
    setIsImportModalOpen(true);
    event.target.value = "";
  };

  const closeImportModal = () => {
    if (isImporting) return;
    setIsImportModalOpen(false);
    setImportFile(null);
  };

  const handleImport = async () => {
    if (!importFile) return;

    try {
      setIsImporting(true);

      if (!importFile.name.toLowerCase().endsWith(".xlsx")) {
        const result = await locationApi.import(importFile);
        setImportResult(result.data || null);
        queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
        setIsImportModalOpen(false);
        setImportFile(null);
        return;
      }

      const arrayBuffer = await importFile.arrayBuffer();
      const workbook = new (await loadExcelJS()).Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) {
        throw new Error("Worksheet not found");
      }

      const headers: string[] = [];
      worksheet.getRow(1).eachCell((cell) => headers.push(cell.text ?? ""));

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
          const normalized: Record<string, string> = {};
          Object.entries(row).forEach(([key, value]) => {
            const normalizedKey = normalizeImportHeader(key);
            if (normalizedKey) {
              normalized[normalizedKey] = String(value ?? "");
            }
          });
          return normalized;
        });

      if (normalizedRows.length === 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import locations",
          error_type: "invalid_file",
          message: "No data found in the import file",
          related_type: "import_file",
          related_label: importFile.name,
        });
        setImportResult({
          imported: 0,
          skipped: 0,
          errors: [t("locations.noDataInFile")],
        });
        return;
      }

      const errors: string[] = [];
      const validPayloads: Array<Record<string, unknown>> = [];

      const seenLocationNames = new Set<string>();
      const seenLocationCodes = new Set<string>();
      const existingLocationNames = new Set(
        flattenLocations(locationsList?.data ?? []).map((loc) =>
          loc.name.trim().toLowerCase(),
        ),
      );
      const existingLocationCodes = new Set(
        flattenLocations(locationsList?.data ?? []).map((loc) =>
          loc.code.trim().toLowerCase(),
        ),
      );

      normalizedRows.forEach((row, index) => {
        const rowNum = index + 1;
        const rowLabel = t("locations.rowLabel", { number: rowNum });
        const name = String(row.name || "").trim();
        const code = String(row.code || "").trim();

        const nameError = validateLocationName(name);
        if (nameError) {
          errors.push(`${rowLabel}: ${nameError}`);
          return;
        }

        if (CODE_FIELD_ENABLED && !code) {
          errors.push(t("locations.importRowCodeRequired", { row: rowLabel }));
          return;
        }

        const normalizedName = name.toLowerCase();
        const normalizedCode = code.toLowerCase();

        if (
          existingLocationNames.has(normalizedName) ||
          seenLocationNames.has(normalizedName)
        ) {
          errors.push(
            t("locations.importDuplicateName", { row: rowLabel, name }),
          );
          return;
        }

        if (
          normalizedCode &&
          (existingLocationCodes.has(normalizedCode) ||
            seenLocationCodes.has(normalizedCode))
        ) {
          errors.push(
            t("locations.importDuplicateCode", { row: rowLabel, code }),
          );
          return;
        }

        seenLocationNames.add(normalizedName);
        if (normalizedCode) seenLocationCodes.add(normalizedCode);

        const parentName = String(row.parent_location || "").trim();
        const parentMatch = !parentName
          ? undefined
          : locationsList?.data?.find(
              (loc: Location) =>
                loc.name.trim().toLowerCase() === parentName.toLowerCase() ||
                loc.code.trim().toLowerCase() === parentName.toLowerCase(),
            );

        if (parentName && !parentMatch) {
          errors.push(
            t("locations.importParentNotFound", {
              row: rowLabel,
              parent: parentName,
            }),
          );
          return;
        }

        const type = String(row.type || "office").trim() || "office";
        const validRow = {
          name: String(row.name || "").trim(),
          name_ar: String(row.name_ar || "").trim() || undefined,
          code: String(row.code || "").trim() || undefined,
          description: String(row.description || "").trim(),
          description_ar: String(row.description_ar || "").trim() || undefined,
          type,
          parent_id: parentMatch?.id || undefined,
          address: String(row.address || "").trim(),
        };

        validPayloads.push(validRow);
      });

      const skippedCount = normalizedRows.length - validPayloads.length;

      if (errors.length > 0) {
        void errorLogApi.Report({
          module: "import",
          action: "Import locations",
          error_type: "row_failed",
          severity: "low",
          message: `${errors.length} row error(s) in the import file`,
          details: errors.slice(0, 20).join("\n"),
          related_type: "import_file",
          related_label: importFile.name,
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
      const jsonFile = new File([jsonBlob], "locations_import.json", {
        type: "application/json",
      });

      const result = await locationApi.import(jsonFile);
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
      queryClient.invalidateQueries({ queryKey: ["admin", "locations"] });
      setIsImportModalOpen(false);
      setImportFile(null);
    } catch (error) {
      console.error("Import failed:", error);
      // File could not be read/parsed in the browser, so the API never saw it.
      // (Server-side failures are already logged by the backend.)
      if (!axios.isAxiosError(error)) {
        void errorLogApi.Report({
          module: "import",
          action: "Import locations",
          error_type: "invalid_file",
          message:
            error instanceof Error
              ? error.message
              : "The import file could not be read",
          related_type: "import_file",
          related_label: importFile.name,
        });
      }
      toast.error(t("locations.failedToImport"));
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
              <MapPin className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h2 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("locations.title")}
            </h2>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {t("locations.subtitle")}
          </p>
        </div>
      </div>

      {/* Location Types Legend */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-5">
        <p className="text-sm font-semibold text-[hsl(var(--foreground))] mb-3">
          {t("locations.locationTypes")}
        </p>
        <div className="flex flex-wrap gap-2">
          {locationTypes.map((type) => (
            <div
              key={type.value}
              className={cn(
                "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg",
                typeBadgeColors[type.value],
              )}
            >
              <type.icon className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">
                {t(
                  `locations.type${type.value.charAt(0).toUpperCase() + type.value.slice(1)}`,
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Location Tree */}
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {/* Header with Add Root Button */}
        <div className="px-6 py-4 bg-[hsl(var(--muted)/0.5)] border-b border-[hsl(var(--border))] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.2)]">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {t("locations.hierarchy")}
              </h3>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {treeData?.data?.length || 0} {t("locations.rootLocations")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
                        openLocationExportModal();
                      }}
                      disabled={isExporting}
                      className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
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
                      <Download className="w-4 h-4" />
                      {t("common.downloadExcelTemplate")}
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
              {isImporting ? t("common.importing") : t("common.import")}
            </Button>
            {canCreateLocation && (
              <button
                onClick={() => openCreateModal()}
                className="flex items-center gap-2 px-4 py-2 bg-linear-to-r from-primary to-accent text-[hsl(var(--primary-foreground))] rounded-lg hover:bg-[hsl(var(--primary)/0.9)] transition-colors text-sm font-medium shadow-md shadow-[hsl(var(--primary)/0.25)]"
              >
                <Plus className="w-4 h-4" />
                {t("locations.addRootLocation")}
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
              {t("locations.loading")}
            </p>
          </div>
        ) : treeData?.data?.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[hsl(var(--primary)/0.25)]">
              <MapPin className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("locations.noLocationsYet")}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))] mb-6">
              {t("locations.createFirstLocation")}
            </p>
            {canCreateLocation && (
              <Button
                onClick={() => openCreateModal()}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                {t("locations.createLocation")}
              </Button>
            )}
          </div>
        ) : displayedTreeNodes.length === 0 && search ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-[hsl(var(--muted))] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-[hsl(var(--muted-foreground))]" />
            </div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
              {t("locations.noSearchResults", {
                defaultValue: "No locations found",
              })}
            </h3>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t("locations.tryDifferentSearch", {
                defaultValue: "Try a different search term",
              })}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[hsl(var(--border))]">
            {displayedTreeNodes.map((loc: Location) => (
              <TreeNode
                key={loc.id}
                location={loc}
                level={0}
                onAdd={openCreateModal}
                onEdit={openEditModal}
                onDelete={setDeleteConfirm}
                onView={openViewModal}
                onToggleActive={(l) =>
                  toggleActiveMutation.mutate({
                    id: l.id,
                    isActive: !l.is_active,
                  })
                }
                canCreate={canCreateLocation}
                canEdit={canEditLocation}
                canDelete={canDeleteLocation}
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
                  {t("locations.selectLocationsToExport")}
                </h3>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                  {t("locations.allLocationsSelectedByDefault")}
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
                maxHeight="300px"
                leafOnly={false}
                hierarchyType="location"
                label={t("locations.title")}
              />
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))]">
              <Button
                variant="ghost"
                onClick={() => setIsExportModalOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => handleExportExcel(exportSelectedIds)}
                disabled={exportSelectedIds.length === 0}
                leftIcon={<Download className="w-4 h-4" />}
              >
                {t("common.exportExcel")}
              </Button>
            </div>
          </div>
        </div>
      )}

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
                    {t("locations.importLocationsTitle")}
                  </h3>
                </div>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 ml-11">
                  {t("locations.importLocationsSubtitle")}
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
                  {t("common.selectJsonOrExcelFile")}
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
                      <li>{t("common.validJsonOrExcelRequired")}</li>
                      <li>{t("common.rowsSkippedListedAfterImport")}</li>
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
                {isImporting
                  ? t("common.importing")
                  : t("locations.importLocationsTitle")}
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
                      {t("locations.locationsImportedSuccessfully")}
                    </p>
                    {importResult.skipped > 0 && (
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        <span className="font-medium text-[hsl(var(--warning))]">
                          {importResult.skipped}
                        </span>{" "}
                        {t("locations.locationsSkipped")}
                      </p>
                    )}
                    {importResult.errors.length > 0 && (
                      <div className="mt-3 max-h-40 overflow-y-auto">
                        <p className="text-xs font-medium text-[hsl(var(--destructive))] mb-2">
                          {t("locations.errors")}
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
                <Button onClick={() => setImportResult(null)}>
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
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 bg-[hsl(var(--destructive)/0.1)] rounded-xl flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-[hsl(var(--destructive))]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("locations.deleteConfirmTitle")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                    {t("locations.deleteConfirmMessage")}
                  </p>
                </div>
              </div>
              {deleteError && (
                <div className="my-3 rounded-md border border-[hsl(var(--destructive))] bg-[hsl(var(--destructive)/0.1)] px-4 py-3 text-sm font-medium text-[hsl(var(--destructive))]">
                  {deleteError}
                </div>
              )}

              {!deleteError ? (
                <div className="flex justify-end gap-3">
                  <Button
                    variant="ghost"
                    onClick={() => setDeleteConfirm(null)}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(deleteConfirm)}
                    isLoading={deleteMutation.isPending}
                  >
                    {deleteMutation.isPending
                      ? t("locations.deleting")
                      : t("locations.deleteLocation")}
                  </Button>
                </div>
              ) : (
                <div className="flex justify-end mt-6 gap-3">
                  <Button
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

      {/* View Assigned Users & Departments Modal */}
      {viewingLocation && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col animate-scale-in">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-10 h-10 bg-gradient-to-br rounded-xl flex items-center justify-center shadow-lg",
                    typeGradients[viewingLocation.type] ||
                      "from-blue-500 to-cyan-500",
                  )}
                >
                  <MapPin className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {i18n.language === "ar" && viewingLocation.name_ar
                      ? viewingLocation.name_ar
                      : viewingLocation.name}
                  </h3>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] font-mono">
                    {viewingLocation.code} · {viewingLocation.type}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingLocation(null)}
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
                      {t("locations.noUsersAssigned")}
                    </p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                      {t("locations.noUsersAreAssignedToThisLocation")}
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
                    {t("locations.noDepartmentsAreAssignedToThisLocation")}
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
              <Button onClick={() => setViewingLocation(null)}>
                {t("common.close")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  <MapPin className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {editingLocation
                      ? t("locations.editLocation")
                      : t("locations.createLocation")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {editingLocation
                      ? t("locations.updateDetails")
                      : formData.parent_name
                        ? `${t("locations.addingUnder")} "${formData.parent_name}"`
                        : t("locations.addNewRoot")}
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
            >
              <div className="p-6 space-y-4">
                {/* Parent Info Banner (when adding child) */}
                {!editingLocation && formData.parent_name && (
                  <div className="flex items-center gap-3 p-3 bg-[hsl(var(--primary)/0.05)] border border-[hsl(var(--primary)/0.2)] rounded-xl">
                    <MapPin className="w-5 h-5 text-[hsl(var(--primary))]" />
                    <div>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        {t("locations.parentLocation")}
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
                      {t("locations.name")}
                      <span className="text-[hsl(var(--destructive))] ml-1">
                        *
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("locations.namePlaceholder")}
                      value={formData.name}
                      onChange={(e) => {
                        setFormData({ ...formData, name: e.target.value });
                        if (errors.name) {
                          setErrors({ ...errors, name: "" });
                        }
                      }}
                      className={`w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all ${errors.name ? "border-[hsl(var(--destructive))]" : ""}`}
                    />
                    {errors.name && (
                      <p className="mt-1 text-xs text-[hsl(var(--destructive))]">
                        {errors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("locations.nameAr", "Name (Arabic)")}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      placeholder="الاسم بالعربية"
                      value={formData.name_ar}
                      onChange={(e) => {
                        setFormData({ ...formData, name_ar: e.target.value });

                        if (errors.name_ar) {
                          setErrors((prev) => ({
                            ...prev,
                            name_ar: "",
                          }));
                        }
                      }}
                      className={`w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all ${errors.name_ar ? "border-[hsl(var(--destructive))]" : ""}`}
                    />
                    {errors.name_ar && (
                      <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                        {errors.name_ar}
                      </p>
                    )}
                  </div>
                </div>

                {CODE_FIELD_ENABLED ? (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("locations.code")}{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("locations.codePlaceholder")}
                      value={formData.code}
                      onChange={(e) => {
                        setFormData({ ...formData, code: e.target.value });
                        if (errors.code) {
                          setErrors({ ...errors, code: "" });
                        }
                      }}
                      className={`w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] font-mono focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all ${errors.code ? "border-[hsl(var(--destructive))]" : ""}`}
                    />
                    {errors.code && (
                      <p className="mt-1 text-xs text-[hsl(var(--destructive))]">
                        {errors.code}
                      </p>
                    )}
                  </div>
                ) : null}

                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("locations.externalId")}
                  </label>
                  <input
                    type="text"
                    placeholder={t("locations.externalIdPlaceholder")}
                    value={formData.external_id}
                    onChange={(e) =>
                      setFormData({ ...formData, external_id: e.target.value })
                    }
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] font-mono focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                  />
                  <p className="mt-1 text-xs text-[hsl(var(--muted-foreground))]">
                    {t("locations.externalIdHint")}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("locations.type")}
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) =>
                      setFormData({ ...formData, type: e.target.value })
                    }
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                  >
                    {locationTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {t(
                          `locations.type${type.value.charAt(0).toUpperCase() + type.value.slice(1)}`,
                        )}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Only show parent selector when editing */}
                {editingLocation && (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("locations.parentLocation")}
                    </label>
                    <select
                      disabled={true}
                      value={formData.parent_id}
                      onChange={(e) =>
                        setFormData({ ...formData, parent_id: e.target.value })
                      }
                      className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                    >
                      <option value="">{t("locations.noneRootLevel")}</option>
                      {locationsList?.data
                        ?.filter((l: Location) => l.id !== editingLocation?.id)
                        .map((loc: Location) => (
                          <option key={loc.id} value={loc.id}>
                            {i18n.language === "ar" && loc.name_ar
                              ? loc.name_ar
                              : loc.name}{" "}
                            ({loc.type})
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                    {t("locations.address")}
                  </label>
                  <textarea
                    placeholder={t("locations.addressPlaceholder")}
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    rows={2}
                    className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("locations.description")}
                    </label>
                    <textarea
                      placeholder={t("locations.descriptionPlaceholder")}
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      rows={2}
                      className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("locations.descriptionAr", "Description (Arabic)")}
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
                      rows={2}
                      className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
                <Button variant="ghost" type="button" onClick={closeModal}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  isLoading={
                    createMutation.isPending || updateMutation.isPending
                  }
                  leftIcon={
                    !(createMutation.isPending || updateMutation.isPending) ? (
                      <Check className="w-4 h-4" />
                    ) : undefined
                  }
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? t("locations.saving")
                    : editingLocation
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
