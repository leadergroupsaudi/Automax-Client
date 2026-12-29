import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  Copy,
  Star,
  Download,
  FileText,
  AlertCircle,
  X,
  Calendar,
  Filter,
} from "lucide-react";
import {
  listTemplates,
  deleteTemplate,
  duplicateTemplate,
  setDefaultTemplate,
  downloadReport,
} from "../../services/reportTemplateApi";
import type {
  VisualReportTemplate as ReportTemplate,
  GenerateReportRequest,
} from "../../types/reportTemplate";
import { Button } from "@/ui/button";
import { BrandingImageUpload } from "@/components/settings/BrandingImageUpload";
import { settingsApi } from "@/api/settings";
import { resolveLogoUrl } from "@/utils/publicUrl";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_DEBOUNCE_MS, searchTermFor } from "@/constants/search";
import { Select } from "@/components/form";
import { CalendarDateInput } from "@/components/ui/CalendarDateInput";
import { useCalendarDate } from "@/hooks/useCalendarDate";

interface ExportFilters {
  date_from?: string;
  date_to?: string;
  status?: string;
  format: "pdf" | "xlsx";
}

const ReportTemplatesListPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Export modal state
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] =
    useState<ReportTemplate | null>(null);
  const [exportFilters, setExportFilters] = useState<ExportFilters>({
    format: "pdf",
  });
  const [exporting, setExporting] = useState(false);

  const limit = 20;

  const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS);
  const searchFilter = searchTermFor(debouncedSearch);

  const { data, isLoading } = useQuery({
    queryKey: ["report-templates", page, searchFilter],
    queryFn: () => listTemplates({ search: searchFilter, page, limit }),
  });

  const leftLogo = useQuery({
    queryKey: ["report-logo", "inc_logo_left"],
    queryFn: () => settingsApi.getReportLogo("inc_logo_left"),
  });
  const rightLogo = useQuery({
    queryKey: ["report-logo", "inc_logo_right"],
    queryFn: () => settingsApi.getReportLogo("inc_logo_right"),
  });
  const reportLogos = [
    {
      field: "inc_logo_left" as const,
      label: t("reports.reportLogoLeft", "Left logo"),
      query: leftLogo,
    },
    {
      field: "inc_logo_right" as const,
      label: t("reports.reportLogoRight", "Right logo"),
      query: rightLogo,
    },
  ];

  const templates = data?.data || [];
  const total = data?.total || 0;

  const deleteMutation = useMutation({
    mutationFn: deleteTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      setSuccessMessage(t("reportTemplates.templateDeletedSuccessfully"));
      setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: () => {
      setError(t("reportTemplates.failedToDeleteTemplate"));
      setTimeout(() => setError(null), 3000);
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      setSuccessMessage(t("reportTemplates.templateDuplicatedSuccessfully"));
      setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: () => {
      setError(t("reportTemplates.failedToDuplicateTemplate"));
      setTimeout(() => setError(null), 3000);
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: setDefaultTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      setSuccessMessage(t("reportTemplates.defaultTemplateUpdated"));
      setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: () => {
      setError(t("reportTemplates.failedToSetDefaultTemplate"));
      setTimeout(() => setError(null), 3000);
    },
  });

  const handleDelete = async (id: string) => {
    if (!(await confirm(t("reportTemplates.deleteTemplateConfirm")))) return;
    deleteMutation.mutate(id);
    setOpenMenuId(null);
  };

  const handleDuplicate = async (id: string) => {
    duplicateMutation.mutate(id);
    setOpenMenuId(null);
  };

  const handleSetDefault = async (id: string) => {
    setDefaultMutation.mutate(id);
    setOpenMenuId(null);
  };

  const openExportModal = (template: ReportTemplate) => {
    setSelectedTemplate(template);
    setExportFilters({ format: "pdf" });
    setShowExportModal(true);
    setOpenMenuId(null);
  };

  const handleExportWithFilters = async () => {
    if (!selectedTemplate) return;

    setExporting(true);
    try {
      const tableElement = selectedTemplate.template.elements.find(
        (e) => e.type === "table",
      );
      const dataSource = tableElement
        ? (tableElement.content as { data_source: string }).data_source
        : "incidents";

      // Build filters array
      const filters: Array<{
        field: string;
        operator: string;
        value: unknown;
      }> = [];

      if (exportFilters.date_from) {
        filters.push({
          field: "created_at",
          operator: ">=",
          value: exportFilters.date_from,
        });
      }
      if (exportFilters.date_to) {
        filters.push({
          field: "created_at",
          operator: "<=",
          value: exportFilters.date_to,
        });
      }
      if (exportFilters.status) {
        filters.push({
          field: "status",
          operator: "=",
          value: exportFilters.status,
        });
      }

      const request: GenerateReportRequest = {
        template_id: selectedTemplate.id,
        data_source: dataSource,
        format: exportFilters.format,
        file_name: selectedTemplate.name,
        filters: filters.length > 0 ? filters : undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };

      await downloadReport(request);
      setSuccessMessage(t("reportTemplates.reportDownloadedSuccessfully"));
      setTimeout(() => setSuccessMessage(null), 3000);
      setShowExportModal(false);
      setSelectedTemplate(null);
    } catch {
      setError(t("reportTemplates.failedToExportReport"));
      setTimeout(() => setError(null), 3000);
    } finally {
      setExporting(false);
    }
  };

  const handleQuickExport = async (template: ReportTemplate) => {
    try {
      const tableElement = template.template.elements.find(
        (e) => e.type === "table",
      );
      const dataSource = tableElement
        ? (tableElement.content as { data_source: string }).data_source
        : "incidents";

      await downloadReport({
        template_id: template.id,
        data_source: dataSource,
        format: "pdf",
        file_name: template.name,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setSuccessMessage(t("reportTemplates.reportDownloaded"));
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch {
      setError(t("reportTemplates.failedToExportReport"));
      setTimeout(() => setError(null), 3000);
    }
    setOpenMenuId(null);
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="p-6">
      {/* Notifications */}
      {error && (
        <div className="fixed top-4 right-4 z-50 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          {error}
        </div>
      )}
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
          {successMessage}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{t("reports.templates")}</h1>
          <p className="text-gray-500 mt-1">
            {t("reports.createAndManageCustomizableReportTemplates")}
          </p>
        </div>
        <Button
          size="xl"
          onClick={() => navigate("/reports/templates/new/edit")}
          className="flex items-center gap-2 px-4 py-2"
        >
          <Plus className="h-5 w-5" />
          {t("goals.templates.newTemplate")}
        </Button>
      </div>

      {/* Report Logos */}
      <div className="bg-card rounded-lg shadow mb-6 p-4">
        <h2 className="text-lg font-semibold mb-4">
          {t("reports.reportLogos", "Report Logos")}
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {reportLogos.map(({ field, label, query }) => (
            <BrandingImageUpload
              key={field}
              field={field}
              config="report"
              label={label}
              value=""
              attachment={resolveLogoUrl(query.data)}
              onUploaded={query.refetch}
              onRemove={() => {}}
            />
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="bg-card rounded-lg shadow mb-6">
        <div className="p-4 border-b">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("goals.templates.searchPlaceholder")}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {/* Template List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-gray-500">
            <FileText className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">
              {t("reports.noTemplatesFound")}
            </p>
            <p className="text-sm mt-1">{t("reports.createFirstTemplate")}</p>
            <Button
              size="xl"
              className="mt-4"
              onClick={() => navigate("/reports/templates/new/edit")}
            >
              <Plus className="h-5 w-5" />
              {t("reports.createTemplate")}
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {templates.map((template) => (
              <div
                key={template.id}
                className="p-4 hover:bg-gray-50 dark:hover:bg-white/5 flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">
                        {i18n.language === "ar" && template.name_ar
                          ? template.name_ar
                          : template.name}
                      </h3>
                      {template.is_default && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full flex items-center gap-1">
                          <Star className="h-3 w-3" />
                          {t("common.default")}
                        </span>
                      )}
                      {template.is_public && (
                        <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                          {t("reports.public")}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {template.description || "No description"}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {t("reports.createdBy")}
                      {template.created_by?.username || "Unknown"}
                      {t("reports.on")}{" "}
                      {showDate(
                        new Date(template.created_at).toLocaleDateString(
                          undefined,
                          { calendar: "gregory" },
                        ),
                        template.created_at,
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      navigate(`/reports/templates/${template.id}/edit`)
                    }
                    className="p-2 hover:bg-gray-200 rounded-lg"
                    title={t("reports.edit")}
                  >
                    <Edit className="h-5 w-5 text-gray-600" />
                  </button>
                  <button
                    onClick={() => openExportModal(template)}
                    className="p-2 hover:bg-gray-200 rounded-lg"
                    title={t("reports.exportWithFilters")}
                  >
                    <Download className="h-5 w-5 text-gray-600" />
                  </button>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setOpenMenuId(
                          openMenuId === template.id ? null : template.id,
                        )
                      }
                      className="p-2 hover:bg-gray-200 rounded-lg"
                    >
                      <MoreVertical className="h-5 w-5 text-gray-600" />
                    </button>
                    {openMenuId === template.id && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setOpenMenuId(null)}
                        />
                        <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border z-20">
                          <button
                            onClick={() =>
                              navigate(`/reports/templates/${template.id}/edit`)
                            }
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            <Edit className="h-4 w-4" />
                            {t("common.edit")}
                          </button>
                          <button
                            onClick={() => handleDuplicate(template.id)}
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            <Copy className="h-4 w-4" />
                            {t("reports.duplicate")}
                          </button>
                          {!template.is_default && (
                            <button
                              onClick={() => handleSetDefault(template.id)}
                              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <Star className="h-4 w-4" />
                              {t("reports.setAsDefault")}
                            </button>
                          )}
                          <button
                            onClick={() => openExportModal(template)}
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            <Filter className="h-4 w-4" />
                            {t("reports.exportWithFilters")}
                          </button>
                          <button
                            onClick={() => handleQuickExport(template)}
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            <Download className="h-4 w-4" />
                            {t("reports.quickExportPdf")}
                          </button>
                          <hr className="my-1" />
                          <button
                            onClick={() => handleDelete(template.id)}
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            {t("reports.delete")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t flex items-center justify-between">
            <p className="text-sm text-gray-500">
              {t("reports.reportPreview.showing")}
              {(page - 1) * limit + 1}
              {t("reports.filterBuilder.to")} {Math.min(page * limit, total)}
              {t("reports.of")}
              {total}
              {t("reports.templatesCount")}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t("common.previous")}
              </button>
              <span className="px-3 py-1">
                {t("reports.reportPreview.page")}
                {page}
                {t("common.of")}
                {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t("common.next")}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Export Modal */}
      {showExportModal && selectedTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black bg-opacity-50"
            onClick={() => setShowExportModal(false)}
          />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">
                {t("reports.exportReport")}
              </h3>
              <button
                onClick={() => setShowExportModal(false)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Template Info */}
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-500">{t("common.template")}</p>
                <p className="font-medium">
                  {i18n.language === "ar" && selectedTemplate.name_ar
                    ? selectedTemplate.name_ar
                    : selectedTemplate.name}
                </p>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Calendar className="h-4 w-4 inline mr-1" />
                    {t("reports.fromDate")}
                  </label>
                  <CalendarDateInput
                    type="date"
                    value={exportFilters.date_from || ""}
                    onChange={(e) =>
                      setExportFilters((prev) => ({
                        ...prev,
                        date_from: e.target.value,
                      }))
                    }
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Calendar className="h-4 w-4 inline mr-1" />
                    {t("reports.filterBuilder.toDate")}
                  </label>
                  <CalendarDateInput
                    type="date"
                    value={exportFilters.date_to || ""}
                    onChange={(e) =>
                      setExportFilters((prev) => ({
                        ...prev,
                        date_to: e.target.value,
                      }))
                    }
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Status Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t("reports.statusOptional")}
                </label>
                <Select
                  value={exportFilters.status || ""}
                  onChange={(v) =>
                    setExportFilters((prev) => ({
                      ...prev,
                      status: v || undefined,
                    }))
                  }
                  options={[
                    {
                      value: "",
                      label: t("goals.detail.evidence.allStatuses"),
                    },
                    { value: "open", label: t("incidents.open") },
                    { value: "in_progress", label: t("incidents.inProgress") },
                    {
                      value: "pending",
                      label: t("goals.approvals.tabPending"),
                    },
                    { value: "resolved", label: t("incidents.resolved") },
                    { value: "closed", label: t("common.closed") },
                  ]}
                />
              </div>

              {/* Export Format */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t("reports.exportDialog.exportFormat")}
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="format"
                      value="pdf"
                      checked={exportFilters.format === "pdf"}
                      onChange={() =>
                        setExportFilters((prev) => ({ ...prev, format: "pdf" }))
                      }
                      className="text-primary"
                    />
                    <span className="text-sm">
                      {t("reports.exportDialog.pdf")}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="format"
                      value="xlsx"
                      checked={exportFilters.format === "xlsx"}
                      onChange={() =>
                        setExportFilters((prev) => ({
                          ...prev,
                          format: "xlsx",
                        }))
                      }
                      className="text-primary"
                    />
                    <span className="text-sm">Excel</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 p-4 border-t bg-gray-50">
              <button
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                {t("reports.exportDialog.cancel")}
              </button>
              <button
                onClick={handleExportWithFilters}
                disabled={exporting}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {exporting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    {t("reports.exportDialog.exporting")}
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    {t("reports.export")}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportTemplatesListPage;
