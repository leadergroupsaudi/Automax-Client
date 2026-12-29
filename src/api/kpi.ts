import apiClient from "./client";
import { EO_PREVIEWABLE_TYPES, baseMimeType } from "../hooks/useEoRecords";
import type { ApiResponse } from "../types";
import type {
  MyKpiAccess,
  Pillar,
  PillarRequest,
  Enabler,
  EnablerRequest,
  OperationalObjective,
  OperationalObjectiveRequest,
  Process,
  ProcessRequest,
  Initiative,
  InitiativeRequest,
  Domain,
  AwardKpiMeasure,
  AwardKpiMeasureRequest,
  DomainRequest,
  AwardCriterion,
  AwardCriterionRequest,
  AwardSubCriterion,
  AwardSubCriterionRequest,
  KpiDataSource,
  KpiDataSourceRequest,
  KpiSegmentationDimension,
  KpiSegmentationDimensionRequest,
  KpiOrganization,
  KpiOrganizationRequest,
  KpiSegmentationAxis,
  KpiAdministrativeUnit,
  KPIType,
  StrategicKPI,
  StrategicKPIRequest,
  OperationalKPI,
  OperationalKPIRequest,
  AwardKPI,
  RelatedKpi,
  AwardKPIRequest,
  KpiTarget,
  KpiAnnualTargetRequest,
  KpiPerformance,
  KpiPerformanceRequest,
  KpiBenchmark,
  KpiBenchmarkRequest,
  KpiSegmentation,
  KpiSegmentationRequest,
  KpiSegmentGroup,
  KpiSegmentSplitKey,
  KpiSegmentSplitRequest,
  PerformanceBand,
  PerformanceBandRequest,
  EnhancedKpiDashboardData,
  PerformanceTrend,
  KpiCardDef,
  PaginatedResponse,
  WorkflowTransitionBrief,
  KpiWorkflowAction,
  KpiCorrectiveAction,
  KpiCorrectiveActionRequest,
  KpiCorrectiveActionStatusRequest,
  KpiPerformanceUpdateRequest,
  KpiPerformanceEvidence,
  KpiPerformanceEvidenceRequest,
  KpiMetric,
  KpiMetricRequest,
  KpiBaselineRevision,
  KpiEntryCorrectionRequest,
  KpiAttachmentUploadResult,
  KpiEngagementEvidence,
  KpiEngagementEvidenceRequest,
  KpiCollaborator,
  KpiCollaboratorAddRequest,
  KpiCheckIn,
  KpiCheckInRequest,
  KpiComment,
  KpiActivity,
  KpiListResponse,
  KpiEntry,
  KpiEntryRequest,
  KpiEntryUpdateRequest,
  KpiEntryEvidence,
  KpiCollaboratorAssignment,
  KpiCollaboratorAssignmentRequest,
  CollaboratorPermissionMatrix,
  KpiCardResponse,
  KpiSingleDashboardResponse,
  KpiAnnualRollupRow,
  KpiMetricPeriodRollup,
  KpiCompositeScoreResult,
  KpiMetricPeriodSeries,
  KpiDocumentaAnchor,
  KpiDocumentaAnchorParams,
  KpiDocumentaFolder,
  KpiImportOptions,
  KpiImportResult,
} from "../types/kpi";

// KPI Evidence Folder Configuration — resolve/browse/create Documenta
// folders scoped to a KPI's own taxonomy (Strategic/Operational: Pillar;
// Award: Criterion -> Sub-Criterion). Taxonomy-parameterized, not
// KPI-id-parameterized, so it works from the create form before a KPI is
// ever saved.
export const kpiDocumentaApi = {
  resolveAnchor: async (
    params: KpiDocumentaAnchorParams,
  ): Promise<ApiResponse<KpiDocumentaAnchor>> => {
    const res = await apiClient.get(`/kpi/documenta/anchor`, { params });
    return res.data;
  },
  listFolders: async (
    anchorId: string,
    parentId?: string,
  ): Promise<ApiResponse<{ folders: KpiDocumentaFolder[] }>> => {
    const res = await apiClient.get(`/kpi/documenta/folders`, {
      params: { anchor_id: anchorId, parent_id: parentId },
    });
    return res.data;
  },
  createFolder: async (
    anchorId: string,
    parentId: string | undefined,
    name: string,
  ): Promise<ApiResponse<KpiDocumentaFolder>> => {
    const res = await apiClient.post(`/kpi/documenta/folders`, {
      anchor_id: anchorId,
      parent_id: parentId,
      name,
    });
    return res.data;
  },
  getFolderInfo: async (
    folderId: string,
  ): Promise<ApiResponse<KpiDocumentaFolder>> => {
    const res = await apiClient.get(`/kpi/documenta/folders/${folderId}`);
    return res.data;
  },
};

export const kpiMasterDataApi = {
  listPillars: async (): Promise<ApiResponse<Pillar[]>> => {
    const res = await apiClient.get("/kpi/pillars");
    return res.data;
  },
  createPillar: async (data: PillarRequest): Promise<ApiResponse<Pillar>> => {
    const res = await apiClient.post("/kpi/pillars", data);
    return res.data;
  },
  updatePillar: async (
    id: string,
    data: Partial<PillarRequest>,
  ): Promise<ApiResponse<Pillar>> => {
    const res = await apiClient.put(`/kpi/pillars/${id}`, data);
    return res.data;
  },
  deletePillar: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/pillars/${id}`);
    return res.data;
  },

  listEnablers: async (): Promise<ApiResponse<Enabler[]>> => {
    const res = await apiClient.get("/kpi/enablers");
    return res.data;
  },
  createEnabler: async (
    data: EnablerRequest,
  ): Promise<ApiResponse<Enabler>> => {
    const res = await apiClient.post("/kpi/enablers", data);
    return res.data;
  },
  updateEnabler: async (
    id: string,
    data: Partial<EnablerRequest>,
  ): Promise<ApiResponse<Enabler>> => {
    const res = await apiClient.put(`/kpi/enablers/${id}`, data);
    return res.data;
  },
  deleteEnabler: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/enablers/${id}`);
    return res.data;
  },

  listOperationalObjectives: async (): Promise<
    ApiResponse<OperationalObjective[]>
  > => {
    const res = await apiClient.get("/kpi/operational-objectives");
    return res.data;
  },
  createOperationalObjective: async (
    data: OperationalObjectiveRequest,
  ): Promise<ApiResponse<OperationalObjective>> => {
    const res = await apiClient.post("/kpi/operational-objectives", data);
    return res.data;
  },
  updateOperationalObjective: async (
    id: string,
    data: Partial<OperationalObjectiveRequest>,
  ): Promise<ApiResponse<OperationalObjective>> => {
    const res = await apiClient.put(`/kpi/operational-objectives/${id}`, data);
    return res.data;
  },
  deleteOperationalObjective: async (
    id: string,
  ): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/operational-objectives/${id}`);
    return res.data;
  },
  listKpisForOperationalObjective: async (
    id: string,
  ): Promise<ApiResponse<RelatedKpi[]>> => {
    const res = await apiClient.get(`/kpi/operational-objectives/${id}/kpis`);
    return res.data;
  },
  listCollaboratorsForOperationalObjective: async (
    id: string,
  ): Promise<ApiResponse<KpiCollaboratorAssignment[]>> => {
    const res = await apiClient.get(
      `/kpi/operational-objectives/${id}/collaborators`,
    );
    return res.data;
  },
  listEvidenceForOperationalObjective: async (
    id: string,
  ): Promise<ApiResponse<KpiEngagementEvidence[]>> => {
    const res = await apiClient.get(
      `/kpi/operational-objectives/${id}/evidence`,
    );
    return res.data;
  },

  listProcesses: async (): Promise<ApiResponse<Process[]>> => {
    const res = await apiClient.get("/kpi/processes");
    return res.data;
  },
  createProcess: async (
    data: ProcessRequest,
  ): Promise<ApiResponse<Process>> => {
    const res = await apiClient.post("/kpi/processes", data);
    return res.data;
  },
  updateProcess: async (
    id: string,
    data: Partial<ProcessRequest>,
  ): Promise<ApiResponse<Process>> => {
    const res = await apiClient.put(`/kpi/processes/${id}`, data);
    return res.data;
  },
  deleteProcess: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/processes/${id}`);
    return res.data;
  },
  listKpisForProcess: async (
    id: string,
  ): Promise<ApiResponse<RelatedKpi[]>> => {
    const res = await apiClient.get(`/kpi/processes/${id}/kpis`);
    return res.data;
  },
  listCollaboratorsForProcess: async (
    id: string,
  ): Promise<ApiResponse<KpiCollaboratorAssignment[]>> => {
    const res = await apiClient.get(`/kpi/processes/${id}/collaborators`);
    return res.data;
  },
  listEvidenceForProcess: async (
    id: string,
  ): Promise<ApiResponse<KpiEngagementEvidence[]>> => {
    const res = await apiClient.get(`/kpi/processes/${id}/evidence`);
    return res.data;
  },

  listInitiatives: async (): Promise<ApiResponse<Initiative[]>> => {
    const res = await apiClient.get("/kpi/initiatives");
    return res.data;
  },
  createInitiative: async (
    data: InitiativeRequest,
  ): Promise<ApiResponse<Initiative>> => {
    const res = await apiClient.post("/kpi/initiatives", data);
    return res.data;
  },
  updateInitiative: async (
    id: string,
    data: Partial<InitiativeRequest>,
  ): Promise<ApiResponse<Initiative>> => {
    const res = await apiClient.put(`/kpi/initiatives/${id}`, data);
    return res.data;
  },
  deleteInitiative: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/initiatives/${id}`);
    return res.data;
  },

  listDomains: async (): Promise<ApiResponse<Domain[]>> => {
    const res = await apiClient.get("/kpi/domains");
    return res.data;
  },
  createDomain: async (data: DomainRequest): Promise<ApiResponse<Domain>> => {
    const res = await apiClient.post("/kpi/domains", data);
    return res.data;
  },
  updateDomain: async (
    id: string,
    data: Partial<DomainRequest>,
  ): Promise<ApiResponse<Domain>> => {
    const res = await apiClient.put(`/kpi/domains/${id}`, data);
    return res.data;
  },
  deleteDomain: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/domains/${id}`);
    return res.data;
  },

  listAwardKpiMeasures: async (): Promise<ApiResponse<AwardKpiMeasure[]>> => {
    const res = await apiClient.get("/kpi/award-kpi-measures");
    return res.data;
  },
  createAwardKpiMeasure: async (
    data: AwardKpiMeasureRequest,
  ): Promise<ApiResponse<AwardKpiMeasure>> => {
    const res = await apiClient.post("/kpi/award-kpi-measures", data);
    return res.data;
  },
  updateAwardKpiMeasure: async (
    id: string,
    data: Partial<AwardKpiMeasureRequest>,
  ): Promise<ApiResponse<AwardKpiMeasure>> => {
    const res = await apiClient.put(`/kpi/award-kpi-measures/${id}`, data);
    return res.data;
  },
  deleteAwardKpiMeasure: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/award-kpi-measures/${id}`);
    return res.data;
  },

  listAwardCriteria: async (): Promise<ApiResponse<AwardCriterion[]>> => {
    const res = await apiClient.get("/kpi/award-criteria");
    return res.data;
  },
  createAwardCriterion: async (
    data: AwardCriterionRequest,
  ): Promise<ApiResponse<AwardCriterion>> => {
    const res = await apiClient.post("/kpi/award-criteria", data);
    return res.data;
  },
  updateAwardCriterion: async (
    id: string,
    data: Partial<AwardCriterionRequest>,
  ): Promise<ApiResponse<AwardCriterion>> => {
    const res = await apiClient.put(`/kpi/award-criteria/${id}`, data);
    return res.data;
  },
  deleteAwardCriterion: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/award-criteria/${id}`);
    return res.data;
  },
  listKpisForAwardCriterion: async (
    id: string,
  ): Promise<ApiResponse<RelatedKpi[]>> => {
    const res = await apiClient.get(`/kpi/award-criteria/${id}/kpis`);
    return res.data;
  },
  listCollaboratorsForAwardCriterion: async (
    id: string,
  ): Promise<ApiResponse<KpiCollaboratorAssignment[]>> => {
    const res = await apiClient.get(`/kpi/award-criteria/${id}/collaborators`);
    return res.data;
  },
  listEvidenceForAwardCriterion: async (
    id: string,
  ): Promise<ApiResponse<KpiEngagementEvidence[]>> => {
    const res = await apiClient.get(`/kpi/award-criteria/${id}/evidence`);
    return res.data;
  },

  listAwardSubCriteria: async (
    criterionId?: string,
  ): Promise<ApiResponse<AwardSubCriterion[]>> => {
    const url = criterionId
      ? `/kpi/award-criteria/${criterionId}/sub-criteria`
      : "/kpi/award-sub-criteria";
    const res = await apiClient.get(url);
    return res.data;
  },
  createAwardSubCriterion: async (
    data: AwardSubCriterionRequest,
  ): Promise<ApiResponse<AwardSubCriterion>> => {
    const res = await apiClient.post(
      `/kpi/award-criteria/${data.award_criterion_id}/sub-criteria`,
      data,
    );
    return res.data;
  },
  updateAwardSubCriterion: async (
    id: string,
    data: Partial<AwardSubCriterionRequest>,
  ): Promise<ApiResponse<AwardSubCriterion>> => {
    const res = await apiClient.put(`/kpi/award-sub-criteria/${id}`, data);
    return res.data;
  },
  deleteAwardSubCriterion: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/award-sub-criteria/${id}`);
    return res.data;
  },
  listKpisForAwardSubCriterion: async (
    id: string,
  ): Promise<ApiResponse<RelatedKpi[]>> => {
    const res = await apiClient.get(`/kpi/award-sub-criteria/${id}/kpis`);
    return res.data;
  },
  listCollaboratorsForAwardSubCriterion: async (
    id: string,
  ): Promise<ApiResponse<KpiCollaboratorAssignment[]>> => {
    const res = await apiClient.get(
      `/kpi/award-sub-criteria/${id}/collaborators`,
    );
    return res.data;
  },
  listEvidenceForAwardSubCriterion: async (
    id: string,
  ): Promise<ApiResponse<KpiEngagementEvidence[]>> => {
    const res = await apiClient.get(`/kpi/award-sub-criteria/${id}/evidence`);
    return res.data;
  },

  listDataSources: async (): Promise<ApiResponse<KpiDataSource[]>> => {
    const res = await apiClient.get("/kpi/data-sources");
    return res.data;
  },
  createDataSource: async (
    data: KpiDataSourceRequest,
  ): Promise<ApiResponse<KpiDataSource>> => {
    const res = await apiClient.post("/kpi/data-sources", data);
    return res.data;
  },
  updateDataSource: async (
    id: string,
    data: Partial<KpiDataSourceRequest>,
  ): Promise<ApiResponse<KpiDataSource>> => {
    const res = await apiClient.put(`/kpi/data-sources/${id}`, data);
    return res.data;
  },
  deleteDataSource: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/data-sources/${id}`);
    return res.data;
  },

  listSegmentationDimensions: async (): Promise<
    ApiResponse<KpiSegmentationDimension[]>
  > => {
    const res = await apiClient.get("/kpi/segmentation-dimensions");
    return res.data;
  },
  createSegmentationDimension: async (
    data: KpiSegmentationDimensionRequest,
  ): Promise<ApiResponse<KpiSegmentationDimension>> => {
    const res = await apiClient.post("/kpi/segmentation-dimensions", data);
    return res.data;
  },
  updateSegmentationDimension: async (
    id: string,
    data: Partial<KpiSegmentationDimensionRequest>,
  ): Promise<ApiResponse<KpiSegmentationDimension>> => {
    const res = await apiClient.put(`/kpi/segmentation-dimensions/${id}`, data);
    return res.data;
  },
  deleteSegmentationDimension: async (
    id: string,
  ): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/segmentation-dimensions/${id}`);
    return res.data;
  },

  listOrganizations: async (): Promise<ApiResponse<KpiOrganization[]>> => {
    const res = await apiClient.get("/kpi/organizations");
    return res.data;
  },
  createOrganization: async (
    data: KpiOrganizationRequest,
  ): Promise<ApiResponse<KpiOrganization>> => {
    const res = await apiClient.post("/kpi/organizations", data);
    return res.data;
  },
  updateOrganization: async (
    id: string,
    data: Partial<KpiOrganizationRequest>,
  ): Promise<ApiResponse<KpiOrganization>> => {
    const res = await apiClient.put(`/kpi/organizations/${id}`, data);
    return res.data;
  },
  deleteOrganization: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/organizations/${id}`);
    return res.data;
  },

  listSegmentationAxes: async (
    kpiType: KPIType,
    kpiId: string,
  ): Promise<ApiResponse<KpiSegmentationAxis[]>> => {
    const res = await apiClient.get(
      `/kpi/${kpiType}/${kpiId}/segmentation-axes`,
    );
    return res.data;
  },
  addSegmentationAxis: async (
    kpiType: KPIType,
    kpiId: string,
    dimensionId: string,
  ): Promise<ApiResponse<KpiSegmentationAxis>> => {
    const res = await apiClient.post(
      `/kpi/${kpiType}/${kpiId}/segmentation-axes`,
      { dimension_id: dimensionId },
    );
    return res.data;
  },
  deleteSegmentationAxis: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/segmentation-axes/${id}`);
    return res.data;
  },

  listAdministrativeUnits: async (
    kpiType: KPIType,
    kpiId: string,
  ): Promise<ApiResponse<KpiAdministrativeUnit[]>> => {
    const res = await apiClient.get(
      `/kpi/${kpiType}/${kpiId}/administrative-units`,
    );
    return res.data;
  },
  addAdministrativeUnit: async (
    kpiType: KPIType,
    kpiId: string,
    departmentId: string,
  ): Promise<ApiResponse<KpiAdministrativeUnit>> => {
    const res = await apiClient.post(
      `/kpi/${kpiType}/${kpiId}/administrative-units`,
      { department_id: departmentId },
    );
    return res.data;
  },
  deleteAdministrativeUnit: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/administrative-units/${id}`);
    return res.data;
  },
};

export const kpiDictionaryApi = {
  listStrategic: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    goal_id?: string;
  }): Promise<PaginatedResponse<StrategicKPI>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", String(params.page));
    if (params?.limit) searchParams.append("limit", String(params.limit));
    if (params?.search) searchParams.append("search", params.search);
    if (params?.goal_id) searchParams.append("goal_id", params.goal_id);
    const res = await apiClient.get(
      `/kpi/strategic?${searchParams.toString()}`,
    );
    return res.data;
  },
  getStrategic: async (id: string): Promise<ApiResponse<StrategicKPI>> => {
    const res = await apiClient.get(`/kpi/strategic/${id}`);
    return res.data;
  },
  createStrategic: async (
    data: StrategicKPIRequest,
  ): Promise<ApiResponse<StrategicKPI>> => {
    const res = await apiClient.post("/kpi/strategic", data);
    return res.data;
  },
  updateStrategic: async (
    id: string,
    data: Partial<StrategicKPIRequest>,
  ): Promise<ApiResponse<StrategicKPI>> => {
    const res = await apiClient.put(`/kpi/strategic/${id}`, data);
    return res.data;
  },
  deleteStrategic: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/strategic/${id}`);
    return res.data;
  },

  listOperational: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<PaginatedResponse<OperationalKPI>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", String(params.page));
    if (params?.limit) searchParams.append("limit", String(params.limit));
    if (params?.search) searchParams.append("search", params.search);
    const res = await apiClient.get(
      `/kpi/operational?${searchParams.toString()}`,
    );
    return res.data;
  },
  createOperational: async (
    data: OperationalKPIRequest,
  ): Promise<ApiResponse<OperationalKPI>> => {
    const res = await apiClient.post("/kpi/operational", data);
    return res.data;
  },
  getOperational: async (id: string): Promise<ApiResponse<OperationalKPI>> => {
    const res = await apiClient.get(`/kpi/operational/${id}`);
    return res.data;
  },
  updateOperational: async (
    id: string,
    data: Partial<OperationalKPIRequest>,
  ): Promise<ApiResponse<OperationalKPI>> => {
    const res = await apiClient.put(`/kpi/operational/${id}`, data);
    return res.data;
  },
  deleteOperational: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/operational/${id}`);
    return res.data;
  },

  listAward: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AwardKPI>> => {
    const searchParams = new URLSearchParams();
    if (params?.page) searchParams.append("page", String(params.page));
    if (params?.limit) searchParams.append("limit", String(params.limit));
    const res = await apiClient.get(`/kpi/award?${searchParams.toString()}`);
    return res.data;
  },
  createAward: async (
    data: AwardKPIRequest,
  ): Promise<ApiResponse<AwardKPI>> => {
    const res = await apiClient.post("/kpi/award", data);
    return res.data;
  },
  getAward: async (id: string): Promise<ApiResponse<AwardKPI>> => {
    const res = await apiClient.get(`/kpi/award/${id}`);
    return res.data;
  },
  updateAward: async (
    id: string,
    data: Partial<AwardKPIRequest>,
  ): Promise<ApiResponse<AwardKPI>> => {
    const res = await apiClient.put(`/kpi/award/${id}`, data);
    return res.data;
  },
  deleteAward: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/award/${id}`);
    return res.data;
  },
  // KPI Workflow (Draft -> Reviewed -> Approved -> Active -> Closed),
  // auto-assigned to every KPI at creation — see kpi_dictionary_workflow_service.go.
  getAvailableTransitions: async (
    type: string,
    id: string,
  ): Promise<ApiResponse<WorkflowTransitionBrief[]>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/transitions`);
    return res.data;
  },
  transitionKpi: async (
    type: string,
    id: string,
    data: { transition_id: string; comment?: string },
  ): Promise<ApiResponse<{ activation_status: string }>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/transition`, data);
    return res.data;
  },
};

export const kpiPerformanceApi = {
  listTargets: async (params?: {
    kpi_code?: string;
    year?: number;
    metric_id?: string;
    period_code?: string;
    target_status?: string;
  }): Promise<ApiResponse<KpiTarget[]>> => {
    const searchParams = new URLSearchParams();
    if (params?.kpi_code) searchParams.append("kpi_code", params.kpi_code);
    if (params?.year) searchParams.append("year", String(params.year));
    if (params?.metric_id) searchParams.append("metric_id", params.metric_id);
    if (params?.period_code)
      searchParams.append("period_code", params.period_code);
    if (params?.target_status)
      searchParams.append("target_status", params.target_status);
    const res = await apiClient.get(`/kpi/targets?${searchParams.toString()}`);
    return res.data;
  },
  setTarget: async (
    data: KpiAnnualTargetRequest,
  ): Promise<ApiResponse<KpiTarget>> => {
    const res = await apiClient.post("/kpi/targets", data);
    return res.data;
  },
  updateTarget: async (
    id: string,
    data: KpiAnnualTargetRequest,
  ): Promise<ApiResponse<KpiTarget>> => {
    const res = await apiClient.put(`/kpi/targets/${id}`, data);
    return res.data;
  },
  deleteTarget: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/targets/${id}`);
    return res.data;
  },
  transitionTarget: async (
    id: string,
    action: "approve" | "reject" | "return",
  ): Promise<ApiResponse<KpiTarget>> => {
    const res = await apiClient.post(`/kpi/targets/${id}/transition`, {
      action,
    });
    return res.data;
  },

  listPerformance: async (params?: {
    kpi_code?: string;
    year?: number;
    quarter?: number;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<KpiPerformance>> => {
    const searchParams = new URLSearchParams();
    if (params?.kpi_code) searchParams.append("kpi_code", params.kpi_code);
    if (params?.year) searchParams.append("year", String(params.year));
    if (params?.quarter) searchParams.append("quarter", String(params.quarter));
    if (params?.status) searchParams.append("status", params.status);
    if (params?.page) searchParams.append("page", String(params.page));
    if (params?.limit) searchParams.append("limit", String(params.limit));
    const res = await apiClient.get(
      `/kpi/performance?${searchParams.toString()}`,
    );
    return res.data;
  },
  submitPerformance: async (
    data: KpiPerformanceRequest,
  ): Promise<ApiResponse<KpiPerformance>> => {
    const res = await apiClient.post("/kpi/performance", data);
    return res.data;
  },
  getPerformance: async (id: string): Promise<ApiResponse<KpiPerformance>> => {
    const res = await apiClient.get(`/kpi/performance/${id}`);
    return res.data;
  },
  updatePerformance: async (
    id: string,
    data: KpiPerformanceUpdateRequest,
  ): Promise<ApiResponse<KpiPerformance>> => {
    const res = await apiClient.put(`/kpi/performance/${id}`, data);
    return res.data;
  },
  deletePerformance: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/performance/${id}`);
    return res.data;
  },
  listPerformanceEvidence: async (
    id: string,
  ): Promise<ApiResponse<KpiPerformanceEvidence[]>> => {
    const res = await apiClient.get(`/kpi/performance/${id}/evidence`);
    return res.data;
  },
  createPerformanceEvidence: async (
    id: string,
    data: KpiPerformanceEvidenceRequest,
  ): Promise<ApiResponse<KpiPerformanceEvidence>> => {
    const res = await apiClient.post(`/kpi/performance/${id}/evidence`, data);
    return res.data;
  },
  deletePerformanceEvidence: async (
    id: string,
    evidenceId: string,
  ): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(
      `/kpi/performance/${id}/evidence/${evidenceId}`,
    );
    return res.data;
  },
  getAvailableTransitions: async (
    id: string,
  ): Promise<ApiResponse<WorkflowTransitionBrief[]>> => {
    const res = await apiClient.get(`/kpi/performance/${id}/transitions`);
    return res.data;
  },
  getPerformanceHistory: async (
    id: string,
  ): Promise<ApiResponse<KpiWorkflowAction[]>> => {
    const res = await apiClient.get(`/kpi/performance/${id}/history`);
    return res.data;
  },
  transitionPerformance: async (
    id: string,
    transitionId: string,
    comment?: string,
  ): Promise<ApiResponse<KpiPerformance>> => {
    const res = await apiClient.post(`/kpi/performance/${id}/transition`, {
      transition_id: transitionId,
      comment,
    });
    return res.data;
  },

  listBenchmarks: async (params?: {
    kpi_code?: string;
    zone?: string;
    department_id?: string;
    year?: number;
  }): Promise<ApiResponse<KpiBenchmark[]>> => {
    const searchParams = new URLSearchParams();
    if (params?.kpi_code) searchParams.append("kpi_code", params.kpi_code);
    if (params?.zone) searchParams.append("zone", params.zone);
    if (params?.department_id)
      searchParams.append("department_id", params.department_id);
    if (params?.year) searchParams.append("year", String(params.year));
    const res = await apiClient.get(
      `/kpi/benchmarks?${searchParams.toString()}`,
    );
    return res.data;
  },
  createBenchmark: async (
    data: KpiBenchmarkRequest,
  ): Promise<ApiResponse<KpiBenchmark>> => {
    const res = await apiClient.post("/kpi/benchmarks", data);
    return res.data;
  },
  updateBenchmark: async (
    id: string,
    data: KpiBenchmarkRequest,
  ): Promise<ApiResponse<KpiBenchmark>> => {
    const res = await apiClient.put(`/kpi/benchmarks/${id}`, data);
    return res.data;
  },
  deleteBenchmark: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/benchmarks/${id}`);
    return res.data;
  },
  listBenchmarkSummary: async (): Promise<
    ApiResponse<
      {
        kpi_code: string;
        zone: string;
        benchmark_entity: string;
        avg_internal: number;
        avg_benchmark: number;
        avg_variance: number;
        total_records: number;
      }[]
    >
  > => {
    const res = await apiClient.get("/kpi/benchmarks/summary");
    return res.data;
  },

  listSegmentation: async (
    params?: KpiSegmentationFilters,
  ): Promise<ApiResponse<KpiSegmentation[]>> => {
    const res = await apiClient.get(
      `/kpi/segmentation?${segmentationParams(params)}`,
    );
    return res.data;
  },
  // Segments grouped per split, with the metric Actual and allocation status.
  // SEG-CHART: paged (page, limit); was ApiResponse<KpiSegmentGroup[]>.
  listSegmentationGroups: async (
    params?: KpiSegmentationFilters,
  ): Promise<PaginatedResponse<KpiSegmentGroup>> => {
    const res = await apiClient.get(
      `/kpi/segmentation/groups?${segmentationParams(params)}`,
    );
    return res.data;
  },
  // One split (even with no segments yet): the read-only metric Actual.
  getSegmentationSplit: async (
    key: KpiSegmentSplitKey,
  ): Promise<ApiResponse<KpiSegmentGroup>> => {
    const p = new URLSearchParams({
      kpi_code: key.kpi_code,
      kpi_type: key.kpi_type,
      metric_id: key.metric_id,
      year: String(key.year),
      period: key.period_code, // SEG-PERIOD (was quarter + month)
      dimension: key.dimension_name,
    });
    const res = await apiClient.get(`/kpi/segmentation/split?${p.toString()}`);
    return res.data;
  },
  // Saves every segment of a split; segments left out are deleted.
  saveSegmentationSplit: async (
    data: KpiSegmentSplitRequest,
  ): Promise<ApiResponse<KpiSegmentGroup>> => {
    const res = await apiClient.put("/kpi/segmentation/split", data);
    return res.data;
  },
  createSegmentation: async (
    data: KpiSegmentationRequest,
  ): Promise<ApiResponse<KpiSegmentGroup>> => {
    const res = await apiClient.post("/kpi/segmentation", data);
    return res.data;
  },
  deleteSegmentation: async (
    id: string,
  ): Promise<ApiResponse<KpiSegmentGroup | null>> => {
    const res = await apiClient.delete(`/kpi/segmentation/${id}`);
    return res.data;
  },
  listSegmentationSummary: async (): Promise<
    ApiResponse<
      {
        dimension_name: string;
        segment_name: string;
        total_actual: number;
        share_pct: number;
        total_records: number;
      }[]
    >
  > => {
    const res = await apiClient.get("/kpi/segmentation/summary");
    return res.data;
  },
};

export interface KpiSegmentationFilters {
  search?: string;
  kpi_type?: string;
  metric_id?: string;
  year?: number;
  quarter?: number;
  month?: number; // SEG-MONTH: 0 = whole-quarter splits only
  period?: string; // SEG-PERIOD: one period code
  period_type?: string; // SEG-PERIOD: month / quarter / half / year
  dimension?: string;
  department_id?: string;
  zone?: string;
  // SEG-CHART: paging of the grouped list (default page 1, 20 splits).
  page?: number;
  limit?: number;
}

function segmentationParams(params?: KpiSegmentationFilters): string {
  const sp = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") sp.append(k, String(v));
  });
  return sp.toString();
}

export const kpiPerformanceBandApi = {
  listBands: async (): Promise<ApiResponse<PerformanceBand[]>> => {
    const res = await apiClient.get("/kpi/performance-bands");
    return res.data;
  },
  getEffectiveBand: async (
    kpiCode?: string,
  ): Promise<ApiResponse<PerformanceBand>> => {
    const searchParams = new URLSearchParams();
    if (kpiCode) searchParams.append("kpi_code", kpiCode);
    const res = await apiClient.get(
      `/kpi/performance-bands/effective?${searchParams.toString()}`,
    );
    return res.data;
  },
  upsertBand: async (
    data: PerformanceBandRequest,
  ): Promise<ApiResponse<PerformanceBand>> => {
    const res = await apiClient.post("/kpi/performance-bands", data);
    return res.data;
  },
  deleteBand: async (id: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/performance-bands/${id}`);
    return res.data;
  },
};

export const kpiCorrectiveActionApi = {
  listByPerformance: async (
    performanceId: string,
  ): Promise<ApiResponse<KpiCorrectiveAction[]>> => {
    const res = await apiClient.get(
      `/kpi/corrective-actions?performance_id=${performanceId}`,
    );
    return res.data;
  },
  create: async (
    data: KpiCorrectiveActionRequest,
  ): Promise<ApiResponse<KpiCorrectiveAction>> => {
    const res = await apiClient.post("/kpi/corrective-actions", data);
    return res.data;
  },
  updateStatus: async (
    id: string,
    data: KpiCorrectiveActionStatusRequest,
  ): Promise<ApiResponse<KpiCorrectiveAction>> => {
    const res = await apiClient.put(
      `/kpi/corrective-actions/${id}/status`,
      data,
    );
    return res.data;
  },
};

// KPI Dictionary bulk import. Both calls upload the workbook: validate is a
// dry run (validation report + preview), commit re-validates the same file
// server-side and applies it with the chosen options.
const postKpiImport = async (
  step: "validate" | "commit",
  file: File,
  options: KpiImportOptions,
): Promise<ApiResponse<KpiImportResult>> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("existing_mode", options.existing_mode);
  formData.append("error_mode", options.error_mode);
  const res = await apiClient.post(`/kpi/dictionary-import/${step}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const kpiDictionaryImportApi = {
  downloadTemplate: async (language: "en" | "ar"): Promise<void> => {
    const res = await apiClient.get("/kpi/dictionary-import/template", {
      params: { lang: language },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = `kpi_dictionary_template_${language}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  validate: (file: File, options: KpiImportOptions) =>
    postKpiImport("validate", file, options),
  commit: (file: File, options: KpiImportOptions) =>
    postKpiImport("commit", file, options),
};

export const kpiAccessApi = {
  // The current user's KPI collaborator assignments and allowed actions.
  getMyAccess: async (): Promise<ApiResponse<MyKpiAccess>> => {
    const res = await apiClient.get("/kpi/my-access");
    return res.data;
  },
};

// KPI Metrics bulk import: template → validate → commit, one KpiMetric per row.
const postKpiMetricsImport = async (
  step: "validate" | "commit",
  file: File,
  options: KpiImportOptions,
): Promise<ApiResponse<KpiImportResult>> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("existing_mode", options.existing_mode);
  formData.append("error_mode", options.error_mode);
  const res = await apiClient.post(`/kpi/metrics-import/${step}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const kpiMetricsImportApi = {
  downloadTemplate: async (language: "en" | "ar"): Promise<void> => {
    const res = await apiClient.get("/kpi/metrics-import/template", {
      params: { lang: language },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = `kpi_metrics_template_${language}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  validate: (file: File, options: KpiImportOptions) =>
    postKpiMetricsImport("validate", file, options),
  commit: (file: File, options: KpiImportOptions) =>
    postKpiMetricsImport("commit", file, options),
};

// KPI Targets bulk import: template → validate → commit for existing KPIs.
const postKpiTargetsImport = async (
  step: "validate" | "commit",
  file: File,
  options: KpiImportOptions,
): Promise<ApiResponse<KpiImportResult>> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("existing_mode", options.existing_mode);
  formData.append("error_mode", options.error_mode);
  const res = await apiClient.post(`/kpi/targets-import/${step}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};

export const kpiTargetsImportApi = {
  downloadTemplate: async (language: "en" | "ar"): Promise<void> => {
    const res = await apiClient.get("/kpi/targets-import/template", {
      params: { lang: language },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = `kpi_targets_template_${language}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  validate: (file: File, options: KpiImportOptions) =>
    postKpiTargetsImport("validate", file, options),
  commit: (file: File, options: KpiImportOptions) =>
    postKpiTargetsImport("commit", file, options),
};

// KPI Master Data bulk import: one entity type per workbook via the type query.
const postKpiMasterDataImport = async (
  step: "validate" | "commit",
  entityType: string,
  file: File,
  options: KpiImportOptions,
): Promise<ApiResponse<KpiImportResult>> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("existing_mode", options.existing_mode);
  formData.append("error_mode", options.error_mode);
  const res = await apiClient.post(
    `/kpi/master-data-import/${step}`,
    formData,
    {
      params: { type: entityType },
      headers: { "Content-Type": "multipart/form-data" },
    },
  );
  return res.data;
};

// Keep downloaded template names aligned with the Master Data labels.
const masterDataImportFileSlug = (entityType: string): string => {
  if (entityType === "operational-objective") return "parent_objectives";
  if (entityType === "process") return "operational_objectives";
  return entityType;
};

export const kpiMasterDataImportApi = (entityType: string) => ({
  downloadTemplate: async (language: "en" | "ar"): Promise<void> => {
    const res = await apiClient.get("/kpi/master-data-import/template", {
      params: { type: entityType, lang: language },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = `kpi_master_data_${masterDataImportFileSlug(entityType)}_${language}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  validate: (file: File, options: KpiImportOptions) =>
    postKpiMasterDataImport("validate", entityType, file, options),
  commit: (file: File, options: KpiImportOptions) =>
    postKpiMasterDataImport("commit", entityType, file, options),
});

export const kpiDashboardApi = {
  getDashboard: async (params?: {
    kpi_type?: string;
    kpi?: string;
    metric_id?: string;
    year?: number;
    quarter?: number;
    month?: number;
    segment_level?: string; // SEG-PERIOD
    objective_id?: string;
    criteria_id?: string;
    sub_criteria_id?: string;
  }): Promise<ApiResponse<EnhancedKpiDashboardData>> => {
    const searchParams = new URLSearchParams();
    if (params?.kpi_type) searchParams.append("kpi_type", params.kpi_type);
    if (params?.year) searchParams.append("year", String(params.year));
    if (params?.kpi) searchParams.append("kpi", params.kpi);
    if (params?.metric_id) searchParams.append("metric_id", params.metric_id);
    if (params?.quarter) searchParams.append("quarter", String(params.quarter));
    if (params?.month) searchParams.append("month", String(params.month));
    // SEG-PERIOD: period level of the segmentation summary
    if (params?.segment_level)
      searchParams.append("segment_level", params.segment_level);
    if (params?.objective_id)
      searchParams.append("objective_id", params.objective_id);
    if (params?.criteria_id)
      searchParams.append("criteria_id", params.criteria_id);
    if (params?.sub_criteria_id)
      searchParams.append("sub_criteria_id", params.sub_criteria_id);
    const res = await apiClient.get(
      `/kpi/dashboard?${searchParams.toString()}`,
    );
    return res.data;
  },
  getTrends: async (params?: {
    kpi_code?: string;
    year?: number;
  }): Promise<ApiResponse<PerformanceTrend[]>> => {
    const searchParams = new URLSearchParams();
    if (params?.kpi_code) searchParams.append("kpi_code", params.kpi_code);
    if (params?.year) searchParams.append("year", String(params.year));
    const res = await apiClient.get(
      `/kpi/dashboard/trends?${searchParams.toString()}`,
    );
    return res.data;
  },
  getKpiCardDefinitions: async (params?: {
    type?: string;
    search?: string;
  }): Promise<ApiResponse<KpiCardDef[]>> => {
    const searchParams = new URLSearchParams();
    if (params?.type) searchParams.append("type", params.type);
    if (params?.search) searchParams.append("search", params.search);
    const res = await apiClient.get(
      `/kpi/dashboard/cards?${searchParams.toString()}`,
    );
    return res.data;
  },
};

export interface EvidenceView {
  previewable: boolean;
  type: string;
  blob: Blob;
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
  sig.every((v, i) => b[at + i] === v);

/** The type the leading bytes actually are, for allowlisted kinds; else "". */
async function sniffPreviewType(blob: Blob): Promise<string> {
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "image/png";
  if (startsWith(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(b, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (
    startsWith(b, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return "image/webp";
  // text/plain has no signature: accept it only when it does not look like markup.
  const head = new TextDecoder().decode(b).trimStart();
  if (!head.startsWith("<") && !b.includes(0)) return "text/plain";
  return "";
}

export const kpiEngagementApi = {
  // Metrics
  listMetrics: async (
    type: string,
    id: string,
  ): Promise<ApiResponse<KpiMetric[]>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/metrics`);
    return res.data;
  },
  createMetric: async (
    type: string,
    id: string,
    data: KpiMetricRequest,
  ): Promise<ApiResponse<KpiMetric>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/metrics`, data);
    return res.data;
  },
  updateMetric: async (
    metricId: string,
    data: KpiMetricRequest,
  ): Promise<ApiResponse<KpiMetric>> => {
    const res = await apiClient.put(`/kpi/metrics/${metricId}`, data);
    return res.data;
  },
  updateMetricValue: async (
    metricId: string,
    value: number,
  ): Promise<ApiResponse<KpiMetric>> => {
    const res = await apiClient.put(`/kpi/metrics/${metricId}/value`, {
      value,
    });
    return res.data;
  },
  listBaselineRevisions: async (
    metricId: string,
  ): Promise<ApiResponse<KpiBaselineRevision[]>> => {
    const res = await apiClient.get(
      `/kpi/metrics/${metricId}/baseline-revisions`,
    );
    return res.data;
  },
  requestBaselineRevision: async (
    metricId: string,
    data: { new_value: number; new_period?: string; reason: string },
  ): Promise<ApiResponse<KpiBaselineRevision>> => {
    const res = await apiClient.post(
      `/kpi/metrics/${metricId}/baseline-revisions`,
      data,
    );
    return res.data;
  },
  reviewBaselineRevision: async (
    revisionId: string,
    data: { decision: "approve" | "reject"; comment?: string },
  ): Promise<ApiResponse<KpiBaselineRevision>> => {
    const res = await apiClient.post(
      `/kpi/baseline-revisions/${revisionId}/review`,
      data,
    );
    return res.data;
  },
  deleteMetric: async (metricId: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/metrics/${metricId}`);
    return res.data;
  },
  uploadAttachment: async (
    type: string,
    id: string,
    file: File,
    metricId?: string,
    evidenceType?: string,
  ): Promise<ApiResponse<KpiAttachmentUploadResult>> => {
    const formData = new FormData();
    formData.append("file", file);
    // metric_id is recorded as metadata only (no per-metric folder level in
    // the approved hierarchy). evidence_type IS still load-bearing — it
    // nests one level inside the KPI's configured Evidence Folder
    // (Configured Folder / Evidence Type / file), so it must be known at
    // upload time, not just at CreateEvidence time.
    if (metricId) formData.append("metric_id", metricId);
    if (evidenceType) formData.append("evidence_type", evidenceType);
    const res = await apiClient.post(
      `/kpi/${type}/${id}/attachment`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return res.data;
  },

  // Evidence
  listEvidence: async (
    type: string,
    id: string,
  ): Promise<ApiResponse<KpiEngagementEvidence[]>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/evidence`);
    return res.data;
  },
  createEvidence: async (
    type: string,
    id: string,
    data: KpiEngagementEvidenceRequest,
  ): Promise<ApiResponse<KpiEngagementEvidence>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/evidence`, data);
    return res.data;
  },
  deleteEvidence: async (evidenceId: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/evidence/${evidenceId}`);
    return res.data;
  },
  downloadEvidence: async (
    evidenceId: string,
    fileName: string,
  ): Promise<void> => {
    const res = await apiClient.get(`/kpi/evidence/${evidenceId}/download`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  /**
   * Fetches evidence for viewing and decides, from its BYTES, whether it may
   * be rendered. It never opens a window: a `blob:` URL inherits this
   * application's origin, so an uploaded .html/.svg opened that way ran as
   * first-party script (stored XSS). The caller renders `previewable` results
   * in a sandboxed frame (EoFilePreviewFrame, `sandbox=""`) and saves
   * everything else. Same pattern as useEoFileActions.
   */
  fetchEvidenceForView: async (evidenceId: string): Promise<EvidenceView> => {
    const res = await apiClient.get(`/kpi/evidence/${evidenceId}/download`, {
      responseType: "blob",
    });
    const raw = res.data as Blob;
    // Axios types a response header as `string | number | boolean | string[] |
    // AxiosHeaders`, because a header may legitimately arrive parsed. Only a
    // STRING can be a media type here, and anything else is treated as absent
    // rather than coerced: `String(headerValue)` on an array or an
    // AxiosHeaders would manufacture a type the server never sent, and this
    // value decides whether bytes are rendered or saved.
    const servedType = res.headers["content-type"];
    const declared = baseMimeType(
      (typeof servedType === "string" ? servedType : undefined) || raw.type,
    );
    const sniffed = await sniffPreviewType(raw);
    // The declared type is attacker-influenced. Render only when it is on the
    // allowlist AND the bytes agree with it.
    const previewable =
      EO_PREVIEWABLE_TYPES.has(declared) && sniffed === declared;
    return {
      previewable,
      type: previewable ? declared : "application/octet-stream",
      blob: new Blob([raw], {
        type: previewable ? declared : "application/octet-stream",
      }),
    };
  },

  // Collaborators
  listCollaborators: async (
    type: string,
    id: string,
  ): Promise<ApiResponse<KpiCollaborator[]>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/collaborators`);
    return res.data;
  },
  addCollaborator: async (
    type: string,
    id: string,
    data: KpiCollaboratorAddRequest,
  ): Promise<ApiResponse<KpiCollaborator>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/collaborators`, data);
    return res.data;
  },
  removeCollaborator: async (
    type: string,
    id: string,
    userId: string,
  ): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(
      `/kpi/${type}/${id}/collaborators/${userId}`,
    );
    return res.data;
  },

  // Check-ins
  listCheckIns: async (
    type: string,
    id: string,
    page = 1,
    limit = 10,
  ): Promise<KpiListResponse<KpiCheckIn>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/check-ins?page=${page}&limit=${limit}`,
    );
    return res.data;
  },
  createCheckIn: async (
    type: string,
    id: string,
    data: KpiCheckInRequest,
  ): Promise<ApiResponse<KpiCheckIn>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/check-ins`, data);
    return res.data;
  },
  deleteCheckIn: async (checkInId: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/check-ins/${checkInId}`);
    return res.data;
  },

  // Comments
  listComments: async (
    type: string,
    id: string,
    page = 1,
    limit = 20,
  ): Promise<KpiListResponse<KpiComment>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/comments?page=${page}&limit=${limit}`,
    );
    return res.data;
  },
  addComment: async (
    type: string,
    id: string,
    content: string,
  ): Promise<ApiResponse<KpiComment>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/comments`, {
      content,
    });
    return res.data;
  },
  deleteComment: async (commentId: string): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/comments/${commentId}`);
    return res.data;
  },

  // Activity
  listActivity: async (
    type: string,
    id: string,
    page = 1,
    limit = 20,
  ): Promise<KpiListResponse<KpiActivity>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/activity?page=${page}&limit=${limit}`,
    );
    return res.data;
  },

  // Entries
  listAllEntries: async (params?: {
    kpi_code?: string;
    metric_name?: string;
    reporting_year?: number;
    period_code?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<KpiEntry>> => {
    const res = await apiClient.get("/kpi/entries", { params });
    return res.data;
  },
  listEntries: async (
    type: string,
    id: string,
    metricId?: string,
  ): Promise<ApiResponse<KpiEntry[]>> => {
    const params = metricId ? `?metric_id=${metricId}` : "";
    const res = await apiClient.get(`/kpi/${type}/${id}/entries${params}`);
    return res.data;
  },
  createEntry: async (
    type: string,
    id: string,
    data: KpiEntryRequest,
  ): Promise<ApiResponse<KpiEntry>> => {
    const res = await apiClient.post(`/kpi/${type}/${id}/entries`, data);
    return res.data;
  },
  updateEntry: async (
    type: string,
    id: string,
    entryId: string,
    data: KpiEntryUpdateRequest,
  ): Promise<ApiResponse<KpiEntry>> => {
    const res = await apiClient.put(
      `/kpi/${type}/${id}/entries/${entryId}`,
      data,
    );
    return res.data;
  },
  createEntryCorrection: async (
    entryId: string,
    data: KpiEntryCorrectionRequest,
  ): Promise<ApiResponse<KpiEntry>> => {
    const res = await apiClient.post(
      `/kpi/entries/${entryId}/corrections`,
      data,
    );
    return res.data;
  },
  deleteEntry: async (
    type: string,
    id: string,
    entryId: string,
  ): Promise<ApiResponse<void>> => {
    const res = await apiClient.delete(`/kpi/${type}/${id}/entries/${entryId}`);
    return res.data;
  },
  listEntryEvidence: async (
    entryId: string,
  ): Promise<ApiResponse<KpiEntryEvidence[]>> => {
    const res = await apiClient.get(`/kpi/entries/${entryId}/evidence`);
    return res.data;
  },
  transitionEntry: async (
    entryId: string,
    transitionId: string,
    comment?: string,
  ): Promise<ApiResponse<KpiEntry>> => {
    const res = await apiClient.post(`/kpi/entries/${entryId}/transition`, {
      transition_id: transitionId,
      comment,
    });
    return res.data;
  },
  getAvailableEntryTransitions: async (
    entryId: string,
  ): Promise<ApiResponse<WorkflowTransitionBrief[]>> => {
    const res = await apiClient.get(`/kpi/entries/${entryId}/transitions`);
    return res.data;
  },
  getEntryHistory: async (
    entryId: string,
  ): Promise<ApiResponse<KpiWorkflowAction[]>> => {
    const res = await apiClient.get(`/kpi/entries/${entryId}/history`);
    return res.data;
  },

  // ── Collaborator Assignments ──────────────────────────────────────────
  listCollaboratorAssignments: async (
    type: string,
    id: string,
    params?: { active?: string; collaborator_type?: string },
  ): Promise<ApiResponse<KpiCollaboratorAssignment[]>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/collaborator-assignments`,
      { params },
    );
    return res.data;
  },
  getCollaboratorAssignment: async (
    assignmentId: string,
  ): Promise<ApiResponse<KpiCollaboratorAssignment>> => {
    const res = await apiClient.get(
      `/kpi/collaborator-assignments/${assignmentId}`,
    );
    return res.data;
  },
  createCollaboratorAssignment: async (
    type: string,
    id: string,
    data: KpiCollaboratorAssignmentRequest,
  ): Promise<ApiResponse<KpiCollaboratorAssignment>> => {
    const res = await apiClient.post(
      `/kpi/${type}/${id}/collaborator-assignments`,
      data,
    );
    return res.data;
  },
  updateCollaboratorAssignment: async (
    assignmentId: string,
    data: KpiCollaboratorAssignmentRequest,
  ): Promise<ApiResponse<KpiCollaboratorAssignment>> => {
    const res = await apiClient.put(
      `/kpi/collaborator-assignments/${assignmentId}`,
      data,
    );
    return res.data;
  },
  deleteCollaboratorAssignment: async (
    assignmentId: string,
  ): Promise<ApiResponse<null>> => {
    const res = await apiClient.delete(
      `/kpi/collaborator-assignments/${assignmentId}`,
    );
    return res.data;
  },
  getCollaboratorPermissionMatrix: async (): Promise<
    ApiResponse<CollaboratorPermissionMatrix[]>
  > => {
    const res = await apiClient.get("/kpi/collaborator-permission-matrix");
    return res.data;
  },
};

// Composed views — KPI Card one-pager, per-KPI dashboard, annual rollup.
// Each endpoint returns everything that page needs in one call instead of
// the frontend stitching together dictionary + targets + bands itself.
export const kpiComposedApi = {
  getCard: async (
    type: KPIType,
    id: string,
  ): Promise<ApiResponse<KpiCardResponse>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/card`);
    return res.data;
  },
  getDashboard: async (
    type: KPIType,
    id: string,
  ): Promise<ApiResponse<KpiSingleDashboardResponse>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/dashboard`);
    return res.data;
  },
  updateNarrative: async (
    type: KPIType,
    id: string,
    data: {
      curve_description: string;
      shortcomings_description: string;
      proposed_improvement: string;
    },
  ): Promise<ApiResponse<null>> => {
    const res = await apiClient.put(`/kpi/${type}/${id}/narrative`, data);
    return res.data;
  },
  getAnnualRollup: async (
    type: KPIType,
    id: string,
  ): Promise<ApiResponse<KpiAnnualRollupRow[]>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/annual-rollup`);
    return res.data;
  },
  getMetricPeriodRollup: async (
    type: KPIType,
    id: string,
    metricId: string,
    year: number,
    periodCode: string,
  ): Promise<ApiResponse<KpiMetricPeriodRollup>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/metrics/${metricId}/period-rollup`,
      { params: { year, period_code: periodCode } },
    );
    return res.data;
  },
  getMetricDisplayRollup: async (
    type: KPIType,
    id: string,
    metricId: string,
  ): Promise<ApiResponse<KpiMetricPeriodRollup>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/metrics/${metricId}/display-rollup`,
    );
    return res.data;
  },
  getCompositeScore: async (
    type: KPIType,
    id: string,
    year: number,
    periodCode: string,
  ): Promise<ApiResponse<KpiCompositeScoreResult>> => {
    const res = await apiClient.get(`/kpi/${type}/${id}/composite-score`, {
      params: { year, period_code: periodCode },
    });
    return res.data;
  },
  getCompositeScoreLatest: async (
    type: KPIType,
    id: string,
  ): Promise<ApiResponse<KpiCompositeScoreResult>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/composite-score-latest`,
    );
    return res.data;
  },
  getMetricPeriodSeries: async (
    type: KPIType,
    id: string,
    metricId: string,
    year: number,
  ): Promise<ApiResponse<KpiMetricPeriodSeries>> => {
    const res = await apiClient.get(
      `/kpi/${type}/${id}/metrics/${metricId}/period-series`,
      { params: { year } },
    );
    return res.data;
  },
};
