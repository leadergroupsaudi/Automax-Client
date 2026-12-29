import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  X,
  Check,
  GitBranch,
  Settings2,
  AlertTriangle,
  RotateCcw,
  Archive,
  ChevronDown,
  ChevronUp,
  Upload,
} from "lucide-react";
import { workflowApi } from "../../api/admin";
import type {
  Workflow,
  WorkflowCreateRequest,
  WorkflowUpdateRequest,
  WorkflowFilter,
} from "../../types";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { usePermissions } from "../../hooks/usePermissions";
import { PERMISSIONS } from "../../constants/permissions";
import {
  validateCode,
  validateName,
  validateRequired,
} from "@/utils/validations";
import { WorkflowFilters } from "@/components/workflow";
import WorkflowCard from "@/components/workflow/WorkflowCard";

interface WorkflowFormData {
  name: string;
  name_ar: string;
  code: string;
  description: string;
  description_ar: string;
  is_default: boolean;
  classification_ids: string[];
}

const initialFormData: WorkflowFormData = {
  name: "",
  name_ar: "",
  code: "",
  description: "",
  description_ar: "",
  is_default: false,
  classification_ids: [],
};

export const WorkflowsPage: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);

  const canCreateWorkflow =
    isSuperAdmin || hasPermission(PERMISSIONS.WORKFLOWS_CREATE);
  const [formData, setFormData] = useState<WorkflowFormData>(initialFormData);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [permanentDeleteConfirm, setPermanentDeleteConfirm] = useState<
    string | null
  >(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});

  const isWorkflowCodeEnabled =
    (window.APP_CONFIG?.ENABLE_WORKFLOW_CODE ??
      import.meta.env.VITE_ENABLE_WORKFLOW_CODE) === "true";

  const defaultFilter: WorkflowFilter = {
    page: 1,
    limit: 20,
    search: "",
  };
  const [filter, setFilter] = useState<WorkflowFilter>(defaultFilter);
  const onFilterChange = <K extends keyof WorkflowFilter>(
    key: K,
    value: WorkflowFilter[K],
  ) => {
    setFilter((prev) => {
      return {
        ...prev,
        [key]: value,
      };
    });
  };

  const onClearFilters = () => {
    setFilter(defaultFilter);
  };

  const hasActiveFilters = Object.entries(filter)
    .filter(([key]) => !["page", "limit"].includes(key))
    .some(([, value]) => value !== "" && value !== null && value !== undefined);

  const { data: workflowsData, isLoading } = useQuery({
    queryKey: ["admin", "workflows", filter],
    queryFn: () => workflowApi.listWithFilters(filter),
  });

  // const { data: classificationsData } = useQuery({
  //   queryKey: ["admin", "classifications", "tree"],
  //   queryFn: () => classificationApi.getTree(),
  // });

  const { data: deletedWorkflowsData, isLoading: isLoadingDeleted } = useQuery({
    queryKey: ["admin", "workflows", "deleted"],
    queryFn: () => workflowApi.listDeleted(),
    enabled: showDeleted,
  });

  const createMutation = useMutation({
    mutationFn: (data: WorkflowCreateRequest) => workflowApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      toast.success(t("workflows.workflowCreatedSuccessfully"));
      closeModal();
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message ||
        t("workflows.failedToCreateWorkflow");
      toast.error(t("workflows.failedToCreateWorkflow"), {
        description: errorMessage,
        duration: 5000,
      });
      console.error("Create workflow error:", error);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: WorkflowUpdateRequest }) =>
      workflowApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      toast.success(t("workflows.workflowUpdatedSuccessfully"));
      closeModal();
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.message ||
        error.message ||
        t("workflows.failedToUpdateWorkflow");
      toast.error(t("workflows.failedToUpdateWorkflow"), {
        description: errorMessage,
        duration: 5000,
      });
      console.error("Update workflow error:", error);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => workflowApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      toast.success(t("workflows.workflowDeletedSuccessfully"));
      setDeleteConfirm(null);
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        t("workflows.failedToDeleteWorkflow");
      toast.error(t("workflows.failedToDeleteWorkflow"), {
        description: errorMessage,
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => workflowApi.duplicate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      toast.success(t("workflows.workflowDuplicatedSuccessfully"));
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        t("workflows.failedToDuplicateWorkflow");
      toast.error(t("workflows.failedToDuplicateWorkflow"), {
        description: errorMessage,
      });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => workflowApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      queryClient.invalidateQueries({
        queryKey: ["admin", "workflows", "deleted"],
      });
      toast.success(t("workflows.workflowRestoredSuccessfully"));
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        t("workflows.failedToRestoreWorkflow");
      toast.error(t("workflows.failedToRestoreWorkflow"), {
        description: errorMessage,
      });
    },
  });

  const permanentDeleteMutation = useMutation({
    mutationFn: (id: string) => workflowApi.permanentDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "workflows", "deleted"],
      });
      toast.success(t("workflows.workflowPermanentlyDeleted"));
      setPermanentDeleteConfirm(null);
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        t("workflows.failedToPermanentlyDeleteWorkflow");
      toast.error(t("workflows.failedToPermanentlyDeleteWorkflow"), {
        description: errorMessage,
      });
    },
  });

  const exportMutation = useMutation({
    mutationFn: async (id: string) => {
      const blob = await workflowApi.export(id);
      const workflow = workflowsData?.data?.find((w) => w.id === id);
      const filename = `workflow_${workflow?.code}_${Date.now()}.json`;

      // Trigger browser download
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => workflowApi.import(file),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "workflows"] });
      setIsImportModalOpen(false);
      setImportFile(null);

      if (response.data?.warnings && response.data.warnings.length > 0) {
        setImportWarnings(response.data.warnings);
      }
    },
  });

  const openCreateModal = () => {
    setEditingWorkflow(null);
    setFormData(initialFormData);
    setIsModalOpen(true);
  };

  const openEditModal = (workflow: Workflow) => {
    setEditingWorkflow(workflow);
    setFormData({
      name: workflow.name,
      name_ar: workflow.name_ar || "",
      code: workflow.code || "",
      description: workflow.description,
      description_ar: workflow.description_ar || "",
      is_default: workflow.is_default,
      classification_ids: workflow.classifications?.map((c) => c.id) || [],
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingWorkflow(null);
    setFormData(initialFormData);
    setValidationErrors({});
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    const name = formData.name;
    const code = formData.code;

    if (!validateRequired(name)) {
      newErrors.name = t("workflows.nameRequired");
    } else if (!validateName(name)) {
      newErrors.name = t("workflows.invalidName");
    }

    if (isWorkflowCodeEnabled) {
      if (!validateRequired(code)) {
        newErrors.code = t("workflows.codeRequired");
      } else if (!validateCode(code)) {
        newErrors.code = t("workflows.invalidCode");
      }
    }

    setValidationErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      toast.error(t("errors.validationError"));
      return;
    }
    if (editingWorkflow) {
      updateMutation.mutate({
        id: editingWorkflow.id,
        data: {
          name: formData.name,
          name_ar: formData.name_ar,
          ...(isWorkflowCodeEnabled ? { code: formData.code } : {}),
          description: formData.description,
          description_ar: formData.description_ar,
          is_default: formData.is_default,
          classification_ids: formData.classification_ids,
        },
      });
    } else {
      // When creating, only send basic info. Classifications/locations are configured later in the designer.
      createMutation.mutate({
        name: formData.name,
        name_ar: formData.name_ar,
        ...(isWorkflowCodeEnabled ? { code: formData.code } : {}),
        description: formData.description,
        description_ar: formData.description_ar,
      });
    }
  };

  // const toggleClassification = (classId: string) => {
  //   setFormData((prev) => ({
  //     ...prev,
  //     classification_ids: prev.classification_ids.includes(classId)
  //       ? prev.classification_ids.filter((id) => id !== classId)
  //       : [...prev.classification_ids, classId],
  //   }));
  // };

  // const flattenClassifications = (
  //   classifications: Classification[],
  // ): Classification[] => {
  //   const result: Classification[] = [];
  //   const flatten = (items: Classification[], level = 0) => {
  //     for (const item of items) {
  //       result.push({ ...item, level });
  //       if (item.children && item.children.length > 0) {
  //         flatten(item.children, level + 1);
  //       }
  //     }
  //   };
  //   flatten(classifications);
  //   return result;
  // };

  // const flatClassifications = classificationsData?.data
  //   ? flattenClassifications(classificationsData.data)
  //   : [];

  const getWorkflowGradient = (workflow: Workflow) => {
    if (workflow.is_default) return "from-amber-500 to-orange-500";
    const gradients = [
      "from-violet-500 to-purple-500",
      "from-blue-500 to-cyan-500",
      "from-emerald-500 to-teal-500",
      "from-rose-500 to-pink-500",
      "from-indigo-500 to-blue-500",
    ];
    const index = workflow.name.charCodeAt(0) % gradients.length;
    return gradients[index];
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
              <GitBranch className="w-5 h-5 text-[hsl(var(--primary))]" />
            </div>
            <h2 className="text-2xl font-bold text-[hsl(var(--foreground))]">
              {t("workflows.title")}
            </h2>
          </div>
          <p className="text-[hsl(var(--muted-foreground))] mt-1 ml-12">
            {t("workflows.subtitle")}
          </p>
        </div>

        {canCreateWorkflow && (
          <div className="flex gap-2">
            <Button
              size="xl"
              variant="outline"
              onClick={() => setIsImportModalOpen(true)}
              icon={<Upload className="w-4 h-4" />}
            >
              {t("common.import")}
            </Button>
            <Button
              size="xl"
              onClick={openCreateModal}
              icon={<Plus className="w-4 h-4" />}
            >
              {t("workflows.addWorkflow")}
            </Button>
          </div>
        )}
      </div>

      {/* SEARCH AND FILTER */}
      <WorkflowFilters
        filter={filter}
        onFilterChange={onFilterChange}
        onClearFilters={onClearFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Workflows Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 animate-pulse"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-[hsl(var(--muted))] rounded-xl" />
                  <div className="flex-1">
                    <div className="h-5 bg-[hsl(var(--muted))] rounded w-1/2 mb-2" />
                    <div className="h-4 bg-[hsl(var(--muted))] rounded w-3/4" />
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="h-3 bg-[hsl(var(--muted))] rounded w-full" />
                  <div className="h-3 bg-[hsl(var(--muted))] rounded w-2/3" />
                </div>
              </div>
            ))
          : workflowsData?.data?.map((workflow: Workflow) => (
              <WorkflowCard
                key={workflow.id}
                workflow={workflow}
                onEdit={openEditModal}
                getWorkflowGradient={getWorkflowGradient}
                onDelete={setDeleteConfirm}
                onDuplicate={(id) => duplicateMutation.mutate(id)}
                onExport={(id) => exportMutation.mutate(id)}
              />
            ))}
      </div>

      {/* Empty state */}
      {!isLoading && workflowsData?.data?.length === 0 && (
        <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[hsl(var(--primary)/0.25)]">
            <GitBranch className="w-8 h-8 text-white" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("workflows.noWorkflows")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6">
            {t("workflows.noWorkflowsDesc")}
          </p>
          {canCreateWorkflow && (
            <Button
              size="xl"
              onClick={openCreateModal}
              icon={<Plus className="w-4 h-4" />}
            >
              {t("workflows.createWorkflow")}
            </Button>
          )}
        </div>
      )}

      {/* Deleted Workflows Section */}
      <div className="mt-8">
        <button
          onClick={() => setShowDeleted(!showDeleted)}
          className="flex items-center gap-2 text-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
        >
          <Archive className="w-4 h-4" />
          {t("workflows.deletedWorkflows")}
          {showDeleted ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          {deletedWorkflowsData?.data &&
            deletedWorkflowsData.data.length > 0 && (
              <span className="px-2 py-0.5 text-xs bg-[hsl(var(--muted))] rounded-full">
                {deletedWorkflowsData.data.length}
              </span>
            )}
        </button>

        {showDeleted && (
          <div className="mt-4">
            {isLoadingDeleted ? (
              <div className="flex items-center justify-center py-8">
                <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : deletedWorkflowsData?.data?.length === 0 ? (
              <div className="bg-[hsl(var(--muted)/0.3)] rounded-xl p-6 text-center">
                <Archive className="w-8 h-8 text-[hsl(var(--muted-foreground))] mx-auto mb-2" />
                <p className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("workflows.noDeletedWorkflows")}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {deletedWorkflowsData?.data?.map((workflow: Workflow) => (
                  <div
                    key={workflow.id}
                    className="relative bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 opacity-75"
                  >
                    <div className="absolute top-3 end-3 px-2 py-1 text-xs font-medium bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))] rounded-lg">
                      {t("workflows.deleted")}
                    </div>

                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-12 h-12 bg-[hsl(var(--muted))] rounded-xl flex items-center justify-center">
                        <GitBranch className="w-6 h-6 text-[hsl(var(--muted-foreground))]" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                          {workflow.name}
                        </h3>
                        <p className="text-sm text-[hsl(var(--muted-foreground))] font-mono">
                          {workflow.code}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-[hsl(var(--muted-foreground))] line-clamp-2 mb-4">
                      {workflow.description || t("workflows.noDescription")}
                    </p>

                    <div className="flex items-center gap-2 pt-4 border-t border-[hsl(var(--border))]">
                      <Button
                        size="lg"
                        variant="ghost"
                        onClick={() => restoreMutation.mutate(workflow.id)}
                        loading={restoreMutation.isPending}
                        icon={<RotateCcw className="w-4 h-4" />}
                        className="text-muted-foreground flex-1"
                      >
                        {t("workflows.restore")}
                      </Button>
                      <Button
                        size="lg"
                        variant="destructive"
                        onClick={() => setPermanentDeleteConfirm(workflow.id)}
                        icon={<Trash2 className="w-4 h-4" />}
                        className="flex-1"
                      >
                        {t("workflows.permanentDelete")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal (Soft Delete) */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
            <div className="p-6">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Archive className="w-6 h-6 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("workflows.deleteWorkflow")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                    {t("workflows.softDeleteMessage")}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  className="text-muted-foreground"
                  size="xl"
                  variant="ghost"
                  onClick={() => setDeleteConfirm(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  size="xl"
                  variant="destructive"
                  onClick={() => deleteMutation.mutate(deleteConfirm)}
                  loading={deleteMutation.isPending}
                >
                  {deleteMutation.isPending
                    ? t("workflows.deleting")
                    : t("workflows.deleteWorkflow")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {permanentDeleteConfirm && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
            <div className="p-6">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 bg-[hsl(var(--destructive)/0.1)] rounded-xl flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-[hsl(var(--destructive))]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("workflows.permanentDeleteTitle")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                    {t("workflows.permanentDeleteMessage")}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button
                  className="text-muted-foreground"
                  size="xl"
                  variant="ghost"
                  onClick={() => setPermanentDeleteConfirm(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  size="xl"
                  variant="destructive"
                  onClick={() =>
                    permanentDeleteMutation.mutate(permanentDeleteConfirm)
                  }
                  loading={permanentDeleteMutation.isPending}
                >
                  {permanentDeleteMutation.isPending
                    ? t("workflows.deleting")
                    : t("workflows.permanentDelete")}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] rounded-xl flex items-center justify-center shadow-lg shadow-[hsl(var(--primary)/0.25)]">
                  <GitBranch className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {editingWorkflow
                      ? t("workflows.editWorkflow")
                      : t("workflows.createWorkflow")}
                  </h3>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {editingWorkflow
                      ? t("workflows.updateDetails")
                      : t("workflows.addTemplate")}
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
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("workflows.workflowName")}
                      <span className="text-[hsl(var(--destructive))] ml-1">
                        *
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("workflows.workflowNamePlaceholder")}
                      value={formData.name}
                      onChange={(e) => {
                        setFormData((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }));
                        if (validationErrors.name) {
                          setValidationErrors({
                            ...validationErrors,
                            name: "",
                          });
                        }
                      }}
                      className={`w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all ${
                        validationErrors.name
                          ? "border-[hsl(var(--destructive))]"
                          : "border-slate-300 dark:border-slate-600"
                      }`}
                      required
                    />
                    {validationErrors.code && (
                      <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                        {validationErrors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("common.nameAr")}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      placeholder={t("common.nameArPlaceholder")}
                      value={formData.name_ar}
                      onChange={(e) =>
                        setFormData({ ...formData, name_ar: e.target.value })
                      }
                      className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all"
                    />
                  </div>
                </div>

                {isWorkflowCodeEnabled && (
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("workflows.workflowCode")}
                      <span className="text-[hsl(var(--destructive))] ml-1">
                        *
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder={t("workflows.workflowCodePlaceholder")}
                      value={formData.code}
                      onChange={(e) => {
                        setFormData({ ...formData, code: e.target.value });
                        if (validationErrors.code) {
                          setValidationErrors({
                            ...validationErrors,
                            code: "",
                          });
                        }
                      }}
                      className={`w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all ${
                        validationErrors.code
                          ? "border-[hsl(var(--destructive))]"
                          : "border-slate-300 dark:border-slate-600"
                      }`}
                      required
                    />
                    {validationErrors.code && (
                      <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                        {validationErrors.code}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                      {t("workflows.codeHint")}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("workflows.description")}
                    </label>
                    <textarea
                      placeholder={t("workflows.descriptionPlaceholder")}
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      rows={3}
                      className="w-full px-4 py-2.5 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("common.descriptionAr")}
                    </label>
                    <textarea
                      dir="rtl"
                      placeholder={t("common.descriptionArPlaceholder")}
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

                {/* Info message for create mode */}
                {!editingWorkflow && (
                  <div className="flex items-start gap-3 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                    <Settings2 className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-1">
                        {t("workflows.configureLater")}
                      </p>
                      <p className="text-xs text-blue-600/80 dark:text-blue-400/80">
                        {t("workflows.afterCreatingTheWorkflowYouCanConfigure")}
                      </p>
                    </div>
                  </div>
                )}

                {editingWorkflow && (
                  <>
                    <div className="flex items-center gap-3 p-4 bg-[hsl(var(--muted)/0.5)] rounded-xl">
                      <input
                        type="checkbox"
                        id="is_default"
                        checked={formData.is_default}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            is_default: e.target.checked,
                          })
                        }
                        className="w-4 h-4 text-[hsl(var(--primary))] border-[hsl(var(--border))] rounded focus:ring-[hsl(var(--primary))]"
                      />
                      <label
                        htmlFor="is_default"
                        className="text-sm font-medium text-[hsl(var(--foreground))]"
                      >
                        {t("workflows.setAsDefault")}
                      </label>
                    </div>

                    {/* Classifications Section - Only shown in edit mode */}
                    {/* { (
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <label className="text-sm font-medium text-[hsl(var(--foreground))]">
                            {t("workflows.classificationsLabel")}
                          </label>
                          <span className="px-2.5 py-1 text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] rounded-lg">
                            {formData.classification_ids.length}{" "}
                            {t("workflows.selected")}
                          </span>
                        </div>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] mb-3">
                          {t("workflows.assignClassifications")}
                        </p>

                        <div className="border border-[hsl(var(--border))] rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                          {flatClassifications.length === 0 ? (
                            <div className="p-6 text-center text-[hsl(var(--muted-foreground))] text-sm">
                              {t("workflows.noClassifications")}
                            </div>
                          ) : (
                            <div className="p-3 space-y-2">
                              {flatClassifications.map((classification) => (
                                <label
                                  key={classification.id}
                                  className={cn(
                                    "flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all",
                                    formData.classification_ids.includes(
                                      classification.id,
                                    )
                                      ? "bg-[hsl(var(--primary)/0.05)] border-2 border-[hsl(var(--primary)/0.3)]"
                                      : "bg-[hsl(var(--background))] border-2 border-[hsl(var(--border))] hover:border-[hsl(var(--muted-foreground)/0.3)]",
                                  )}
                                  style={{
                                    paddingLeft: `${(classification.level || 0) * 16 + 12}px`,
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.classification_ids.includes(
                                      classification.id,
                                    )}
                                    onChange={() =>
                                      toggleClassification(classification.id)
                                    }
                                    className="w-4 h-4 text-[hsl(var(--primary))] border-[hsl(var(--border))] rounded focus:ring-[hsl(var(--primary))]"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <span className="text-sm font-medium text-[hsl(var(--foreground))] block truncate">
                                      {classification.name}
                                    </span>
                                    {classification.description && (
                                      <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                        {classification.description}
                                      </span>
                                    )}
                                  </div>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )} */}
                  </>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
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
                    ? t("workflows.saving")
                    : editingWorkflow
                      ? t("workflows.updateWorkflow")
                      : t("workflows.createWorkflow")}
                </Button>
              </div>
            </form>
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
                    {t("common.importWorkflow")}
                  </h3>
                </div>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 ml-11">
                  {t("workflows.uploadAJsonFileToImportWorkflow")}
                </p>
              </div>
              <button
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportFile(null);
                }}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("workflows.selectJsonFile")}
                </label>
                <label
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border cursor-pointer transition-all",
                    "bg-[hsl(var(--background))] border-[hsl(var(--border))]",
                    "hover:border-[hsl(var(--primary))]",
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
                    accept=".json,application/json"
                    onChange={(e) => setImportFile(e.target.files?.[0] || null)}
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
                      <li>{t("workflows.fileMustBeAValidJsonWorkflow")}</li>
                      <li>{t("workflows.maxFileSize10mb")}</li>
                      <li>
                        {t(
                          "workflows.duplicateWorkflowCodesWillBeRenamedAutomatically",
                        )}
                      </li>
                      <li>
                        {t(
                          "workflows.missingRolesOrClassificationsWillShowWarnings",
                        )}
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
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportFile(null);
                }}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="xl"
                onClick={() => {
                  if (importFile) {
                    importMutation.mutate(importFile);
                  }
                }}
                disabled={!importFile}
                loading={importMutation.isPending}
                icon={
                  !importMutation.isPending ? (
                    <Upload className="w-4 h-4" />
                  ) : undefined
                }
              >
                {importMutation.isPending
                  ? t("common.importing")
                  : t("workflows.importWorkflow")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Warnings Modal */}
      {importWarnings.length > 0 && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-2xl shadow-2xl border border-[hsl(var(--border))] max-w-lg w-full">
            <div className="flex items-center justify-between p-6 border-b border-[hsl(var(--border))]">
              <div>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                  </div>
                  <h3 className="text-xl font-bold text-[hsl(var(--foreground))]">
                    {t("common.importWarnings")}
                  </h3>
                </div>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 ml-11">
                  {t("workflows.workflowImportedWithWarnings")}
                </p>
              </div>
              <button
                onClick={() => setImportWarnings([])}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3">
              {importWarnings.map((warning, index) => (
                <div
                  key={index}
                  className="flex gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {warning}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]">
              <Button size="xl" onClick={() => setImportWarnings([])}>
                {t("common.close")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
