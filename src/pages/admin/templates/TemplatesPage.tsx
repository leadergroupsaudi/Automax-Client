import { useEffect, useMemo, useState } from "react";

import {
  Plus,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
  Search,
  Filter,
  Edit2,
  Trash2,
} from "lucide-react";

import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button, Input } from "@/components/ui";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ConfirmationModal } from "@/components/common/ConfirmationModal";
import { notificationTemplateApi } from "@/api/admin";
import {
  ACTION_OPTIONS,
  CHANNEL_OPTIONS,
  MODULE_OPTIONS,
  STATUS_OPTIONS,
} from "@/constants/template";
import type { NotificationTemplate } from "@/types";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_DEBOUNCE_MS, searchTermFor } from "@/constants/search";

const getErrorMessage = (error: unknown, fallback: string) => {
  const apiError = error as {
    response?: { data?: { error?: string; message?: string } };
    message?: string;
  };

  return (
    apiError.response?.data?.error ||
    apiError.response?.data?.message ||
    apiError.message ||
    fallback
  );
};

export default function TemplatesPage() {
  const { t } = useTranslation();

  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState<boolean>(false);

  // The search box keeps its own state so typing stays responsive; the URL
  // (and so the request) is only updated once typing settles.
  const [searchInput, setSearchInput] = useState<string>(
    () => searchParams.get("search") ?? "",
  );
  const debouncedSearchInput = useDebounce(searchInput, SEARCH_DEBOUNCE_MS);

  const channelOptions = CHANNEL_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.channels.${option.value}`),
  }));

  const moduleOptions = MODULE_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.modules.${option.value}`),
  }));

  const actionOptions = ACTION_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.actions.${option.value}`),
  }));

  const statusOptions = STATUS_OPTIONS.map((option) => ({
    value: String(option.value),
    label: t(
      `notificationTemplates.status.${option.value === true ? "active" : "inactive"}`,
    ),
  }));

  const filters = useMemo(() => {
    const statusParam = searchParams.get("is_active");

    return {
      page: Number(searchParams.get("page") || 1),

      limit: Number(searchParams.get("limit") || 10),

      search: searchParams.get("search") || undefined,

      channel: searchParams.get("channel") || undefined,

      module_type: searchParams.get("module_type") || undefined,

      action_type: searchParams.get("action_type") || undefined,
      is_active:
        statusParam === "true"
          ? true
          : statusParam === "false"
            ? false
            : undefined,
    };
  }, [searchParams]);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["notification-templates", filters],

    queryFn: () => notificationTemplateApi.list(filters),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      notificationTemplateApi.toggleStatus(id, is_active),

    onSuccess: () => {
      toast.success(t("notificationTemplates.statusUpdateSuccess"));
      queryClient.invalidateQueries({
        queryKey: ["notification-templates"],
      });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, t("notificationTemplates.statusUpdateFailed")),
      );
    },
  });

  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    id: string | null;
    name?: string;
  }>({
    isOpen: false,
    id: null,
    name: undefined,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notificationTemplateApi.delete(id),
    onSuccess: () => {
      toast.success(t("notificationTemplates.deleteSuccess"));
      queryClient.invalidateQueries({
        queryKey: ["notification-templates"],
      });
      setDeleteConfirm({ isOpen: false, id: null, name: undefined });
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(error, t("notificationTemplates.deleteFailed")),
      );
    },
  });

  const templates: NotificationTemplate[] | undefined = data?.data;

  const total: number = data?.total || 0;

  const updatePage = (page: number) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("page", String(page));
      return params;
    });
  };

  const updatePageSize = (limit: number) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("limit", String(limit));
      params.set("page", "1");
      return params;
    });
  };

  type SavedTemplateFilters = Omit<typeof filters, "page" | "limit">;

  // Saved views store the filters, not the page position.
  const savedFilters = useMemo(() => {
    return Object.fromEntries(
      Object.entries(filters).filter(
        ([key, v]) =>
          key !== "page" && key !== "limit" && v !== undefined && v !== "",
      ),
    ) as SavedTemplateFilters;
  }, [filters]);

  // Filters and page size go into ONE URL update: setSearchParams(prev => …)
  // reads the last rendered URL, so two calls in a row would drop the first.
  const applySavedView = ({
    filters: saved,
    pageSize: viewPageSize,
  }: {
    filters: SavedTemplateFilters | undefined;
    pageSize?: number;
  }) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams();
      Object.entries(saved ?? {}).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
          params.set(key, String(value));
        }
      });
      const limit = viewPageSize ? String(viewPageSize) : prev.get("limit");
      if (limit) params.set("limit", limit);
      params.set("page", "1");
      return params;
    });
  };

  const toggleStatus = toggleMutation.mutate;

  const columns = useMemo<DataTableColumn<NotificationTemplate>[]>(
    () => [
      {
        id: "name",
        header: t("notificationTemplates.table.name"),
        accessor: (item) => item.name,
        hideable: false,
        cell: (item) => <p className="font-medium">{item.name}</p>,
      },
      {
        id: "code",
        header: t("notificationTemplates.table.code"),
        accessor: (item) => item.code,
      },
      {
        id: "provider_template_id",
        header: t("notificationTemplates.form.providerTemplateId"),
        accessor: (item) => item.provider_template_id,
      },
      {
        id: "channel",
        header: t("notificationTemplates.table.channel"),
        accessor: (item) => item.channel,
        cell: (item) => t(`notificationTemplates.channels.${item.channel}`),
        exportValue: (item) =>
          t(`notificationTemplates.channels.${item.channel}`),
        className: "uppercase",
      },
      {
        id: "module_type",
        header: t("notificationTemplates.table.module"),
        accessor: (item) => item.module_type,
        cell: (item) => t(`notificationTemplates.modules.${item.module_type}`),
        exportValue: (item) =>
          t(`notificationTemplates.modules.${item.module_type}`),
        className: "capitalize",
      },
      {
        id: "action_type",
        header: t("notificationTemplates.table.action"),
        accessor: (item) => item.action_type,
        cell: (item) => t(`notificationTemplates.actions.${item.action_type}`),
        exportValue: (item) =>
          t(`notificationTemplates.actions.${item.action_type}`),
        className: "capitalize",
      },
      {
        id: "is_active",
        header: t("notificationTemplates.table.status"),
        accessor: (item) => item.is_active,
        exportValue: (item) =>
          t(
            `notificationTemplates.status.${item.is_active ? "active" : "inactive"}`,
          ),
        cell: (item) => (
          <button
            onClick={() =>
              toggleStatus({
                id: item.id,
                is_active: !item.is_active,
              })
            }
            className="flex items-center gap-2"
          >
            {item.is_active ? (
              <>
                <ToggleRight className="w-5 h-5 text-green-500" />
                <span className="text-green-600">
                  {t("notificationTemplates.status.active")}
                </span>
              </>
            ) : (
              <>
                <ToggleLeft className="w-5 h-5 text-gray-400" />
                <span className="text-gray-500">
                  {t("notificationTemplates.status.inactive")}
                </span>
              </>
            )}
          </button>
        ),
      },
      {
        id: "actions",
        header: t("notificationTemplates.table.actions"),
        hideable: false,
        exportable: false,
        align: "end",
        cell: (item) => (
          <div className="flex justify-end gap-2">
            <button
              onClick={() => navigate(`/admin/templates/${item.id}`)}
              className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.1)] rounded-lg transition-colors"
              title={t("notificationTemplates.editTemplate")}
              type="button"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                setDeleteConfirm({
                  isOpen: true,
                  id: item.id,
                  name: item.name,
                })
              }
              className="p-2 text-[hsl(var(--muted-foreground))] hover:text-red-500 hover:bg-red-100 rounded-lg transition-colors"
              title={t("notificationTemplates.deleteTemplate")}
              type="button"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ),
      },
    ],
    [t, navigate, toggleStatus, setDeleteConfirm],
  );

  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);

    if (!value || value === "all") {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    params.set("page", "1");

    setSearchParams(params);
  };

  // Push the settled search term into the URL. `replace` keeps a typed word
  // from filling the history stack with one entry per key press.
  useEffect(() => {
    const term = searchTermFor(debouncedSearchInput);
    const current = searchParams.get("search") ?? "";
    if (term === current) return;

    const params = new URLSearchParams(searchParams);
    if (term) {
      params.set("search", term);
    } else {
      params.delete("search");
    }
    params.set("page", "1");
    setSearchParams(params, { replace: true });
  }, [debouncedSearchInput, searchParams, setSearchParams]);

  const hasActiveFilters = useMemo(() => {
    return (
      !!filters.search ||
      !!filters.channel ||
      !!filters.module_type ||
      !!filters.action_type ||
      filters.is_active !== undefined
    );
  }, [filters]);

  const clearFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            {t("notificationTemplates.title")}
          </h1>

          <p className="text-sm text-muted-foreground">
            {t("notificationTemplates.subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => refetch()}
            isLoading={isFetching}
            leftIcon={
              !isFetching ? <RefreshCw className="w-4 h-4" /> : undefined
            }
          >
            {t("notificationTemplates.refresh")}
          </Button>

          <Button
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate("/admin/templates/new")}
          >
            {t("notificationTemplates.createButton")}
          </Button>
        </div>
      </div>

      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-[hsl(var(--muted-foreground))] w-4 h-4" />
            <Input
              placeholder={t("notificationTemplates.searchPlaceholder")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "secondary" : "outline"}
              size="sm"
              leftIcon={<Filter className="w-4 h-4" />}
              onClick={() => setShowFilters(!showFilters)}
            >
              {t("notificationTemplates.filters")}
              {hasActiveFilters && (
                <span className="ml-1 w-2 h-2 rounded-full bg-[hsl(var(--primary))]" />
              )}
            </Button>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t("notificationTemplates.clearFilters")}
              </Button>
            )}
          </div>
        </div>
      </div>

      {showFilters && (
        <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm overflow-hidden mt-4">
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {/* Channel */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("notificationTemplates.form.channel")}
                </label>

                <select
                  value={filters.channel || ""}
                  onChange={(e) =>
                    handleFilterChange("channel", e.target.value || "")
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                >
                  <option value="">
                    {t("notificationTemplates.allChannels")}
                  </option>

                  {channelOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Module */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("notificationTemplates.form.module")}
                </label>

                <select
                  value={filters.module_type || ""}
                  onChange={(e) =>
                    handleFilterChange("module_type", e.target.value || "")
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                >
                  <option value="">
                    {t("notificationTemplates.allModules")}
                  </option>

                  {moduleOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Action */}
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("notificationTemplates.form.action")}
                </label>

                <select
                  value={filters.action_type || ""}
                  onChange={(e) =>
                    handleFilterChange("action_type", e.target.value || "")
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                >
                  <option value="">
                    {t("notificationTemplates.allActions")}
                  </option>

                  {actionOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] mb-1.5">
                  {t("notificationTemplates.form.status")}
                </label>
                <select
                  value={
                    filters.is_active === undefined
                      ? ""
                      : String(filters.is_active)
                  }
                  onChange={(e) =>
                    handleFilterChange("is_active", e.target.value || "")
                  }
                  className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                >
                  <option value="">
                    {t("notificationTemplates.allStatuses")}
                  </option>
                  {statusOptions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      <DataTable<NotificationTemplate, SavedTemplateFilters>
        data={templates}
        columns={columns}
        isLoading={isLoading}
        isFetching={isFetching}
        caption={t("notificationTemplates.title")}
        pagination={{
          page: filters.page || 1,
          pageSize: filters.limit || 10,
          totalItems: total,
          onPageChange: updatePage,
          onPageSizeChange: updatePageSize,
          pageSizeOptions: [10, 20, 50, 100],
        }}
        savedViews={{
          storageKey: "notificationTemplates.savedViews",
          filters: savedFilters,
          onApplyView: applySavedView,
        }}
        emptyState={{
          title: t("notificationTemplates.emptyState"),
        }}
      />

      <ConfirmationModal
        isOpen={deleteConfirm.isOpen}
        onClose={() =>
          setDeleteConfirm({ isOpen: false, id: null, name: undefined })
        }
        onConfirm={() => {
          if (deleteConfirm.id) {
            deleteMutation.mutate(deleteConfirm.id);
          }
        }}
        title={t("notificationTemplates.deleteTitle")}
        message={t("notificationTemplates.deleteMessage", {
          name: deleteConfirm.name || t("notificationTemplates.deleteFallback"),
        })}
        confirmText={t("notificationTemplates.deleteConfirm")}
        cancelText={t("notificationTemplates.cancel")}
        variant="destructive"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
