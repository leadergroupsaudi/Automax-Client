import React, { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Save, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import {
  useCreateStrategicKPI,
  useUpdateStrategicKPI,
  useStrategicKPIDetail,
  useDataSources,
  useOrganizations,
  useKpiDocumentaFolderInfo,
  useKpiAccess,
} from "../../../hooks/useKpi";
import { departmentApi } from "../../../api/admin";
import { Button } from "@/ui/button";
import { MultiSelect } from "../../../components/ui/MultiSelect";
import { DocumentaFolderPicker } from "../../../components/kpi/DocumentaFolderPicker";
import { KpiTaxonomyFields } from "../../../components/kpi/KpiTaxonomyFields";
import type { StrategicKPIRequest, KPIOwnerType } from "../../../types/kpi";
import { isKpiFrequencyLocked } from "../../../types/kpi";
import { KpiNoAccess } from "../../../components/kpi/KpiNoAccess";
import { isKpiAccessDenied } from "../../../utils/kpiAccess";
import { Input, Textarea, Select } from "@/components/form";

export const KpiDictionaryFormPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const createKpi = useCreateStrategicKPI();
  const updateKpi = useUpdateStrategicKPI();
  const { data: existingData, error: existingError } = useStrategicKPIDetail(
    id ?? "",
  );
  const kpiAccess = useKpiAccess();

  const { data: dataSourcesData } = useDataSources();
  const { data: organizationsData } = useOrganizations();
  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "all"],
    queryFn: () => departmentApi.list(),
  });

  const dataSources = dataSourcesData ?? [];
  const organizations = organizationsData ?? [];
  const departments = departmentsData?.data ?? [];

  const [form, setForm] = useState({
    code: "",
    name_en: "",
    name_ar: "",
    operational_objective_id: "",
    process_id: "",
    award_sub_criterion_id: "",
    award_kpi_measure_id: "",
    domain_id: "",
    classification: "",
    pillar_id: "",
    owner_type: "internal" as KPIOwnerType,
    owner_dept_id: "",
    owner_org_id: "",
    owning_agency_id: "",
    related_department_ids: [] as string[],
    documenta_folder_id: "",
    polarity: "ascending",
    target_requirement: "mandatory",
    reporting_frequency: "quarterly",
    baseline: 0,
    unit_of_measure: "",
    description_en: "",
    description_ar: "",
    formula: "",
    data_source: "",
  });
  const [documentaFolderPath, setDocumentaFolderPath] = useState<string[]>([]);
  const [showFolderPicker, setShowFolderPicker] = useState(false);

  // Resolve the human-readable path for an already-configured Evidence
  // Folder (e.g. hydrated from an existing KPI on edit) so the page shows
  // the real path instead of a generic "Configured" placeholder.
  const { data: configuredFolderInfo } = useKpiDocumentaFolderInfo(
    form.documenta_folder_id || undefined,
  );
  useEffect(() => {
    if (configuredFolderInfo?.path) {
      setDocumentaFolderPath(
        configuredFolderInfo.path.split("/").filter(Boolean),
      );
    }
  }, [configuredFolderInfo]);

  useEffect(() => {
    const kpi = existingData?.data;
    if (!kpi) return;
    setForm({
      code: kpi.code,
      name_en: kpi.name_en,
      name_ar: kpi.name_ar ?? "",
      operational_objective_id: kpi.operational_objective_id ?? "",
      process_id: kpi.process_id ?? "",
      award_sub_criterion_id: kpi.award_sub_criterion_id ?? "",
      award_kpi_measure_id: kpi.award_kpi_measure_id ?? "",
      domain_id: kpi.domain_id ?? "",
      classification: kpi.classification || "",
      pillar_id: kpi.pillar_id ?? "",
      owner_type: kpi.owner_type ?? "internal",
      owner_dept_id: kpi.owner_dept_id ?? "",
      owner_org_id: kpi.owner_org_id ?? "",
      owning_agency_id: kpi.owning_agency_id ?? "",
      related_department_ids:
        kpi.related_departments?.map((d: any) => d.id) ?? [],
      documenta_folder_id: kpi.documenta_folder_id ?? "",
      polarity: kpi.polarity,
      target_requirement: kpi.target_requirement || "mandatory",
      reporting_frequency: kpi.reporting_frequency ?? "quarterly",
      baseline: kpi.baseline,
      unit_of_measure: kpi.unit_of_measure ?? "",
      description_en: kpi.description_en ?? "",
      description_ar: kpi.description_ar ?? "",
      formula: kpi.formula ?? "",
      data_source: kpi.data_source ?? "",
    });
  }, [existingData]);

  // Approved (or later) KPIs keep their frequency; the backend refuses a change.
  const frequencyLocked =
    isEdit && isKpiFrequencyLocked(existingData?.data?.activation_status);

  const handleChange =
    (field: string) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !form.code ||
      !form.name_en ||
      !form.operational_objective_id ||
      !form.process_id
    ) {
      toast.error(t("kpi.targets.formValidation"));
      return;
    }
    if (!form.owner_dept_id) {
      toast.error(t("kpi.dictionary.ownerDeptRequired"));
      return;
    }
    if (form.owner_type === "external" && !form.owner_org_id) {
      toast.error(t("kpi.dictionary.ownerOrgRequired"));
      return;
    }

    const data: StrategicKPIRequest = {
      ...form,
      baseline: Number(form.baseline),
      pillar_id: form.pillar_id || undefined,
      award_sub_criterion_id: form.award_sub_criterion_id || undefined,
      award_kpi_measure_id: form.award_kpi_measure_id || undefined,
      domain_id: form.domain_id || undefined,
      classification: form.classification || undefined,
      owner_dept_id: form.owner_dept_id || undefined,
      owning_agency_id: form.owning_agency_id || undefined,
      owner_org_id:
        form.owner_type === "external"
          ? form.owner_org_id || undefined
          : undefined,
      documenta_folder_id: form.documenta_folder_id || undefined,
    };

    if (isEdit) {
      await updateKpi.mutateAsync({ id: id!, data });
      navigate(`/goals/kpi/dictionary/strategic/${id}`);
    } else {
      await createKpi.mutateAsync(data);
      navigate("/goals/kpi/dictionary");
    }
  };

  // Editing needs a collaborator role on this KPI that allows it (KPI
  // Owner) or the Super Admin; the backend enforces the same.
  if (
    isEdit &&
    (isKpiAccessDenied(existingError) ||
      (!kpiAccess.isLoading && !kpiAccess.can("strategic", id, "edit_kpi")))
  ) {
    return (
      <KpiNoAccess message="Only the KPI Owner or an administrator can edit this KPI." />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
      <Link
        to="/goals/kpi/dictionary"
        className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("kpi.dictionary.backToDictionary")}
      </Link>

      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-blue-500/10">
          <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isEdit ? "Edit KPI" : t("kpi.dictionary.newKpi")}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t("kpi.dictionary.subtitle")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden p-6 space-y-4">
          <Input
            label={`${t("kpi.dictionary.fieldCode")} *`}
            value={form.code}
            onChange={handleChange("code")}
            placeholder="KPI-P1-01-01"
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label={`${t("kpi.dictionary.fieldNameEn")} *`}
              value={form.name_en}
              onChange={handleChange("name_en")}
              required
            />
            <Input
              label={t("kpi.dictionary.fieldNameAr")}
              value={form.name_ar}
              onChange={handleChange("name_ar")}
            />
          </div>

          <KpiTaxonomyFields
            operationalObjectiveId={form.operational_objective_id}
            processId={form.process_id}
            awardSubCriterionId={form.award_sub_criterion_id}
            awardKpiMeasureId={form.award_kpi_measure_id}
            domainId={form.domain_id}
            pillarId={form.pillar_id}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label={t("kpi.dictionary.fieldOwnerType")}
              value={form.owner_type}
              onChange={(v) =>
                setForm((prev) => ({
                  ...prev,
                  owner_type: v as KPIOwnerType,
                  owner_org_id: v === "internal" ? "" : prev.owner_org_id,
                }))
              }
              options={[
                {
                  value: "internal",
                  label: t("kpi.dictionary.ownerTypeInternal"),
                },
                {
                  value: "external",
                  label: t("kpi.dictionary.ownerTypeExternal"),
                },
              ]}
            />
            <Select
              label={`${t("kpi.dictionary.fieldOwnerDept")} *`}
              value={form.owner_dept_id}
              onChange={(v) =>
                setForm((prev) => ({ ...prev, owner_dept_id: v }))
              }
              options={departments.map((d: any) => ({
                value: d.id,
                label: d.name,
              }))}
              placeholder={t("common.selectAnOption")}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label={t("kpi.dictionary.fieldOwningAgency")}
              value={form.owning_agency_id}
              onChange={(v) =>
                setForm((prev) => ({
                  ...prev,
                  owning_agency_id: v,
                }))
              }
              options={departments.map((d: any) => ({
                value: d.id,
                label: d.name,
              }))}
              placeholder={t("common.selectAnOption")}
            />
            {form.owner_type === "external" && (
              <Select
                label={`${t("kpi.dictionary.fieldOwnerOrg")} *`}
                value={form.owner_org_id}
                onChange={(v) =>
                  setForm((prev) => ({
                    ...prev,
                    owner_org_id: v,
                  }))
                }
                options={organizations.map((o: any) => ({
                  value: o.id,
                  label: o.name_en,
                }))}
                placeholder={t("common.selectAnOption")}
              />
            )}
          </div>

          <MultiSelect
            label={t("kpi.dictionary.fieldRelatedDepartments")}
            value={form.related_department_ids}
            onChange={(v) =>
              setForm((prev) => ({ ...prev, related_department_ids: v }))
            }
            options={departments.map((d: any) => ({
              value: d.id,
              label: d.name,
            }))}
            searchable
            placeholder={t("common.selectAnOption")}
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {t("kpi.dictionary.fieldEvidenceFolder")}
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 px-3 py-2 text-sm text-slate-600 dark:text-slate-300">
                <FolderOpen size={16} className="text-amber-500 shrink-0" />
                {form.documenta_folder_id
                  ? documentaFolderPath.join(" / ") ||
                    t("kpi.dictionary.evidenceConfigured")
                  : t("kpi.dictionary.evidenceNotConfigured")}
              </div>
              <Button
                size="xl"
                type="button"
                variant="secondary"
                onClick={() => setShowFolderPicker(true)}
              >
                {t("kpi.dictionary.chooseFolder")}
              </Button>
            </div>
          </div>

          <Select
            label={t("kpi.dictionary.fieldClassification")}
            value={form.classification}
            onChange={(v) =>
              setForm((prev) => ({ ...prev, classification: v }))
            }
            options={[
              { value: "kpi", label: i18n.language === "ar" ? "مؤشر" : "KPI" },
              {
                value: "measurement",
                label: i18n.language === "ar" ? "مقياس" : "Measurement",
              },
              {
                value: "output",
                label: i18n.language === "ar" ? "مخرج" : "Output",
              },
            ]}
            placeholder={t("kpi.dictionary.selectClassification")}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select
              label={`${t("kpi.dictionary.fieldPolarity")} *`}
              value={form.polarity}
              onChange={(v) => setForm((prev) => ({ ...prev, polarity: v }))}
              options={[
                {
                  value: "ascending",
                  label: t("kpi.dictionary.polarityAscending"),
                },
                {
                  value: "descending",
                  label: t("kpi.dictionary.polarityDescending"),
                },
              ]}
            />
            <Select
              label={t("kpi.dictionary.fieldTargetRequirement")}
              value={form.target_requirement}
              onChange={(v) =>
                setForm((prev) => ({
                  ...prev,
                  target_requirement: v,
                }))
              }
              options={[
                {
                  value: "mandatory",
                  label: t("kpi.dictionary.targetMandatory"),
                },
                {
                  value: "optional",
                  label: t("kpi.dictionary.targetOptional"),
                },
              ]}
            />
            <Select
              label={`${t("kpi.dictionary.fieldFrequency")} *`}
              value={form.reporting_frequency}
              disabled={frequencyLocked}
              hint={
                frequencyLocked
                  ? t("kpi.dictionary.frequencyLockedHint")
                  : undefined
              }
              onChange={(v) =>
                setForm((prev) => ({
                  ...prev,
                  reporting_frequency: v,
                }))
              }
              options={[
                {
                  value: "monthly",
                  label: t("kpi.dictionary.fieldFrequencyMonthly"),
                },
                {
                  value: "quarterly",
                  label: t("kpi.dictionary.fieldFrequencyQuarterly"),
                },
                {
                  value: "semi_annual",
                  label: t("kpi.dictionary.fieldFrequencySemiAnnual"),
                },
                {
                  value: "annually",
                  label: t("kpi.dictionary.fieldFrequencyAnnual"),
                },
                {
                  value: "custom",
                  label: t("kpi.dictionary.fieldFrequencyCustom"),
                },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label={t("kpi.dictionary.fieldBaseline")}
              type="number"
              value={form.baseline}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  baseline: Number(e.target.value),
                }))
              }
            />
            <Input
              label={t("kpi.dictionary.fieldUnitOfMeasure")}
              value={form.unit_of_measure}
              onChange={handleChange("unit_of_measure")}
              placeholder="%, days, SAR, count..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label={t("kpi.dictionary.fieldDescriptionEn")}
              value={form.description_en}
              onChange={handleChange("description_en")}
              rows={3}
            />
            <Textarea
              label={t("kpi.dictionary.fieldDescriptionAr")}
              value={form.description_ar}
              onChange={handleChange("description_ar")}
              rows={3}
            />
          </div>

          <Textarea
            label={t("kpi.dictionary.fieldFormula")}
            value={form.formula}
            onChange={handleChange("formula")}
            rows={2}
          />

          <Select
            label={t("kpi.dictionary.fieldDataSource")}
            value={form.data_source}
            onChange={(v) => setForm((prev) => ({ ...prev, data_source: v }))}
            options={dataSources.map((d: any) => ({
              value: d.name_en,
              label: d.name_en,
            }))}
            placeholder={t("common.selectAnOption")}
          />
        </div>

        <div className="flex justify-end gap-3">
          <Button
            size="xl"
            variant="outline"
            onClick={() => navigate("/goals/kpi/dictionary")}
          >
            {t("common.cancel")}
          </Button>
          <Button
            size="xl"
            type="submit"
            icon={<Save className="w-4 h-4" />}
            loading={isEdit ? updateKpi.isPending : createKpi.isPending}
          >
            {t("common.save")}
          </Button>
        </div>
      </form>

      <DocumentaFolderPicker
        isOpen={showFolderPicker}
        onClose={() => setShowFolderPicker(false)}
        currentFolderId={form.documenta_folder_id || undefined}
        currentFolderPath={documentaFolderPath}
        onSelect={(folderId, folderPath) => {
          setForm((prev) => ({ ...prev, documenta_folder_id: folderId }));
          setDocumentaFolderPath(folderPath);
          setShowFolderPicker(false);
        }}
      />
    </div>
  );
};
