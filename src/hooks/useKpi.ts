import { useCallback, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  kpiMasterDataApi,
  kpiDictionaryApi,
  kpiPerformanceApi,
  kpiPerformanceBandApi,
  kpiCorrectiveActionApi,
  kpiDashboardApi,
  kpiEngagementApi,
  kpiComposedApi,
  kpiAccessApi,
  kpiDocumentaApi,
  type KpiSegmentationFilters,
} from "../api/kpi";
import apiClient from "../api/client";
import type { EoFilePreviewState } from "./useEoRecords";
import type {
  PillarRequest,
  StrategicKPIRequest,
  KpiAnnualTargetRequest,
  KpiPerformanceRequest,
  OperationalObjectiveRequest,
  ProcessRequest,
  InitiativeRequest,
  DomainRequest,
  AwardKpiMeasureRequest,
  AwardCriterionRequest,
  AwardSubCriterionRequest,
  OperationalKPIRequest,
  AwardKPIRequest,
  KpiMetricRequest,
  KpiEngagementEvidenceRequest,
  KpiCollaboratorAddRequest,
  KpiCheckInRequest,
  KpiEntryRequest,
  KpiEntryUpdateRequest,
  KpiEntryCorrectionRequest,
  KpiEntry,
  KpiCollaboratorAssignmentRequest,
  KpiAction,
  KPIType,
  KpiOrganizationRequest,
  KpiDocumentaAnchorParams,
  KpiSegmentationRequest,
  KpiSegmentSplitKey,
  KpiSegmentSplitRequest,
} from "../types/kpi";

function getApiError(err: any): string {
  const data = err?.response?.data;
  if (data?.error) return data.error;
  if (data?.errors) {
    const msgs = Object.values(data.errors);
    return msgs.join("; ");
  }
  return err?.message || "An error occurred";
}

// ─── KPI Evidence Folder Configuration ─────────────────────────────────────

export const useKpiDocumentaAnchor = (
  params: Partial<KpiDocumentaAnchorParams>,
) =>
  useQuery({
    queryKey: ["kpi", "documenta-anchor", params],
    queryFn: async () => {
      const res = await kpiDocumentaApi.resolveAnchor(
        params as KpiDocumentaAnchorParams,
      );
      return res.data;
    },
    enabled: !!params.entity_type,
  });

export const useKpiDocumentaFolders = (anchorId?: string, parentId?: string) =>
  useQuery({
    queryKey: ["kpi", "documenta-folders", anchorId, parentId],
    queryFn: async () => {
      const res = await kpiDocumentaApi.listFolders(
        anchorId as string,
        parentId,
      );
      return res.data?.folders ?? [];
    },
    enabled: !!anchorId,
  });

// Looks up a configured Evidence Folder's display name/path by id — used to
// show the KPI's actual configured folder path on the edit form instead of
// a generic "Configured" placeholder.
export const useKpiDocumentaFolderInfo = (folderId?: string) =>
  useQuery({
    queryKey: ["kpi", "documenta-folder-info", folderId],
    queryFn: async () => {
      const res = await kpiDocumentaApi.getFolderInfo(folderId as string);
      return res.data;
    },
    enabled: !!folderId,
  });

export const useCreateKpiDocumentaFolder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      anchorId,
      parentId,
      name,
    }: {
      anchorId: string;
      parentId?: string;
      name: string;
    }) => kpiDocumentaApi.createFolder(anchorId, parentId, name),
    onSuccess: (_res, { anchorId, parentId }) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "documenta-folders", anchorId, parentId ?? anchorId],
      });
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const usePillars = () =>
  useQuery({
    queryKey: ["kpi", "pillars"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listPillars();
      return res.data ?? [];
    },
  });

export const useCreatePillar = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: PillarRequest) => kpiMasterDataApi.createPillar(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "pillars"] });
      toast.success(t("kpi.pillarCreated"));
    },
    onError: () => toast.error(t("kpi.pillarCreateFailed")),
  });
};

export const useUpdatePillar = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PillarRequest> }) =>
      kpiMasterDataApi.updatePillar(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "pillars"] });
      toast.success(t("kpi.pillarUpdated"));
    },
    onError: () => toast.error(t("kpi.pillarUpdateFailed")),
  });
};

export const useDeletePillar = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deletePillar(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "pillars"] });
      toast.success(t("kpi.pillarDeleted"));
    },
    onError: () => toast.error(t("kpi.pillarDeleteFailed")),
  });
};

export const useEnablers = () =>
  useQuery({
    queryKey: ["kpi", "enablers"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listEnablers();
      return res.data ?? [];
    },
  });

export const useCreateEnabler = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: any) => kpiMasterDataApi.createEnabler(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "enablers"] });
      toast.success(t("kpi.enablerCreated"));
    },
    onError: () => toast.error(t("kpi.enablerCreateFailed")),
  });
};

export const useUpdateEnabler = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiMasterDataApi.updateEnabler(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "enablers"] });
      toast.success(t("kpi.enablerUpdated"));
    },
    onError: () => toast.error(t("kpi.enablerUpdateFailed")),
  });
};

export const useDeleteEnabler = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteEnabler(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "enablers"] });
      toast.success(t("kpi.enablerDeleted"));
    },
    onError: () => toast.error(t("kpi.enablerDeleteFailed")),
  });
};

// ─── Operational Objectives ──────────────────────────────────────────────────

export const useOperationalObjectives = () =>
  useQuery({
    queryKey: ["kpi", "operational-objectives"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listOperationalObjectives();
      return res.data ?? [];
    },
  });

export const useCreateOperationalObjective = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: OperationalObjectiveRequest) =>
      kpiMasterDataApi.createOperationalObjective(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational-objectives"] });
      toast.success(t("kpi.operationalObjectiveCreated"));
    },
    onError: () => toast.error(t("kpi.operationalObjectiveCreateFailed")),
  });
};

export const useUpdateOperationalObjective = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<OperationalObjectiveRequest>;
    }) => kpiMasterDataApi.updateOperationalObjective(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational-objectives"] });
      toast.success(t("kpi.operationalObjectiveUpdated"));
    },
    onError: () => toast.error(t("kpi.operationalObjectiveUpdateFailed")),
  });
};

export const useDeleteOperationalObjective = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteOperationalObjective(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational-objectives"] });
      toast.success(t("kpi.operationalObjectiveDeleted"));
    },
    onError: () => toast.error(t("kpi.operationalObjectiveDeleteFailed")),
  });
};

// ─── Processes ────────────────────────────────────────────────────────────────

export const useProcesses = () =>
  useQuery({
    queryKey: ["kpi", "processes"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listProcesses();
      return res.data ?? [];
    },
  });

export const useCreateProcess = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: ProcessRequest) => kpiMasterDataApi.createProcess(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "processes"] });
      toast.success(t("kpi.processCreated"));
    },
    onError: () => toast.error(t("kpi.processCreateFailed")),
  });
};

export const useUpdateProcess = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ProcessRequest> }) =>
      kpiMasterDataApi.updateProcess(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "processes"] });
      toast.success(t("kpi.processUpdated"));
    },
    onError: () => toast.error(t("kpi.processUpdateFailed")),
  });
};

export const useDeleteProcess = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteProcess(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "processes"] });
      toast.success(t("kpi.processDeleted"));
    },
    onError: () => toast.error(t("kpi.processDeleteFailed")),
  });
};

// ─── Initiatives ──────────────────────────────────────────────────────────────

export const useInitiatives = () =>
  useQuery({
    queryKey: ["kpi", "initiatives"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listInitiatives();
      return res.data ?? [];
    },
  });

export const useCreateInitiative = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: InitiativeRequest) =>
      kpiMasterDataApi.createInitiative(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "initiatives"] });
      toast.success(t("kpi.initiativeCreated"));
    },
    onError: () => toast.error(t("kpi.initiativeCreateFailed")),
  });
};

export const useUpdateInitiative = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<InitiativeRequest>;
    }) => kpiMasterDataApi.updateInitiative(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "initiatives"] });
      toast.success(t("kpi.initiativeUpdated"));
    },
    onError: () => toast.error(t("kpi.initiativeUpdateFailed")),
  });
};

export const useDeleteInitiative = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteInitiative(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "initiatives"] });
      toast.success(t("kpi.initiativeDeleted"));
    },
    onError: () => toast.error(t("kpi.initiativeDeleteFailed")),
  });
};

// ─── Domains ──────────────────────────────────────────────────────────────────

export const useDomains = () =>
  useQuery({
    queryKey: ["kpi", "domains"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listDomains();
      return res.data ?? [];
    },
  });

export const useCreateDomain = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: DomainRequest) => kpiMasterDataApi.createDomain(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "domains"] });
      toast.success(t("kpi.domainCreated"));
    },
    onError: () => toast.error(t("kpi.domainCreateFailed")),
  });
};

export const useUpdateDomain = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<DomainRequest> }) =>
      kpiMasterDataApi.updateDomain(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "domains"] });
      toast.success(t("kpi.domainUpdated"));
    },
    onError: () => toast.error(t("kpi.domainUpdateFailed")),
  });
};

export const useDeleteDomain = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteDomain(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "domains"] });
      toast.success(t("kpi.domainDeleted"));
    },
    onError: () => toast.error(t("kpi.domainDeleteFailed")),
  });
};

// ─── Award KPIs and Measures ─────────────────────────────────────────────────

export const useAwardKpiMeasures = () =>
  useQuery({
    queryKey: ["kpi", "award-kpi-measures"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listAwardKpiMeasures();
      return res.data ?? [];
    },
  });

export const useCreateAwardKpiMeasure = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: AwardKpiMeasureRequest) =>
      kpiMasterDataApi.createAwardKpiMeasure(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-kpi-measures"] });
      toast.success(t("kpi.awardKpiMeasureCreated"));
    },
    onError: () => toast.error(t("kpi.awardKpiMeasureCreateFailed")),
  });
};

const MISSING_VERSION = "MISSING_VERSION";

export const useUpdateAwardKpiMeasure = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AwardKpiMeasureRequest>;
    }) => {
      if (data.version == null) {
        return Promise.reject(new Error(MISSING_VERSION));
      }
      return kpiMasterDataApi.updateAwardKpiMeasure(id, data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-kpi-measures"] });
      toast.success(t("kpi.awardKpiMeasureUpdated"));
    },
    onError: (error: unknown) => {
      const e = error as {
        message?: string;
        response?: {
          status?: number;
          data?: {
            error?: string;
            message?: string;
            errors?: Record<string, string>;
          };
        };
      };
      const status = e.response?.status;
      const text = [
        e.response?.data?.error,
        e.response?.data?.message,
        ...Object.values(e.response?.data?.errors ?? {}),
        e.message,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (
        e.message === MISSING_VERSION ||
        text.includes("version is required")
      ) {
        toast.error(t("kpi.versionMissing"));
      } else if (
        status === 409 ||
        text.includes("conflict") ||
        text.includes("modified by another") ||
        text.includes("version mismatch")
      ) {
        toast.error(t("kpi.updatedByAnotherUser"));
        qc.invalidateQueries({ queryKey: ["kpi", "award-kpi-measures"] });
      } else {
        toast.error(t("kpi.awardKpiMeasureUpdateFailed"));
      }
    },
  });
};

export const useDeleteAwardKpiMeasure = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteAwardKpiMeasure(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-kpi-measures"] });
      toast.success(t("kpi.awardKpiMeasureDeleted"));
    },
    onError: () => toast.error(t("kpi.awardKpiMeasureDeleteFailed")),
  });
};

// ─── Award Criteria ───────────────────────────────────────────────────────────

export const useAwardCriteria = () =>
  useQuery({
    queryKey: ["kpi", "award-criteria"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listAwardCriteria();
      return res.data ?? [];
    },
  });

export const useCreateAwardCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: AwardCriterionRequest) =>
      kpiMasterDataApi.createAwardCriterion(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-criteria"] });
      toast.success(t("kpi.awardCriterionCreated"));
    },
    onError: () => toast.error(t("kpi.awardCriterionCreateFailed")),
  });
};

export const useUpdateAwardCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AwardCriterionRequest>;
    }) => kpiMasterDataApi.updateAwardCriterion(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-criteria"] });
      toast.success(t("kpi.awardCriterionUpdated"));
    },
    onError: () => toast.error(t("kpi.awardCriterionUpdateFailed")),
  });
};

export const useDeleteAwardCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteAwardCriterion(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-criteria"] });
      toast.success(t("kpi.awardCriterionDeleted"));
    },
    onError: () => toast.error(t("kpi.awardCriterionDeleteFailed")),
  });
};

export const useAwardCriterionKpis = (criterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-criteria", criterionId, "kpis"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listKpisForAwardCriterion(
        criterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!criterionId,
  });

export const useAwardCriterionCollaborators = (criterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-criteria", criterionId, "collaborators"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listCollaboratorsForAwardCriterion(
        criterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!criterionId,
  });

export const useAwardCriterionEvidence = (criterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-criteria", criterionId, "evidence"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listEvidenceForAwardCriterion(
        criterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!criterionId,
  });

export const useAwardSubCriterionKpis = (subCriterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-sub-criteria", subCriterionId, "kpis"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listKpisForAwardSubCriterion(
        subCriterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!subCriterionId,
  });

export const useAwardSubCriterionCollaborators = (subCriterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-sub-criteria", subCriterionId, "collaborators"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listCollaboratorsForAwardSubCriterion(
        subCriterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!subCriterionId,
  });

export const useAwardSubCriterionEvidence = (subCriterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-sub-criteria", subCriterionId, "evidence"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listEvidenceForAwardSubCriterion(
        subCriterionId as string,
      );
      return res.data ?? [];
    },
    enabled: !!subCriterionId,
  });

export const useOperationalObjectiveKpis = (objectiveId?: string) =>
  useQuery({
    queryKey: ["kpi", "operational-objectives", objectiveId, "kpis"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listKpisForOperationalObjective(
        objectiveId as string,
      );
      return res.data ?? [];
    },
    enabled: !!objectiveId,
  });

export const useOperationalObjectiveCollaborators = (objectiveId?: string) =>
  useQuery({
    queryKey: ["kpi", "operational-objectives", objectiveId, "collaborators"],
    queryFn: async () => {
      const res =
        await kpiMasterDataApi.listCollaboratorsForOperationalObjective(
          objectiveId as string,
        );
      return res.data ?? [];
    },
    enabled: !!objectiveId,
  });

export const useOperationalObjectiveEvidence = (objectiveId?: string) =>
  useQuery({
    queryKey: ["kpi", "operational-objectives", objectiveId, "evidence"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listEvidenceForOperationalObjective(
        objectiveId as string,
      );
      return res.data ?? [];
    },
    enabled: !!objectiveId,
  });

export const useProcessKpis = (processId?: string) =>
  useQuery({
    queryKey: ["kpi", "processes", processId, "kpis"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listKpisForProcess(
        processId as string,
      );
      return res.data ?? [];
    },
    enabled: !!processId,
  });

export const useProcessCollaborators = (processId?: string) =>
  useQuery({
    queryKey: ["kpi", "processes", processId, "collaborators"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listCollaboratorsForProcess(
        processId as string,
      );
      return res.data ?? [];
    },
    enabled: !!processId,
  });

export const useProcessEvidence = (processId?: string) =>
  useQuery({
    queryKey: ["kpi", "processes", processId, "evidence"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listEvidenceForProcess(
        processId as string,
      );
      return res.data ?? [];
    },
    enabled: !!processId,
  });

// ─── Award Sub Criteria ───────────────────────────────────────────────────────

export const useAwardSubCriteria = (criterionId?: string) =>
  useQuery({
    queryKey: ["kpi", "award-sub-criteria", criterionId],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listAwardSubCriteria(criterionId);
      return res.data ?? [];
    },
  });

export const useCreateAwardSubCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: AwardSubCriterionRequest) =>
      kpiMasterDataApi.createAwardSubCriterion(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-sub-criteria"] });
      toast.success(t("kpi.awardSubCriterionCreated"));
    },
    onError: () => toast.error(t("kpi.awardSubCriterionCreateFailed")),
  });
};

export const useUpdateAwardSubCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AwardSubCriterionRequest>;
    }) => kpiMasterDataApi.updateAwardSubCriterion(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-sub-criteria"] });
      toast.success(t("kpi.awardSubCriterionUpdated"));
    },
    onError: () => toast.error(t("kpi.awardSubCriterionUpdateFailed")),
  });
};

export const useDeleteAwardSubCriterion = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteAwardSubCriterion(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award-sub-criteria"] });
      toast.success(t("kpi.awardSubCriterionDeleted"));
    },
    onError: () => toast.error(t("kpi.awardSubCriterionDeleteFailed")),
  });
};

export const useDataSources = () =>
  useQuery({
    queryKey: ["kpi", "data-sources"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listDataSources();
      return res.data ?? [];
    },
  });

export const useCreateDataSource = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => kpiMasterDataApi.createDataSource(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "data-sources"] });
      toast.success("Data source saved");
    },
    onError: () => toast.error("Failed to save data source"),
  });
};

export const useUpdateDataSource = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiMasterDataApi.updateDataSource(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "data-sources"] });
      toast.success("Data source updated");
    },
    onError: () => toast.error("Failed to update data source"),
  });
};

export const useDeleteDataSource = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteDataSource(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "data-sources"] });
      toast.success("Data source deleted");
    },
    onError: () => toast.error("Failed to delete data source"),
  });
};

export const useSegmentationDimensions = () =>
  useQuery({
    queryKey: ["kpi", "segmentation-dimensions"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listSegmentationDimensions();
      return res.data ?? [];
    },
  });

export const useCreateSegmentationDimension = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) =>
      kpiMasterDataApi.createSegmentationDimension(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation-dimensions"] });
      toast.success("Segmentation dimension saved");
    },
    onError: () => toast.error("Failed to save segmentation dimension"),
  });
};

export const useUpdateSegmentationDimension = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiMasterDataApi.updateSegmentationDimension(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation-dimensions"] });
      toast.success("Segmentation dimension updated");
    },
    onError: () => toast.error("Failed to update segmentation dimension"),
  });
};

export const useDeleteSegmentationDimension = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      kpiMasterDataApi.deleteSegmentationDimension(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation-dimensions"] });
      toast.success("Segmentation dimension deleted");
    },
    onError: () => toast.error("Failed to delete segmentation dimension"),
  });
};

export const useOrganizations = () =>
  useQuery({
    queryKey: ["kpi", "organizations"],
    queryFn: async () => {
      const res = await kpiMasterDataApi.listOrganizations();
      return res.data ?? [];
    },
  });

export const useCreateOrganization = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiOrganizationRequest) =>
      kpiMasterDataApi.createOrganization(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "organizations"] });
      toast.success("Organization saved");
    },
    onError: () => toast.error("Failed to save organization"),
  });
};

export const useUpdateOrganization = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<KpiOrganizationRequest>;
    }) => kpiMasterDataApi.updateOrganization(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "organizations"] });
      toast.success("Organization updated");
    },
    onError: () => toast.error("Failed to update organization"),
  });
};

export const useDeleteOrganization = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiMasterDataApi.deleteOrganization(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "organizations"] });
      toast.success("Organization deleted");
    },
    onError: () => toast.error("Failed to delete organization"),
  });
};

export const useStrategicKPIs = (params?: {
  page?: number;
  limit?: number;
  search?: string;
  goal_id?: string;
}) =>
  useQuery({
    queryKey: ["kpi", "strategic", params],
    queryFn: () => kpiDictionaryApi.listStrategic(params),
  });

export const useStrategicKPIDetail = (id: string) =>
  useQuery({
    queryKey: ["kpi", "strategic", id],
    queryFn: () => kpiDictionaryApi.getStrategic(id),
    enabled: !!id,
  });

export const useOperationalKPIDetail = (id: string) =>
  useQuery({
    queryKey: ["kpi", "operational", id],
    queryFn: () => kpiDictionaryApi.getOperational(id),
    enabled: !!id,
  });

export const useAwardKPIDetail = (id: string) =>
  useQuery({
    queryKey: ["kpi", "award", id],
    queryFn: () => kpiDictionaryApi.getAward(id),
    enabled: !!id,
  });

export const useCreateStrategicKPI = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: StrategicKPIRequest) =>
      kpiDictionaryApi.createStrategic(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "strategic"] });
      toast.success(t("kpi.kpiCreated"));
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateStrategicKPI = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<StrategicKPIRequest>;
    }) => kpiDictionaryApi.updateStrategic(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "strategic"] });
      toast.success(t("kpi.kpiUpdated"));
    },
    onError: () => toast.error(t("kpi.kpiUpdateFailed")),
  });
};

export const useDeleteStrategicKPI = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiDictionaryApi.deleteStrategic(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "strategic"] });
      toast.success(t("kpi.kpiDeleted"));
    },
    onError: () => toast.error(t("kpi.kpiDeleteFailed")),
  });
};

export const useOperationalKPIs = (params?: {
  page?: number;
  limit?: number;
  search?: string;
}) =>
  useQuery({
    queryKey: ["kpi", "operational", params],
    queryFn: () => kpiDictionaryApi.listOperational(params),
  });

export const useAwardKPIs = (params?: { page?: number; limit?: number }) =>
  useQuery({
    queryKey: ["kpi", "award", params],
    queryFn: () => kpiDictionaryApi.listAward(params),
  });

export const useCreateOperationalKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: OperationalKPIRequest) =>
      kpiDictionaryApi.createOperational(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational"] });
      toast.success("Operational KPI created");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateOperationalKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<OperationalKPIRequest>;
    }) => kpiDictionaryApi.updateOperational(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational"] });
      toast.success("Operational KPI updated");
    },
    onError: () => toast.error("Failed to update Operational KPI"),
  });
};

export const useDeleteOperationalKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiDictionaryApi.deleteOperational(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "operational"] });
      toast.success("Operational KPI deleted");
    },
    onError: () => toast.error("Failed to delete Operational KPI"),
  });
};

export const useCreateAwardKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AwardKPIRequest) => kpiDictionaryApi.createAward(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award"] });
      toast.success("Award KPI created");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateAwardKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<AwardKPIRequest>;
    }) => kpiDictionaryApi.updateAward(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award"] });
      toast.success("Award KPI updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteAwardKPI = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiDictionaryApi.deleteAward(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "award"] });
      toast.success("Award KPI deleted");
    },
    onError: () => toast.error("Failed to delete Award KPI"),
  });
};

export const useKpiTargets = (params?: {
  kpi_code?: string;
  year?: number;
  metric_id?: string;
  period_code?: string;
  target_status?: string;
}) =>
  useQuery({
    queryKey: ["kpi", "targets", params],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listTargets(params);
      return res.data ?? [];
    },
    enabled: true,
  });

// Success message for a saved target, built from what was actually saved:
// its period (from period_code — "jan".."dec" monthly, "q1".."q4"
// quarterly, "h1"/"h2" semi-annual, "annual") and its status, e.g.
// "Monthly target submitted" — never a fixed "Annual target set".
const targetPeriodKey = (periodCode?: string) => {
  const c = (periodCode ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\d{4}-/, "");
  if (
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|0[1-9]|1[0-2])$/.test(c)
  )
    return "monthly";
  if (/^q[1-4]$/.test(c)) return "quarterly";
  if (/^h[12]$/.test(c)) return "semiAnnual";
  if (c === "annual" || /^\d{4}$/.test(c)) return "annual";
  return "custom";
};

const targetSavedMessage = (
  t: (key: string, opts?: Record<string, unknown>) => string,
  data: KpiAnnualTargetRequest,
  isUpdate: boolean,
) => {
  const period = t(
    `kpi.targetMessages.periods.${targetPeriodKey(data.period_code)}`,
  );
  const action =
    data.target_status === "submitted"
      ? "submitted"
      : data.target_status === "draft"
        ? "draft"
        : isUpdate
          ? "updated"
          : "created";
  return t(`kpi.targetMessages.${action}`, { period });
};

export const useSetKpiTarget = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: KpiAnnualTargetRequest) =>
      kpiPerformanceApi.setTarget(data),
    onSuccess: (_res, data) => {
      qc.invalidateQueries({ queryKey: ["kpi", "targets"] });
      toast.success(targetSavedMessage(t, data, false));
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// Edits an existing target in place (PUT /kpi/targets/:id) — previously
// "editing" a target silently called the create endpoint instead and
// produced a duplicate row rather than updating the one being edited.
export const useUpdateKpiTarget = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: KpiAnnualTargetRequest }) =>
      kpiPerformanceApi.updateTarget(id, data),
    onSuccess: (_res, { data }) => {
      qc.invalidateQueries({ queryKey: ["kpi", "targets"] });
      toast.success(targetSavedMessage(t, data, true));
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// Approve/reject/return a submitted target — previously there was no way at
// all to approve a target despite the "targets:approve" permission already
// existing and the mockup implying an Approved state was reachable.
export const useTransitionKpiTarget = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: "approve" | "reject" | "return";
    }) => kpiPerformanceApi.transitionTarget(id, action),
    onSuccess: (_res, { action }) => {
      qc.invalidateQueries({ queryKey: ["kpi", "targets"] });
      toast.success(t(`kpi.targetMessages.${action}`));
    },
    onError: (err: any) => toast.error(getApiError(err)),
  });
};

export const useKpiMetricsByCode = (kpiCode?: string) =>
  useQuery({
    queryKey: ["kpi", "metrics-by-code", kpiCode],
    queryFn: async () => {
      if (!kpiCode) return [];
      const res = await apiClient.get(`/kpi/metrics-by-code/${kpiCode}`);
      return (res.data as any)?.data ?? [];
    },
    enabled: !!kpiCode,
  });

export const useDeleteKpiTarget = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiPerformanceApi.deleteTarget(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "targets"] });
      toast.success(t("kpi.targetDeleted"));
    },
    onError: () => toast.error(t("kpi.targetDeleteFailed")),
  });
};

export const useKpiPerformances = (params?: {
  kpi_code?: string;
  year?: number;
  quarter?: number;
  status?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ["kpi", "performance", params],
    queryFn: () => kpiPerformanceApi.listPerformance(params),
  });

export const useKpiPerformance = (id: string) =>
  useQuery({
    queryKey: ["kpi", "performance", id],
    queryFn: () => kpiPerformanceApi.getPerformance(id),
    enabled: !!id,
  });

export const useKpiAvailableTransitions = (id: string) =>
  useQuery({
    queryKey: ["kpi", "performance", id, "transitions"],
    queryFn: () => kpiPerformanceApi.getAvailableTransitions(id),
    enabled: !!id,
  });

export const useKpiPerformanceHistory = (id: string) =>
  useQuery({
    queryKey: ["kpi", "performance", id, "history"],
    queryFn: () => kpiPerformanceApi.getPerformanceHistory(id),
    enabled: !!id,
  });

export const useSubmitPerformance = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: KpiPerformanceRequest) =>
      kpiPerformanceApi.submitPerformance(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance"] });
      toast.success(t("kpi.performanceSubmitted"));
    },
    onError: () => toast.error(t("kpi.performanceSubmitFailed")),
  });
};

export const useUpdatePerformance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiPerformanceApi.updatePerformance(id, data),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance"] });
      qc.invalidateQueries({ queryKey: ["kpi", "performance", id] });
      toast.success("Performance entry updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeletePerformance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiPerformanceApi.deletePerformance(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance"] });
      toast.success("Performance entry deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const usePerformanceEvidence = (performanceId?: string) =>
  useQuery({
    queryKey: ["kpi", "performance", performanceId, "evidence"],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listPerformanceEvidence(
        performanceId!,
      );
      return res.data ?? [];
    },
    enabled: !!performanceId,
  });

export const useCreatePerformanceEvidence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiPerformanceApi.createPerformanceEvidence(id, data),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "performance", id, "evidence"],
      });
      toast.success("Evidence added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeletePerformanceEvidence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, evidenceId }: { id: string; evidenceId: string }) =>
      kpiPerformanceApi.deletePerformanceEvidence(id, evidenceId),
    onSuccess: (_res, { id }) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "performance", id, "evidence"],
      });
      toast.success("Evidence removed");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useTransitionPerformance = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: ({
      id,
      transitionId,
      comment,
    }: {
      id: string;
      transitionId: string;
      comment?: string;
    }) => kpiPerformanceApi.transitionPerformance(id, transitionId, comment),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance"] });
      toast.success(t("kpi.performanceTransitioned"));
    },
    onError: () => toast.error(t("kpi.performanceTransitionFailed")),
  });
};

// KPI Workflow (Draft -> Reviewed -> Approved -> Active -> Closed) —
// available-transitions list is already role-filtered server-side, so no
// client-side permission filter is needed before rendering buttons from it.
export const useKpiDictionaryAvailableTransitions = (
  type: string,
  id: string,
) =>
  useQuery({
    queryKey: ["kpi", type, id, "transitions"],
    queryFn: () => kpiDictionaryApi.getAvailableTransitions(type, id),
    enabled: !!type && !!id,
  });

export const useKpiStatusTransition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      type,
      id,
      transitionId,
      comment,
    }: {
      type: string;
      id: string;
      transitionId: string;
      comment?: string;
    }) =>
      kpiDictionaryApi.transitionKpi(type, id, {
        transition_id: transitionId,
        comment,
      }),
    onSuccess: (_res, { type, id }) => {
      qc.invalidateQueries({ queryKey: ["kpi"] });
      qc.invalidateQueries({ queryKey: ["kpi", type, id, "transitions"] });
      toast.success("KPI status updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useKpiBenchmarks = (params?: {
  kpi_code?: string;
  zone?: string;
  department_id?: string;
  year?: number;
}) =>
  useQuery({
    queryKey: ["kpi", "benchmarks", params],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listBenchmarks(params);
      return res.data ?? [];
    },
  });

export const useCreateKpiBenchmark = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => kpiPerformanceApi.createBenchmark(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "benchmarks"] });
      toast.success(t("kpi.benchmarks.created"));
    },
    onError: () => toast.error(t("kpi.benchmarks.createFailed")),
  });
};

export const useUpdateKpiBenchmark = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiPerformanceApi.updateBenchmark(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "benchmarks"] });
      toast.success(t("kpi.benchmarks.updated"));
    },
    onError: () => toast.error(t("kpi.benchmarks.updateFailed")),
  });
};

export const useDeleteKpiBenchmark = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiPerformanceApi.deleteBenchmark(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "benchmarks"] });
      toast.success(t("kpi.benchmarks.deleted"));
    },
    onError: () => toast.error(t("kpi.benchmarks.deleteFailed")),
  });
};

export const useKpiSegmentations = (params?: KpiSegmentationFilters) =>
  useQuery({
    queryKey: ["kpi", "segmentation", "list", params],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listSegmentation(params);
      return res.data ?? [];
    },
  });

// Segments grouped per split (KPI + metric + quarter + dimension), each with
// the metric Actual, allocated total and status — list and stacked graph.
export const useKpiSegmentGroups = (params?: KpiSegmentationFilters) =>
  useQuery({
    queryKey: ["kpi", "segmentation", "groups", params],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listSegmentationGroups(params);
      // SEG-CHART: paged; was `return res.data ?? [];`
      return {
        items: res.data ?? [],
        page: res.page ?? 1,
        totalPages: Math.max(
          1,
          Math.ceil((res.total_items ?? 0) / (res.limit || 20)),
        ),
        totalItems: res.total_items ?? 0,
      };
    },
    placeholderData: (prev) => prev, // SEG-CHART: keep the page while the next loads
  });

// One split, for the Add/Edit Segment dialog (read-only metric Actual).
export const useKpiSegmentSplit = (key?: Partial<KpiSegmentSplitKey>) => {
  const ready =
    !!key?.kpi_code &&
    !!key?.kpi_type &&
    !!key?.metric_id &&
    !!key?.year &&
    !!key?.period_code && // SEG-PERIOD (was key.quarter)
    !!key?.dimension_name;
  return useQuery({
    queryKey: ["kpi", "segmentation", "split", key],
    queryFn: async () => {
      const res = await kpiPerformanceApi.getSegmentationSplit(
        key as KpiSegmentSplitKey,
      );
      return res.data ?? null;
    },
    enabled: ready,
    retry: false,
  });
};

// segmentApiError is the server's message for a failed segmentation call
// (e.g. "… over the metric Actual — cannot save").
export const segmentApiError = (err: unknown, fallback: string): string => {
  const e = err as { response?: { data?: { error?: string } } };
  return e.response?.data?.error || fallback;
};

export const useSaveKpiSegmentSplit = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: KpiSegmentSplitRequest) =>
      kpiPerformanceApi.saveSegmentationSplit(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation"] });
      qc.invalidateQueries({ queryKey: ["kpi", "dashboard"] });
      toast.success(t("kpi.segmentation.saved"));
    },
    onError: (err) =>
      toast.error(segmentApiError(err, t("kpi.segmentation.saveFailed"))),
  });
};

export const useCreateKpiSegmentation = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (data: KpiSegmentationRequest) =>
      kpiPerformanceApi.createSegmentation(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation"] });
      qc.invalidateQueries({ queryKey: ["kpi", "dashboard"] });
      toast.success(t("kpi.segmentation.saved"));
    },
    onError: (err) =>
      toast.error(segmentApiError(err, t("kpi.segmentation.saveFailed"))),
  });
};

export const useDeleteKpiSegmentation = () => {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (id: string) => kpiPerformanceApi.deleteSegmentation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "segmentation"] });
      qc.invalidateQueries({ queryKey: ["kpi", "dashboard"] });
      toast.success(t("kpi.segmentation.deleted"));
    },
    onError: (err) =>
      toast.error(segmentApiError(err, t("kpi.segmentation.deleteFailed"))),
  });
};

export const usePerformanceBands = () =>
  useQuery({
    queryKey: ["kpi", "performance-bands"],
    queryFn: async () => {
      const res = await kpiPerformanceBandApi.listBands();
      return res.data ?? [];
    },
  });

export const useEffectivePerformanceBand = (kpiCode?: string) =>
  useQuery({
    queryKey: ["kpi", "performance-bands", "effective", kpiCode],
    queryFn: async () => {
      const res = await kpiPerformanceBandApi.getEffectiveBand(kpiCode);
      return res.data ?? { green_min: 80, amber_min: 60 };
    },
  });

export const useUpsertPerformanceBand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => kpiPerformanceBandApi.upsertBand(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance-bands"] });
      toast.success("Performance band saved");
    },
    onError: () => toast.error("Failed to save performance band"),
  });
};

export const useDeletePerformanceBand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => kpiPerformanceBandApi.deleteBand(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "performance-bands"] });
      toast.success("Performance band deleted");
    },
    onError: () => toast.error("Failed to delete performance band"),
  });
};

export const useCorrectiveActions = (performanceId?: string) =>
  useQuery({
    queryKey: ["kpi", "corrective-actions", performanceId],
    queryFn: async () => {
      const res = await kpiCorrectiveActionApi.listByPerformance(
        performanceId!,
      );
      return res.data ?? [];
    },
    enabled: !!performanceId,
  });

export const useCreateCorrectiveAction = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => kpiCorrectiveActionApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "corrective-actions"] });
      toast.success("Corrective action created");
    },
    onError: () => toast.error("Failed to create corrective action"),
  });
};

export const useUpdateCorrectiveActionStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      kpiCorrectiveActionApi.updateStatus(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["kpi", "corrective-actions"] });
      toast.success("Corrective action updated");
    },
    onError: () => toast.error("Failed to update corrective action"),
  });
};

// ─── Composed views (KPI Card / per-KPI Dashboard) ────────────────────────

export const useKpiCard = (type?: KPIType | string, id?: string) =>
  useQuery({
    queryKey: ["kpi", "card", type, id],
    queryFn: async () => {
      const res = await kpiComposedApi.getCard(type as KPIType, id!);
      return res.data;
    },
    enabled: !!type && !!id,
  });

export const useKpiDashboard = (params?: {
  kpi_type?: string;
  kpi?: string;
  metric_id?: string;
  year?: number;
  quarter?: number;
  month?: number;
  segment_level?: string; // SEG-PERIOD: month / quarter / half / year
  objective_id?: string;
  criteria_id?: string;
  sub_criteria_id?: string;
}) =>
  useQuery({
    queryKey: ["kpi", "dashboard", params],
    queryFn: async () => {
      const res = await kpiDashboardApi.getDashboard(params);
      return res.data;
    },
  });

export const useKpiDashboardTrends = (params?: {
  kpi_code?: string;
  year?: number;
}) =>
  useQuery({
    queryKey: ["kpi", "dashboard", "trends", params],
    queryFn: async () => {
      const res = await kpiDashboardApi.getTrends(params);
      return res.data ?? [];
    },
  });

export const useKpiSingleDashboard = (type: KPIType | string, id: string) =>
  useQuery({
    queryKey: ["kpi", "single-dashboard", type, id],
    queryFn: async () => {
      const res = await kpiComposedApi.getDashboard(type as KPIType, id);
      return res.data;
    },
    enabled: !!type && !!id,
  });

// A metric's period Actual is an aggregate across every Approved Entry in
// that period (sum-numerator/sum-denominator for ratio metrics), not any
// single Entry's own value — see kpiComposedApi.getMetricPeriodRollup.
export const useKpiMetricPeriodRollup = (
  type: KPIType | string,
  id: string,
  metricId?: string,
  year?: number,
  periodCode?: string,
) =>
  useQuery({
    queryKey: [
      "kpi",
      "metric-period-rollup",
      type,
      id,
      metricId,
      year,
      periodCode,
    ],
    queryFn: async () => {
      const res = await kpiComposedApi.getMetricPeriodRollup(
        type as KPIType,
        id,
        metricId!,
        year!,
        periodCode!,
      );
      return res.data;
    },
    enabled: !!type && !!id && !!metricId && !!year && !!periodCode,
  });

// What the Metric Card actually displays: the server resolves which period
// to show (the real current period if it has data, otherwise the most
// recent period that does), so a metric populated for a different period
// (testing next month, backfilling a past one) doesn't read as a misleading
// "No Data" purely because the calendar hasn't caught up to it yet.
export const useKpiMetricDisplayRollup = (
  type: KPIType | string,
  id: string,
  metricId?: string,
) =>
  useQuery({
    queryKey: ["kpi", "metric-display-rollup", type, id, metricId],
    queryFn: async () => {
      const res = await kpiComposedApi.getMetricDisplayRollup(
        type as KPIType,
        id,
        metricId!,
      );
      return res.data;
    },
    enabled: !!type && !!id && !!metricId,
  });

export const useKpiCompositeScore = (
  type: KPIType | string,
  id: string,
  year?: number,
  periodCode?: string,
) =>
  useQuery({
    queryKey: ["kpi", "composite-score", type, id, year, periodCode],
    queryFn: async () => {
      const res = await kpiComposedApi.getCompositeScore(
        type as KPIType,
        id,
        year!,
        periodCode!,
      );
      return res.data;
    },
    enabled: !!type && !!id && !!year && !!periodCode,
  });

// Each metric contributes its own most-recent period with data (same
// resolution as useKpiMetricDisplayRollup) instead of requiring every metric
// to already have data for one identical shared period — so metrics on
// different cadences all show up instead of the whole composite reading "No
// Data" purely because they don't line up on the same period.
export const useKpiCompositeScoreLatest = (
  type: KPIType | string,
  id: string,
) =>
  useQuery({
    queryKey: ["kpi", "composite-score-latest", type, id],
    queryFn: async () => {
      const res = await kpiComposedApi.getCompositeScoreLatest(
        type as KPIType,
        id,
      );
      return res.data;
    },
    enabled: !!type && !!id,
  });

// Full-year Baseline/Target/Actual trend for one metric (doc Figure 1) — one
// request instead of one round trip per period.
export const useKpiMetricPeriodSeries = (
  type: KPIType | string,
  id: string,
  metricId?: string,
  year?: number,
) =>
  useQuery({
    queryKey: ["kpi", "metric-period-series", type, id, metricId, year],
    queryFn: async () => {
      const res = await kpiComposedApi.getMetricPeriodSeries(
        type as KPIType,
        id,
        metricId!,
        year!,
      );
      return res.data;
    },
    enabled: !!type && !!id && !!metricId && !!year,
  });

// The current user's per-KPI access. Refetched whenever a page mounts so
// assignment changes apply on the next page load without signing out.
export const useKpiAccess = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["kpi", "my-access"],
    queryFn: async () => (await kpiAccessApi.getMyAccess()).data,
    staleTime: 0,
  });
  const isSuperAdmin = data?.is_super_admin ?? false;
  const kpis = useMemo(() => data?.kpis ?? [], [data]);

  const can = useCallback(
    (kpiType: string, kpiId: string, action: KpiAction) =>
      isSuperAdmin ||
      kpis.some(
        (k) =>
          k.kpi_type === kpiType &&
          k.kpi_id === kpiId &&
          k.actions.includes(action),
      ),
    [isSuperAdmin, kpis],
  );
  // For records that reference their KPI by type + code (targets).
  const canByCode = useCallback(
    (kpiType: string, kpiCode: string, action: KpiAction) =>
      isSuperAdmin ||
      kpis.some(
        (k) =>
          k.kpi_type === kpiType &&
          k.kpi_code === kpiCode &&
          k.actions.includes(action),
      ),
    [isSuperAdmin, kpis],
  );
  // Whether the user may perform action on at least one KPI.
  const canOnAny = useCallback(
    (action: KpiAction) =>
      isSuperAdmin || kpis.some((k) => k.actions.includes(action)),
    [isSuperAdmin, kpis],
  );
  const collaboratorType = useCallback(
    (kpiType: string, kpiId: string) =>
      kpis.find((k) => k.kpi_type === kpiType && k.kpi_id === kpiId)
        ?.collaborator_type,
    [kpis],
  );

  return {
    isLoading,
    isSuperAdmin,
    can,
    canByCode,
    canOnAny,
    collaboratorType,
  };
};

export const useKpiCardDefinitions = (params?: {
  type?: string;
  search?: string;
}) =>
  useQuery({
    queryKey: ["kpi", "dashboard", "cards", params],
    queryFn: async () => {
      const res = await kpiDashboardApi.getKpiCardDefinitions(params);
      return res.data ?? [];
    },
  });

export const useKpiBenchmarkSummary = () =>
  useQuery({
    queryKey: ["kpi", "benchmarks", "summary"],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listBenchmarkSummary();
      return res.data ?? [];
    },
  });

export const useKpiSegmentationSummary = () =>
  useQuery({
    queryKey: ["kpi", "segmentation", "summary"],
    queryFn: async () => {
      const res = await kpiPerformanceApi.listSegmentationSummary();
      return res.data ?? [];
    },
  });

// ─── KPI Engagement: Metrics ──────────────────────────────────────────────

export const useKpiMetrics = (type: string, id: string) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "metrics"],
    queryFn: async () => {
      const res = await kpiEngagementApi.listMetrics(type, id);
      return res.data ?? [];
    },
    enabled: !!type && !!id,
  });

export const useCreateKpiMetric = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiMetricRequest) =>
      kpiEngagementApi.createMetric(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "metrics"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Metric added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUploadKpiAttachment = (type: string, id: string) => {
  return useMutation({
    mutationFn: ({
      file,
      metricId,
      evidenceType,
    }: {
      file: File;
      metricId?: string;
      evidenceType?: string;
    }) =>
      kpiEngagementApi.uploadAttachment(type, id, file, metricId, evidenceType),
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateKpiMetric = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      metricId,
      data,
    }: {
      metricId: string;
      data: KpiMetricRequest;
    }) => kpiEngagementApi.updateMetric(metricId, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "metrics"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Metric updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useKpiBaselineRevisions = (metricId: string) =>
  useQuery({
    queryKey: ["kpi", "baseline-revisions", metricId],
    queryFn: () => kpiEngagementApi.listBaselineRevisions(metricId),
    enabled: !!metricId,
  });

export const useRequestBaselineRevision = (metricId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      new_value: number;
      new_period?: string;
      reason: string;
    }) => kpiEngagementApi.requestBaselineRevision(metricId, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "baseline-revisions", metricId],
      });
      toast.success("Baseline revision submitted for approval");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useReviewBaselineRevision = (
  type: string,
  id: string,
  metricId: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      revisionId,
      decision,
      comment,
    }: {
      revisionId: string;
      decision: "approve" | "reject";
      comment?: string;
    }) =>
      kpiEngagementApi.reviewBaselineRevision(revisionId, {
        decision,
        comment,
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "baseline-revisions", metricId],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "metrics"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success(
        vars.decision === "approve"
          ? "Baseline revision approved"
          : "Baseline revision rejected",
      );
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateKpiMetricValue = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ metricId, value }: { metricId: string; value: number }) =>
      kpiEngagementApi.updateMetricValue(metricId, value),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "metrics"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Value updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiMetric = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (metricId: string) => kpiEngagementApi.deleteMetric(metricId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "metrics"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Metric deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// ─── KPI Engagement: Evidence ─────────────────────────────────────────────

export const useKpiEngagementEvidence = (type: string, id: string) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "evidence"],
    queryFn: async () => {
      const res = await kpiEngagementApi.listEvidence(type, id);
      return res.data ?? [];
    },
    enabled: !!type && !!id,
  });

export const useCreateKpiEvidence = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiEngagementEvidenceRequest) =>
      kpiEngagementApi.createEvidence(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "evidence"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Evidence added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiEvidence = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (evidenceId: string) =>
      kpiEngagementApi.deleteEvidence(evidenceId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "evidence"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Evidence deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDownloadKpiEvidence = () => {
  return useMutation({
    mutationFn: ({
      evidenceId,
      fileName,
    }: {
      evidenceId: string;
      fileName: string;
    }) => kpiEngagementApi.downloadEvidence(evidenceId, fileName),
    onError: (err) => toast.error(getApiError(err)),
  });
};

/**
 * View evidence. Previewable files (see kpiEngagementApi.fetchEvidenceForView)
 * come back as `preview`, to be shown in <EoFilePreviewFrame> (sandboxed).
 * Anything else is saved, never rendered.
 */
export const useViewKpiEvidence = () => {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<EoFilePreviewState | null>(null);

  const closePreview = useCallback(
    () =>
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return null;
      }),
    [],
  );

  const mutation = useMutation({
    mutationFn: async ({
      evidenceId,
      fileName,
    }: {
      evidenceId: string;
      fileName?: string;
    }) => {
      const view = await kpiEngagementApi.fetchEvidenceForView(evidenceId);
      const name = fileName || "evidence";
      if (!view.previewable) {
        const url = URL.createObjectURL(view.blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.info(
          t(
            "eo.file.previewNotSupported",
            "This kind of file cannot be previewed safely, so it was downloaded instead.",
          ),
        );
        return;
      }
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url: URL.createObjectURL(view.blob), name, type: view.type };
      });
    },
    onError: (err) => toast.error(getApiError(err)),
  });

  return { ...mutation, preview, closePreview };
};

// ─── KPI Engagement: Collaborators ────────────────────────────────────────

export const useKpiCollaborators = (type: string, id: string) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "collaborators"],
    queryFn: async () => {
      const res = await kpiEngagementApi.listCollaborators(type, id);
      return res.data ?? [];
    },
    enabled: !!type && !!id,
  });

export const useAddKpiCollaborator = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiCollaboratorAddRequest) =>
      kpiEngagementApi.addCollaborator(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "collaborators"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Collaborator added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useRemoveKpiCollaborator = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      kpiEngagementApi.removeCollaborator(type, id, userId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "collaborators"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Collaborator removed");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// ─── KPI Engagement: Check-ins ────────────────────────────────────────────

export const useKpiCheckIns = (
  type: string,
  id: string,
  page = 1,
  limit = 10,
) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "check-ins", page, limit],
    queryFn: () => kpiEngagementApi.listCheckIns(type, id, page, limit),
    enabled: !!type && !!id,
  });

export const useCreateKpiCheckIn = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiCheckInRequest) =>
      kpiEngagementApi.createCheckIn(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "check-ins"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Check-in added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiCheckIn = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (checkInId: string) =>
      kpiEngagementApi.deleteCheckIn(checkInId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "check-ins"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Check-in deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// ─── KPI Engagement: Comments ─────────────────────────────────────────────

export const useKpiComments = (
  type: string,
  id: string,
  page = 1,
  limit = 20,
) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "comments", page, limit],
    queryFn: () => kpiEngagementApi.listComments(type, id, page, limit),
    enabled: !!type && !!id,
  });

export const useAddKpiComment = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      kpiEngagementApi.addComment(type, id, content),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "comments"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiComment = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) =>
      kpiEngagementApi.deleteComment(commentId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "comments"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Comment deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// ─── KPI Engagement: Activity ─────────────────────────────────────────────

export const useKpiActivity = (
  type: string,
  id: string,
  page = 1,
  limit = 20,
) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "activity", page, limit],
    queryFn: () => kpiEngagementApi.listActivity(type, id, page, limit),
    enabled: !!type && !!id,
  });

// ─── KPI Engagement: Entries ─────────────────────────────────────────────

export const useKpiEntries = (type: string, id: string, metricId?: string) =>
  useQuery({
    queryKey: ["kpi", "engagement", type, id, "entries", metricId],
    queryFn: async () => {
      const res = await kpiEngagementApi.listEntries(type, id, metricId);
      return res.data ?? [];
    },
    enabled: !!type && !!id,
  });

export const useKpiAllEntries = (params?: {
  kpi_code?: string;
  metric_name?: string;
  reporting_year?: number;
  period_code?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) =>
  useQuery({
    queryKey: ["kpi", "entries", "all", params],
    queryFn: async () => {
      const res = await kpiEngagementApi.listAllEntries(params);
      return res;
    },
  });

export const useCreateKpiEntry = (type: string, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiEntryRequest) =>
      kpiEngagementApi.createEntry(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "entries"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", "all"] });
      toast.success("Entry added");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// Starts an adjustment/reversal of an approved entry — a new draft entry
// that still has to be submitted and approved. Like useUpdateKpiEntry, the
// entry's own kpi_type/kpi_id scope the cache invalidation.
export const useCreateKpiEntryCorrection = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      entry,
      data,
    }: {
      entry: KpiEntry;
      data: KpiEntryCorrectionRequest;
    }) => kpiEngagementApi.createEntryCorrection(entry.id, data),
    onSuccess: (_res, { entry, data }) => {
      qc.invalidateQueries({
        queryKey: [
          "kpi",
          "engagement",
          entry.kpi_type,
          entry.kpi_id,
          "entries",
        ],
      });
      qc.invalidateQueries({
        queryKey: [
          "kpi",
          "engagement",
          entry.kpi_type,
          entry.kpi_id,
          "activity",
        ],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", "all"] });
      toast.success(
        data.correction_type === "reversal"
          ? "Reversal created as a draft — submit it for approval"
          : "Adjustment created as a draft — submit it for approval",
      );
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// Not scoped to a single (type, id) pair — used both from KPI-scoped views
// (ViewEntriesModal, which knows kpiType/kpiId) and the cross-KPI
// KpiEntriesPage, where each row's entry carries its own kpi_type/kpi_id.
export const useUpdateKpiEntry = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      type,
      id,
      entryId,
      data,
    }: {
      type: string;
      id: string;
      entryId: string;
      data: KpiEntryUpdateRequest;
    }) => kpiEngagementApi.updateEntry(type, id, entryId, data),
    onSuccess: (_res, { type, id }) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "entries"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", "all"] });
      toast.success("Entry updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiEntry = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      type,
      id,
      entryId,
    }: {
      type: string;
      id: string;
      entryId: string;
    }) => kpiEngagementApi.deleteEntry(type, id, entryId),
    onSuccess: (_res, { type, id }) => {
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "entries"],
      });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", "all"] });
      toast.success("Entry deleted");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useKpiAvailableEntryTransitions = (entryId: string) =>
  useQuery({
    queryKey: ["kpi", "entries", entryId, "transitions"],
    queryFn: () => kpiEngagementApi.getAvailableEntryTransitions(entryId),
    enabled: !!entryId,
  });

export const useKpiEntryHistory = (entryId: string) =>
  useQuery({
    queryKey: ["kpi", "entries", entryId, "history"],
    queryFn: () => kpiEngagementApi.getEntryHistory(entryId),
    enabled: !!entryId,
  });

// entryId alone doesn't tell us which (type, id) engagement scope the entry
// belongs to, so on success we invalidate every KPI-engagement entries list
// (predicate match) plus the cross-KPI "all entries" list and this entry's
// own transitions/history — cheap over-invalidation beats a stale UI.
export const useTransitionKpiEntry = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      entryId,
      transitionId,
      comment,
    }: {
      entryId: string;
      transitionId: string;
      comment?: string;
    }) => kpiEngagementApi.transitionEntry(entryId, transitionId, comment),
    onSuccess: (_res, { entryId }) => {
      qc.invalidateQueries({
        predicate: (query) => {
          const key = query.queryKey as unknown[];
          // Also invalidate the metrics list ("metrics", not just "entries")
          // — approving an entry pushes its actual value onto the metric's
          // current_value on the backend, but the Metric Card's Baseline/
          // Current/Target tiles read from this separate cached query, so
          // without this they kept showing the stale pre-approval value
          // even though the Achievement bar (sourced from entries) updated.
          if (
            key[0] === "kpi" &&
            key[1] === "engagement" &&
            (key[4] === "entries" || key[4] === "metrics")
          ) {
            return true;
          }
          // The period-rollup/composite-score/period-series endpoints
          // aggregate approved Entries server-side — approving or rejecting
          // one changes their result too, but they live under different
          // query-key roots than the "engagement" shape checked above, so
          // they need their own match here or the Metric Card / dashboard
          // silently keep showing the pre-approval "No Data" they cached
          // before this entry was approved.
          return (
            key[0] === "kpi" &&
            (key[1] === "metric-period-rollup" ||
              key[1] === "metric-display-rollup" ||
              key[1] === "composite-score" ||
              key[1] === "composite-score-latest" ||
              key[1] === "metric-period-series")
          );
        },
      });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", "all"] });
      qc.invalidateQueries({ queryKey: ["kpi", "entries", entryId] });
      toast.success("Entry transitioned");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

// ── Collaborator Assignment Hooks ─────────────────────────────────────────

export const useKpiCollaboratorAssignments = (
  type: string,
  id: string,
  params?: { active?: string; collaborator_type?: string },
) =>
  useQuery({
    queryKey: ["kpi", "collaborator-assignments", type, id, params],
    queryFn: async () => {
      const res = await kpiEngagementApi.listCollaboratorAssignments(
        type,
        id,
        params,
      );
      return res.data ?? [];
    },
    enabled: !!type && !!id,
  });

export const useCreateKpiCollaboratorAssignment = (
  type: string,
  id: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: KpiCollaboratorAssignmentRequest) =>
      kpiEngagementApi.createCollaboratorAssignment(type, id, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "collaborator-assignments", type, id],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "my-access"] });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Collaborator assigned");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useUpdateKpiCollaboratorAssignment = (
  type: string,
  id: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      data,
    }: {
      assignmentId: string;
      data: KpiCollaboratorAssignmentRequest;
    }) => kpiEngagementApi.updateCollaboratorAssignment(assignmentId, data),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "collaborator-assignments", type, id],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "my-access"] });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Collaborator assignment updated");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useDeleteKpiCollaboratorAssignment = (
  type: string,
  id: string,
) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) =>
      kpiEngagementApi.deleteCollaboratorAssignment(assignmentId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["kpi", "collaborator-assignments", type, id],
      });
      qc.invalidateQueries({ queryKey: ["kpi", "my-access"] });
      qc.invalidateQueries({
        queryKey: ["kpi", "engagement", type, id, "activity"],
      });
      toast.success("Collaborator assignment removed");
    },
    onError: (err) => toast.error(getApiError(err)),
  });
};

export const useKpiCollaboratorPermissionMatrix = () =>
  useQuery({
    queryKey: ["kpi", "collaborator-permission-matrix"],
    queryFn: async () => {
      const res = await kpiEngagementApi.getCollaboratorPermissionMatrix();
      return res.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
