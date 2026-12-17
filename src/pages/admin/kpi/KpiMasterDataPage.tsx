import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Database,
  Plus,
  Pencil,
  Trash2,
  Eye,
  AlertCircle,
  Download,
  Upload,
} from "lucide-react";

import { toast } from "sonner";
import { KpiObjectivesTree } from "../../../components/kpi/KpiObjectivesTree";
import {
  usePillars,
  useCreatePillar,
  useUpdatePillar,
  useDeletePillar,
  useEnablers,
  useCreateEnabler,
  useUpdateEnabler,
  useDeleteEnabler,
  useOperationalObjectives,
  useCreateOperationalObjective,
  useUpdateOperationalObjective,
  useDeleteOperationalObjective,
  useProcesses,
  useCreateProcess,
  useUpdateProcess,
  useDeleteProcess,
  useInitiatives,
  useCreateInitiative,
  useUpdateInitiative,
  useDeleteInitiative,
  useDomains,
  useCreateDomain,
  useUpdateDomain,
  useDeleteDomain,
  useAwardCriteria,
  useAwardKpiMeasures,
  useCreateAwardKpiMeasure,
  useUpdateAwardKpiMeasure,
  useDeleteAwardKpiMeasure,
  useCreateAwardCriterion,
  useUpdateAwardCriterion,
  useDeleteAwardCriterion,
  useAwardSubCriteria,
  useCreateAwardSubCriterion,
  useUpdateAwardSubCriterion,
  useDeleteAwardSubCriterion,
  useDataSources,
  useCreateDataSource,
  useUpdateDataSource,
  useDeleteDataSource,
  useSegmentationDimensions,
  useCreateSegmentationDimension,
  useUpdateSegmentationDimension,
  useDeleteSegmentationDimension,
  useOrganizations,
  useCreateOrganization,
  useUpdateOrganization,
  useDeleteOrganization,
} from "../../../hooks/useKpi";
import { useGoals } from "../../../hooks/useGoals";
import { usePermissions } from "../../../hooks/usePermissions";
import { PERMISSIONS } from "../../../constants/permissions";
import { Modal } from "../../../components/ui/Modal";
import { Input } from "../../../components/ui/Input";
import { Button } from "../../../components/ui/Button";
import { Select } from "../../../components/ui/SelectInput";
import { departmentApi } from "../../../api/admin";
import { exportToExcel as exportToExcelUtil } from "../../../utils/exportExcel";
import type {
  Pillar,
  Enabler,
  OperationalObjective,
  Initiative,
  Domain,
  AwardCriterion,
  AwardKpiMeasure,
  AwardSubCriterion,
  KpiDataSource,
  KpiSegmentationDimension,
  KpiOrganization,
  PillarRequest,
  EnablerRequest,
  OperationalObjectiveRequest,
  ProcessRequest,
  InitiativeRequest,
  DomainRequest,
  AwardCriterionRequest,
  AwardKpiMeasureRequest,
  AwardSubCriterionRequest,
  KpiDataSourceRequest,
  KpiSegmentationDimensionRequest,
  KpiOrganizationRequest,
} from "../../../types/kpi";
import { useConfirm } from "@/components/common/ConfirmProvider";

type EntityType =
  | "pillar"
  | "enabler"
  | "operational-objective"
  | "process"
  | "objectives-tree"
  | "initiative"
  | "domain"
  | "award-criterion"
  | "award-kpi-measure"
  | "award-sub-criterion"
  | "data-source"
  | "segmentation-dimension"
  | "organization";

interface FormState {
  name_en: string;
  name_ar: string;
  owner_id: string;
  pillar_id: string;
  enabler_id: string;
  goal_id: string;
  objective_id: string;
  operational_objective_id: string;
  department_id: string;
  unit: string;
  status: string;
  type: string;
  criterion_no: string;
  award_criterion_id: string;
  sub_no: string;
  contact_info: string;
}

const initialForm: FormState = {
  name_en: "",
  name_ar: "",
  owner_id: "",
  pillar_id: "",
  enabler_id: "",
  goal_id: "",
  objective_id: "",
  operational_objective_id: "",
  department_id: "",
  unit: "",
  status: "",
  type: "",
  criterion_no: "",
  award_criterion_id: "",
  sub_no: "",
  contact_info: "",
};

export const KpiMasterDataPage: React.FC = () => {
  const { t } = useTranslation();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get("tab") as EntityType | null;
  const tabs: { key: EntityType; label: string }[] = [
    { key: "pillar", label: t("kpi.masterData.pillars") },
    { key: "enabler", label: t("kpi.masterData.enablers") },
    { key: "objectives-tree", label: "Objectives Hierarchy" },
    { key: "initiative", label: t("kpi.masterData.initiatives") },
    { key: "domain", label: t("kpi.masterData.domains") },
    { key: "award-criterion", label: t("kpi.masterData.awardCriteria") },
    {
      key: "award-kpi-measure",
      label: t("kpi.masterData.awardKpiMeasures"),
    },
    {
      key: "award-sub-criterion",
      label: t("kpi.masterData.awardSubCriteria"),
    },
    { key: "data-source", label: t("kpi.masterData.dataSources") },
    {
      key: "segmentation-dimension",
      label: t("kpi.masterData.segmentationDimensions"),
    },
    { key: "organization", label: t("kpi.masterData.organizations") },
  ];
  const validKeys = tabs.map((t) => t.key);
  const activeTab: EntityType =
    tabParam && validKeys.includes(tabParam) ? tabParam : "pillar";
  const isStandalone = searchParams.get("standalone") === "1";

  const {
    data: pillars,
    isLoading: pillarsLoading,
    error: pillarsError,
  } = usePillars();
  const {
    data: enablers,
    isLoading: enablersLoading,
    error: enablersError,
  } = useEnablers();
  const { data: goalsData } = useGoals({ limit: 200 });
  const goals = (goalsData as any)?.data ?? [];
  const { data: operationalObjectives } = useOperationalObjectives();
  const { data: processes } = useProcesses();
  const { data: initiatives } = useInitiatives();
  const { data: domains } = useDomains();
  const { data: awardCriteria } = useAwardCriteria();
  const { data: awardKpiMeasures } = useAwardKpiMeasures();
  const { data: awardSubCriteria } = useAwardSubCriteria();
  const { data: dataSources } = useDataSources();
  const { data: segmentationDimensions } = useSegmentationDimensions();
  const { data: organizations } = useOrganizations();

  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "all"],
    queryFn: () => departmentApi.list(),
  });

  const departments = departmentsData?.data ?? [];

  const createPillar = useCreatePillar();
  const updatePillar = useUpdatePillar();
  const deletePillar = useDeletePillar();
  const createEnabler = useCreateEnabler();
  const updateEnabler = useUpdateEnabler();
  const deleteEnabler = useDeleteEnabler();
  const createOperationalObjective = useCreateOperationalObjective();
  const updateOperationalObjective = useUpdateOperationalObjective();
  const deleteOperationalObjective = useDeleteOperationalObjective();
  const createProcess = useCreateProcess();
  const updateProcess = useUpdateProcess();
  const deleteProcess = useDeleteProcess();
  const createInitiative = useCreateInitiative();
  const updateInitiative = useUpdateInitiative();
  const deleteInitiative = useDeleteInitiative();
  const createDomain = useCreateDomain();
  const updateDomain = useUpdateDomain();
  const deleteDomain = useDeleteDomain();
  const createAwardCriterion = useCreateAwardCriterion();
  const updateAwardCriterion = useUpdateAwardCriterion();
  const deleteAwardCriterion = useDeleteAwardCriterion();
  const createAwardKpiMeasure = useCreateAwardKpiMeasure();
  const updateAwardKpiMeasure = useUpdateAwardKpiMeasure();
  const deleteAwardKpiMeasure = useDeleteAwardKpiMeasure();
  const createAwardSubCriterion = useCreateAwardSubCriterion();
  const updateAwardSubCriterion = useUpdateAwardSubCriterion();
  const deleteAwardSubCriterion = useDeleteAwardSubCriterion();
  const createDataSource = useCreateDataSource();
  const updateDataSource = useUpdateDataSource();
  const deleteDataSource = useDeleteDataSource();
  const createSegmentationDimension = useCreateSegmentationDimension();
  const updateSegmentationDimension = useUpdateSegmentationDimension();
  const deleteSegmentationDimension = useDeleteSegmentationDimension();
  const createOrganization = useCreateOrganization();
  const updateOrganization = useUpdateOrganization();
  const deleteOrganization = useDeleteOrganization();

  const canManage = isSuperAdmin || hasPermission(PERMISSIONS.GOALS_MANAGE);

  const departmentOptions = departments.map((d) => ({
    value: d.id,
    label: d.name,
  }));

  const [modalOpen, setModalOpen] = useState(false);
  // Saving: the Save / Create button is disabled while a save runs, and a
  // second click is ignored (a double-click used to create two records).
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [modalType, setModalType] = useState<EntityType>("pillar");
  const [modalItem, setModalItem] = useState<any>(null);
  const [form, setForm] = useState<FormState>(initialForm);

  const set =
    (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const setSel = (key: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleAdd = (type: EntityType) => {
    setModalType(type);
    setModalItem(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const handleEdit = (type: EntityType, item: any) => {
    setModalType(type);
    setModalItem(item);
    setForm({
      name_en: item.name_en || "",
      name_ar: item.name_ar || "",
      owner_id: item.owner_id || "",
      pillar_id: item.pillar_id || "",
      enabler_id: item.enabler_id || "",
      goal_id: item.goal_id || "",
      objective_id: item.objective_id || "",
      operational_objective_id: item.operational_objective_id || "",
      department_id: item.department_id || "",
      unit: item.unit || "",
      status: item.status || "",
      type: item.type || "",
      criterion_no:
        item.criterion_no !== undefined ? String(item.criterion_no) : "",
      award_criterion_id: item.award_criterion_id || "",
      sub_no: item.sub_no || "",
      contact_info: item.contact_info || "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await saveModal();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const saveModal = async () => {
    const isEdit = !!modalItem;
    if (!form.name_en) {
      toast.error(t("kpi.masterData.nameEnRequired"));
      return;
    }
    if (
      modalType === "award-sub-criterion" &&
      (!form.award_criterion_id || !form.sub_no)
    ) {
      toast.error(t("kpi.masterData.requiredFieldsMissing"));
      return;
    }
    if (modalType === "initiative" && !form.goal_id) {
      toast.error(t("kpi.masterData.requiredFieldsMissing"));
      return;
    }
    if (modalType === "domain" && !form.type) {
      toast.error(t("kpi.masterData.requiredFieldsMissing"));
      return;
    }
    if (modalType === "award-criterion" && !(Number(form.criterion_no) > 0)) {
      toast.error(t("kpi.masterData.requiredFieldsMissing"));
      return;
    }
    // A process's Goal is read-only and always comes from its Parent
    // Objective, so resolve it from the objective here rather than relying
    // only on form state (e.g. an older process saved without goal_id).
    const processGoalId =
      form.goal_id ||
      (() => {
        const o = (operationalObjectives ?? []).find(
          (x: OperationalObjective) => x.id === form.operational_objective_id,
        );
        return o?.goal_id ?? o?.goal?.id ?? "";
      })();
    if (
      (modalType === "operational-objective" && !form.goal_id) ||
      (modalType === "process" &&
        (!form.operational_objective_id || !processGoalId))
    ) {
      toast.error(t("kpi.masterData.requiredFieldsMissing"));
      return;
    }
    try {
      if (modalType === "pillar") {
        const data: PillarRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          owner_id: form.owner_id || undefined,
        };
        if (isEdit) await updatePillar.mutateAsync({ id: modalItem.id, data });
        else await createPillar.mutateAsync(data);
      } else if (modalType === "enabler") {
        const data: EnablerRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          owner_id: form.owner_id || undefined,
        };
        if (isEdit) await updateEnabler.mutateAsync({ id: modalItem.id, data });
        else await createEnabler.mutateAsync(data);
      } else if (modalType === "operational-objective") {
        const data: OperationalObjectiveRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          goal_id: form.goal_id,
          pillar_id: form.pillar_id || undefined,
          enabler_id: form.enabler_id || undefined,
        };
        if (isEdit)
          await updateOperationalObjective.mutateAsync({
            id: modalItem.id,
            data,
          });
        else await createOperationalObjective.mutateAsync(data);
      } else if (modalType === "process") {
        const data: ProcessRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          operational_objective_id: form.operational_objective_id,
          goal_id: processGoalId,
          pillar_id: form.pillar_id || undefined,
          enabler_id: form.enabler_id || undefined,
          department_id: form.department_id || undefined,
          unit: form.unit || undefined,
        };
        if (isEdit) await updateProcess.mutateAsync({ id: modalItem.id, data });
        else await createProcess.mutateAsync(data);
      } else if (modalType === "initiative") {
        const data: InitiativeRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          goal_id: form.goal_id,
          objective_id: form.objective_id || undefined,
          pillar_id: form.pillar_id || undefined,
          enabler_id: form.enabler_id || undefined,
          owner_id: form.owner_id || undefined,
          status: form.status || undefined,
        };
        if (isEdit)
          await updateInitiative.mutateAsync({ id: modalItem.id, data });
        else await createInitiative.mutateAsync(data);
      } else if (modalType === "domain") {
        const data: DomainRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          type: form.type,
        };
        if (isEdit) await updateDomain.mutateAsync({ id: modalItem.id, data });
        else await createDomain.mutateAsync(data);
      } else if (modalType === "award-criterion") {
        const data: AwardCriterionRequest = {
          criterion_no: Number(form.criterion_no),
          name_en: form.name_en,
          name_ar: form.name_ar,
        };
        if (isEdit)
          await updateAwardCriterion.mutateAsync({ id: modalItem.id, data });
        else await createAwardCriterion.mutateAsync(data);
      } else if (modalType === "award-kpi-measure") {
        const data: AwardKpiMeasureRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          ...(isEdit ? { version: modalItem.version } : {}),
        };
        if (isEdit)
          await updateAwardKpiMeasure.mutateAsync({ id: modalItem.id, data });
        else await createAwardKpiMeasure.mutateAsync(data);
      } else if (modalType === "award-sub-criterion") {
        const data: AwardSubCriterionRequest = {
          award_criterion_id: form.award_criterion_id,
          sub_no: form.sub_no,
          name_en: form.name_en,
          name_ar: form.name_ar,
        };
        if (isEdit)
          await updateAwardSubCriterion.mutateAsync({ id: modalItem.id, data });
        else await createAwardSubCriterion.mutateAsync(data);
      } else if (modalType === "data-source") {
        const data: KpiDataSourceRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
        };
        if (isEdit)
          await updateDataSource.mutateAsync({ id: modalItem.id, data });
        else await createDataSource.mutateAsync(data);
      } else if (modalType === "segmentation-dimension") {
        const data: KpiSegmentationDimensionRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
        };
        if (isEdit)
          await updateSegmentationDimension.mutateAsync({
            id: modalItem.id,
            data,
          });
        else await createSegmentationDimension.mutateAsync(data);
      } else if (modalType === "organization") {
        const data: KpiOrganizationRequest = {
          name_en: form.name_en,
          name_ar: form.name_ar,
          contact_info: form.contact_info || undefined,
        };
        if (isEdit)
          await updateOrganization.mutateAsync({ id: modalItem.id, data });
        else await createOrganization.mutateAsync(data);
      }
      setModalOpen(false);
    } catch {
      // toast handled by hook
    }
  };

  const handleDelete = (type: EntityType, id: string) => {
    const actions: Record<string, (id: string) => void> = {
      pillar: (i) => deletePillar.mutate(i),
      enabler: (i) => deleteEnabler.mutate(i),
      "operational-objective": (i) => deleteOperationalObjective.mutate(i),
      process: (i) => deleteProcess.mutate(i),
      initiative: (i) => deleteInitiative.mutate(i),
      domain: (i) => deleteDomain.mutate(i),
      "award-criterion": (i) => deleteAwardCriterion.mutate(i),
      "award-kpi-measure": (i) => deleteAwardKpiMeasure.mutate(i),
      "award-sub-criterion": (i) => deleteAwardSubCriterion.mutate(i),
      "data-source": (i) => deleteDataSource.mutate(i),
      "segmentation-dimension": (i) => deleteSegmentationDimension.mutate(i),
      organization: (i) => deleteOrganization.mutate(i),
    };
    actions[type]?.(id);
  };

  const exportToExcel = async (data: any[], label: string) =>
    await exportToExcelUtil(
      data.map((r) => ({
        ...r,
        owner: r.owner?.name ?? getDepartmentName(r.owner_id) ?? "",
      })),
      label,
      t("common.noDataToExport"),
      t("common.exported"),
    );

  // Import now runs through the server-side template → validate → commit
  // flow for every master-data tab, so all fields (including parent
  // references and Domain/Award Measure metadata) are validated with a
  // row-level report instead of being written row by row from the browser.
  const handleImportExcel = (type: EntityType) => {
    if (type === "objectives-tree") return;
    navigate(`/goals/kpi/master-data/import?type=${type}`);
  };

  const getDepartmentName = (departmentId?: string) => {
    if (!departmentId) return "-";
    const d = departments.find((x) => x.id === departmentId);
    return d ? d.name : departmentId;
  };

  const modalEntityLabelKey: Record<EntityType, string> = {
    pillar: "pillars",
    enabler: "enablers",
    "operational-objective": "operationalObjectives",
    process: "processes",
    "objectives-tree": "processes",
    initiative: "initiatives",
    domain: "domains",
    "award-criterion": "awardCriteria",
    "award-kpi-measure": "awardKpiMeasures",
    "award-sub-criterion": "awardSubCriteria",
    "data-source": "dataSources",
    "segmentation-dimension": "segmentationDimensions",
    organization: "organizations",
  };
  const modalTitle = modalItem ? t("common.edit") : t("common.add");
  const modalEntityLabel = t(
    `kpi.masterData.${modalEntityLabelKey[modalType]}`,
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10">
            <Database className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {t("kpi.masterData.title")}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("kpi.masterData.subtitle")}
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit overflow-x-auto scrollbar-hide">
        {isStandalone ? (
          <div className="px-4 py-2 text-sm font-medium">
            {tabs.find((t) => t.key === activeTab)?.label}
          </div>
        ) : (
          tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSearchParams({ tab: tab.key })}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeTab === tab.key
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        {activeTab === "pillar" && (
          <MasterTable<Pillar>
            data={pillars ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("kpi.masterData.owner"),
                accessor: (r) => r.owner?.name ?? getDepartmentName(r.owner_id),
              },
              {
                header: t("kpi.masterData.active"),
                accessor: (r) =>
                  r.is_active ? t("common.yes") : t("common.no"),
              },
            ]}
            emptyMessage={t("kpi.masterData.noPillars")}
            canManage={canManage}
            onEdit={(item) => handleEdit("pillar", item)}
            onDelete={(id) => handleDelete("pillar", id)}
            onAdd={() => handleAdd("pillar")}
            onExport={() => exportToExcel(pillars ?? [], "Pillars")}
            onImport={() => handleImportExcel("pillar")}
            loading={pillarsLoading}
            error={pillarsError ? t("kpi.masterData.failedToLoad") : undefined}
          />
        )}
        {activeTab === "enabler" && (
          <MasterTable<Enabler>
            data={enablers ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("kpi.masterData.owner"),
                accessor: (r) => r.owner?.name ?? getDepartmentName(r.owner_id),
              },
              {
                header: t("kpi.masterData.active"),
                accessor: (r) =>
                  r.is_active ? t("common.yes") : t("common.no"),
              },
            ]}
            emptyMessage={t("kpi.masterData.noEnablers")}
            canManage={canManage}
            onEdit={(item) => handleEdit("enabler", item)}
            onDelete={(id) => handleDelete("enabler", id)}
            onAdd={() => handleAdd("enabler")}
            onExport={() => exportToExcel(enablers ?? [], "Enablers")}
            onImport={() => handleImportExcel("enabler")}
            loading={enablersLoading}
            error={enablersError ? t("kpi.masterData.failedToLoad") : undefined}
          />
        )}
        {activeTab === "objectives-tree" && (
          <KpiObjectivesTree
            operationalObjectives={operationalObjectives ?? []}
            processes={processes ?? []}
            canManage={canManage}
            onAddParent={() => handleAdd("operational-objective")}
            onEditParent={(item) => handleEdit("operational-objective", item)}
            onDeleteParent={(id) => handleDelete("operational-objective", id)}
            onExportParent={() =>
              exportToExcel(operationalObjectives ?? [], "ParentObjectives")
            }
            onImportParent={() => handleImportExcel("operational-objective")}
            onAddChild={() => handleAdd("process")}
            onEditChild={(item) => handleEdit("process", item)}
            onDeleteChild={(id) => handleDelete("process", id)}
            onExportChild={() =>
              exportToExcel(processes ?? [], "OperationalObjectives")
            }
            onImportChild={() => handleImportExcel("process")}
          />
        )}
        {activeTab === "initiative" && (
          <MasterTable<Initiative>
            data={initiatives ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("kpi.masterData.strategicGoal"),
                accessor: (r) => r.goal?.title ?? r.goal_id ?? "-",
              },
              {
                header: "Parent Objective",
                accessor: (r) => r.objective?.name_en ?? r.objective_id ?? "-",
                render: (r) =>
                  r.objective ? (
                    <Link
                      to={`/goals/kpi/master-data/operational-objectives/${r.objective.id}`}
                      className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {r.objective.name_en}
                    </Link>
                  ) : (
                    (r.objective_id ?? "-")
                  ),
              },
              {
                header: t("kpi.masterData.owner"),
                accessor: (r) => r.owner?.name ?? getDepartmentName(r.owner_id),
              },
              { header: t("kpi.masterData.status"), accessor: "status" },
            ]}
            emptyMessage={t("kpi.masterData.noInitiatives")}
            canManage={canManage}
            onEdit={(item) => handleEdit("initiative", item)}
            onDelete={(id) => handleDelete("initiative", id)}
            onAdd={() => handleAdd("initiative")}
            onExport={() =>
              exportToExcel(
                (initiatives ?? []).map((r) => ({
                  name_en: r.name_en,
                  name_ar: r.name_ar,
                  [t("kpi.masterData.strategicGoal")]:
                    r.goal?.title ?? r.goal_id ?? "",
                  [t("kpi.masterData.operationalObjective")]:
                    r.objective?.name_en ?? r.objective_id ?? "",
                  [t("kpi.masterData.pillar")]:
                    r.pillar?.name_en ?? r.pillar_id ?? "",
                  [t("kpi.masterData.enabler")]:
                    r.enabler?.name_en ?? r.enabler_id ?? "",
                  [t("kpi.masterData.owner")]:
                    r.owner?.name ?? getDepartmentName(r.owner_id),
                  status: r.status,
                })),
                "Initiatives",
              )
            }
            onImport={() => handleImportExcel("initiative")}
          />
        )}
        {activeTab === "domain" && (
          <MasterTable<Domain>
            data={domains ?? []}
            columns={[
              {
                header: "ID",
                accessor: "code",
                render: (r) => r.code?.toUpperCase() ?? "-",
              },
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              { header: t("kpi.masterData.type"), accessor: "type" },
            ]}
            emptyMessage={t("kpi.masterData.noDomains")}
            canManage={canManage}
            onEdit={(item) => handleEdit("domain", item)}
            onDelete={(id) => handleDelete("domain", id)}
            onAdd={() => handleAdd("domain")}
            onExport={() => exportToExcel(domains ?? [], "Domains")}
            onImport={() => handleImportExcel("domain")}
          />
        )}
        {activeTab === "award-criterion" && (
          <MasterTable<AwardCriterion>
            data={awardCriteria ?? []}
            columns={[
              {
                header: t("kpi.masterData.criterionNo"),
                accessor: "criterion_no",
              },
              {
                header: t("kpi.masterData.nameEn"),
                accessor: "name_en",
                render: (r) => (
                  <Link
                    to={`/goals/kpi/master-data/award-criteria/${r.id}`}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {r.name_en}
                  </Link>
                ),
              },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
            ]}
            emptyMessage={t("kpi.masterData.noAwardCriteria")}
            canManage={canManage}
            onEdit={(item) => handleEdit("award-criterion", item)}
            onDelete={(id) => handleDelete("award-criterion", id)}
            onAdd={() => handleAdd("award-criterion")}
            onExport={() => exportToExcel(awardCriteria ?? [], "AwardCriteria")}
            onImport={() => handleImportExcel("award-criterion")}
          />
        )}
        {activeTab === "award-sub-criterion" && (
          <MasterTable<AwardSubCriterion>
            data={awardSubCriteria ?? []}
            columns={[
              {
                header: t("kpi.masterData.awardCriterion"),
                accessor: (r) =>
                  r.award_criterion?.name_en ?? r.award_criterion_id ?? "-",
                render: (r) =>
                  r.award_criterion ? (
                    <Link
                      to={`/goals/kpi/master-data/award-criteria/${r.award_criterion.id}`}
                      className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {r.award_criterion.name_en}
                    </Link>
                  ) : (
                    (r.award_criterion_id ?? "-")
                  ),
              },
              { header: t("kpi.masterData.subNo"), accessor: "sub_no" },
              {
                header: t("kpi.masterData.nameEn"),
                accessor: "name_en",
                render: (r) => (
                  <Link
                    to={`/goals/kpi/master-data/award-sub-criteria/${r.id}`}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {r.name_en}
                  </Link>
                ),
              },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
            ]}
            emptyMessage={t("kpi.masterData.noAwardSubCriteria")}
            canManage={canManage}
            onEdit={(item) => handleEdit("award-sub-criterion", item)}
            onDelete={(id) => handleDelete("award-sub-criterion", id)}
            onAdd={() => handleAdd("award-sub-criterion")}
            onExport={() =>
              exportToExcel(
                (awardSubCriteria ?? []).map((r) => ({
                  [t("kpi.masterData.awardCriterion")]:
                    r.award_criterion?.name_en ?? r.award_criterion_id ?? "",
                  sub_no: r.sub_no,
                  name_en: r.name_en,
                  name_ar: r.name_ar,
                })),
                "AwardSubCriteria",
              )
            }
            onImport={() => handleImportExcel("award-sub-criterion")}
          />
        )}
        {activeTab === "award-kpi-measure" && (
          <MasterTable<AwardKpiMeasure>
            data={awardKpiMeasures ?? []}
            columns={[
              {
                header: "ID",
                accessor: "code",
                render: (r) => r.code?.toUpperCase() ?? "-",
              },
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
            ]}
            emptyMessage={t("kpi.masterData.noAwardKpiMeasures")}
            canManage={canManage}
            onEdit={(item) => handleEdit("award-kpi-measure", item)}
            onDelete={(id) => handleDelete("award-kpi-measure", id)}
            onAdd={() => handleAdd("award-kpi-measure")}
            onExport={() =>
              exportToExcel(awardKpiMeasures ?? [], "AwardKpiMeasures")
            }
            onImport={() => handleImportExcel("award-kpi-measure")}
          />
        )}
        {activeTab === "data-source" && (
          <MasterTable<KpiDataSource>
            data={dataSources ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("kpi.masterData.active"),
                accessor: (r) =>
                  r.is_active ? t("common.yes") : t("common.no"),
              },
            ]}
            emptyMessage={t("kpi.masterData.noDataSources")}
            canManage={canManage}
            onEdit={(item) => handleEdit("data-source", item)}
            onDelete={(id) => handleDelete("data-source", id)}
            onAdd={() => handleAdd("data-source")}
            onExport={() => exportToExcel(dataSources ?? [], "DataSources")}
            onImport={() => handleImportExcel("data-source")}
          />
        )}
        {activeTab === "segmentation-dimension" && (
          <MasterTable<KpiSegmentationDimension>
            data={segmentationDimensions ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("kpi.masterData.active"),
                accessor: (r) =>
                  r.is_active ? t("common.yes") : t("common.no"),
              },
            ]}
            emptyMessage={t("kpi.masterData.noSegmentationDimensions")}
            canManage={canManage}
            onEdit={(item) => handleEdit("segmentation-dimension", item)}
            onDelete={(id) => handleDelete("segmentation-dimension", id)}
            onAdd={() => handleAdd("segmentation-dimension")}
            onExport={() =>
              exportToExcel(
                segmentationDimensions ?? [],
                "SegmentationDimensions",
              )
            }
            onImport={() => handleImportExcel("segmentation-dimension")}
          />
        )}
        {activeTab === "organization" && (
          <MasterTable<KpiOrganization>
            data={organizations ?? []}
            columns={[
              { header: t("kpi.masterData.nameEn"), accessor: "name_en" },
              { header: t("kpi.masterData.nameAr"), accessor: "name_ar" },
              {
                header: t("common.contactInfo"),
                accessor: (r) => r.contact_info ?? "-",
              },
              {
                header: t("kpi.masterData.active"),
                accessor: (r) =>
                  r.is_active ? t("common.yes") : t("common.no"),
              },
            ]}
            emptyMessage={t("kpi.masterData.noOrganizations")}
            canManage={canManage}
            onEdit={(item) => handleEdit("organization", item)}
            onDelete={(id) => handleDelete("organization", id)}
            onAdd={() => handleAdd("organization")}
            onExport={() => exportToExcel(organizations ?? [], "Organizations")}
            onImport={() => handleImportExcel("organization")}
          />
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} size="lg">
        <div className="max-h-[75vh] overflow-y-auto p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {modalTitle} {modalEntityLabel}
          </h2>

          <Input
            label={`${t("kpi.masterData.nameEn")} *`}
            value={form.name_en}
            onChange={set("name_en")}
          />
          <Input
            label={t("kpi.masterData.nameAr")}
            value={form.name_ar}
            onChange={set("name_ar")}
          />

          {(modalType === "pillar" || modalType === "enabler") && (
            <Select
              label={t("kpi.masterData.owner")}
              options={departmentOptions}
              value={form.owner_id}
              onChange={setSel("owner_id")}
              searchable
              placeholder={t("common.selectAnOption")}
            />
          )}

          {modalType === "operational-objective" && (
            <>
              <Select
                label={`${t("kpi.masterData.strategicGoal")} *`}
                options={(goals ?? []).map((g: any) => ({
                  value: g.id,
                  label: g.title,
                }))}
                value={form.goal_id}
                onChange={setSel("goal_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.pillar")}
                options={(pillars ?? []).map((p: Pillar) => ({
                  value: p.id,
                  label: p.name_en,
                }))}
                value={form.pillar_id}
                onChange={setSel("pillar_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.enabler")}
                options={(enablers ?? []).map((e: Enabler) => ({
                  value: e.id,
                  label: e.name_en,
                }))}
                value={form.enabler_id}
                onChange={setSel("enabler_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
            </>
          )}

          {modalType === "process" && (
            <>
              <Select
                label={`${t("kpi.masterData.operationalObjective")} *`}
                options={(operationalObjectives ?? []).map(
                  (o: OperationalObjective) => ({
                    value: o.id,
                    label: o.name_en,
                  }),
                )}
                value={form.operational_objective_id}
                onChange={(v) => {
                  const selected = (operationalObjectives ?? []).find(
                    (o: OperationalObjective) => o.id === v,
                  );
                  setForm((prev) => ({
                    ...prev,
                    operational_objective_id: v,
                    goal_id: selected?.goal_id ?? selected?.goal?.id ?? "",
                  }));
                }}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Input
                label={`${t("kpi.masterData.strategicGoal")} *`}
                value={
                  (operationalObjectives ?? []).find(
                    (o: OperationalObjective) =>
                      o.id === form.operational_objective_id,
                  )?.goal?.title ?? ""
                }
                disabled
                placeholder="Select a Parent Objective first"
              />
              <Select
                label={t("kpi.masterData.pillar")}
                options={(pillars ?? []).map((p: Pillar) => ({
                  value: p.id,
                  label: p.name_en,
                }))}
                value={form.pillar_id}
                onChange={setSel("pillar_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.enabler")}
                options={(enablers ?? []).map((e: Enabler) => ({
                  value: e.id,
                  label: e.name_en,
                }))}
                value={form.enabler_id}
                onChange={setSel("enabler_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
            </>
          )}

          {modalType === "initiative" && (
            <>
              <Select
                label={`${t("kpi.masterData.strategicGoal")} *`}
                options={(goals ?? []).map((g: any) => ({
                  value: g.id,
                  label: g.title,
                }))}
                value={form.goal_id}
                onChange={setSel("goal_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label="Parent Objective"
                options={(operationalObjectives ?? []).map(
                  (o: OperationalObjective) => ({
                    value: o.id,
                    label: o.name_en,
                  }),
                )}
                value={form.objective_id}
                onChange={setSel("objective_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.pillar")}
                options={(pillars ?? []).map((p: Pillar) => ({
                  value: p.id,
                  label: p.name_en,
                }))}
                value={form.pillar_id}
                onChange={setSel("pillar_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.enabler")}
                options={(enablers ?? []).map((e: Enabler) => ({
                  value: e.id,
                  label: e.name_en,
                }))}
                value={form.enabler_id}
                onChange={setSel("enabler_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.owner")}
                options={departmentOptions}
                value={form.owner_id}
                onChange={setSel("owner_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Select
                label={t("kpi.masterData.status")}
                options={[
                  {
                    value: "draft",
                    label: t("kpi.masterData.initiativeStatusDraft"),
                  },
                  {
                    value: "active",
                    label: t("kpi.masterData.initiativeStatusActive"),
                  },
                  {
                    value: "on_hold",
                    label: t("kpi.masterData.initiativeStatusOnHold"),
                  },
                  {
                    value: "complete",
                    label: t("kpi.masterData.initiativeStatusComplete"),
                  },
                  {
                    value: "cancelled",
                    label: t("kpi.masterData.initiativeStatusCancelled"),
                  },
                ]}
                value={form.status}
                onChange={setSel("status")}
                placeholder={t("common.selectAnOption")}
              />
            </>
          )}

          {(modalType === "award-kpi-measure" || modalType === "domain") &&
            modalItem?.code && (
              <Input
                label="ID"
                value={modalItem.code?.toUpperCase()}
                readOnly
                disabled
                onChange={() => {}}
              />
            )}

          {modalType === "domain" && (
            <Select
              label={`${t("kpi.masterData.type")} *`}
              options={[
                {
                  value: "strategy",
                  label: t("kpi.masterData.domainTypeStrategy"),
                },
                { value: "award", label: t("kpi.masterData.domainTypeAward") },
                {
                  value: "strategy_and_award",
                  label: t("kpi.masterData.domainTypeStrategyAndAward"),
                },
              ]}
              value={form.type}
              onChange={setSel("type")}
              placeholder={t("common.selectAnOption")}
            />
          )}

          {modalType === "award-criterion" && (
            <Input
              label={`${t("kpi.masterData.criterionNo")} *`}
              value={form.criterion_no}
              onChange={set("criterion_no")}
              type="number"
            />
          )}

          {modalType === "organization" && (
            <Input
              label={t("common.contactInfo")}
              value={form.contact_info}
              onChange={set("contact_info")}
            />
          )}

          {modalType === "award-sub-criterion" && (
            <>
              <Select
                label={`${t("kpi.masterData.awardCriterion")} *`}
                options={(awardCriteria ?? []).map((c: AwardCriterion) => ({
                  value: c.id,
                  label: `${c.criterion_no} - ${c.name_en}`,
                }))}
                value={form.award_criterion_id}
                onChange={setSel("award_criterion_id")}
                searchable
                placeholder={t("common.selectAnOption")}
              />
              <Input
                label={`${t("kpi.masterData.subNo")} *`}
                value={form.sub_no}
                onChange={set("sub_no")}
              />
            </>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleSave} isLoading={saving} disabled={saving}>
              {modalItem ? t("common.save") : t("common.create")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

interface Column<T> {
  header: string;
  accessor: keyof T | ((item: T) => string | number | boolean);
  render?: (item: T) => React.ReactNode;
}

function MasterTable<T extends { id: string }>({
  data,
  columns,
  emptyMessage,
  canManage,
  onEdit,
  onDelete,
  onView,
  onAdd,
  onExport,
  onImport,
  loading,
  error,
}: {
  data: T[];
  columns: Column<T>[];
  emptyMessage: string;
  canManage?: boolean;
  onEdit?: (item: T) => void;
  onDelete?: (id: string) => void;
  onView?: (item: T) => void;
  onAdd?: () => void;
  onExport?: () => void;
  onImport?: () => void;
  loading?: boolean;
  error?: string;
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();

  const getValue = (item: T, col: Column<T>) => {
    if (typeof col.accessor === "function") return String(col.accessor(item));
    return String(item[col.accessor] ?? "-");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
          <AlertCircle className="w-5 h-5" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Database className="w-10 h-10 text-slate-400 dark:text-slate-500 mb-3" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </p>
        <div className="flex gap-2 mt-4">
          {canManage && onAdd && (
            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={onAdd}
              size="sm"
            >
              {t("common.add")}
            </Button>
          )}
          {onImport && (
            <Button
              leftIcon={<Upload className="w-4 h-4" />}
              onClick={onImport}
              size="sm"
              variant="secondary"
            >
              {t("common.import")}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {canManage && onAdd && (
        <div className="px-6 pt-4 pb-2 flex justify-end gap-2">
          {onExport && (
            <Button
              leftIcon={<Download className="w-4 h-4" />}
              onClick={onExport}
              size="sm"
              variant="secondary"
            >
              {t("common.export")}
            </Button>
          )}
          {onImport && (
            <Button
              leftIcon={<Upload className="w-4 h-4" />}
              onClick={onImport}
              size="sm"
              variant="secondary"
            >
              {t("common.import")}
            </Button>
          )}
          <Button
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={onAdd}
            size="sm"
          >
            {t("common.add")}
          </Button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800">
              {columns.map((col, i) => (
                <th
                  key={i}
                  className="px-6 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider"
                >
                  {col.header}
                </th>
              ))}
              {(canManage || onView) && (
                <th className="px-6 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t("common.actions")}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr
                key={item.id}
                className="border-b border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                {columns.map((col, i) => (
                  <td
                    key={i}
                    className="px-6 py-4 text-sm text-slate-700 dark:text-slate-300"
                  >
                    {col.render ? col.render(item) : getValue(item, col)}
                  </td>
                ))}
                {(canManage || onView) && (
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      {onView && (
                        <button
                          onClick={() => onView(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:text-teal-400 dark:hover:bg-teal-900/20 transition-colors"
                          title={t("common.view")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                      {canManage && onEdit && (
                        <button
                          onClick={() => onEdit(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:text-blue-400 dark:hover:bg-blue-900/20 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canManage && onDelete && (
                        <button
                          onClick={async () => {
                            if (await confirm(t("common.confirmDelete")))
                              onDelete(item.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-900/20 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
