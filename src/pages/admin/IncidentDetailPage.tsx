import React, { useState, useMemo, useEffect, lazy, Suspense } from "react";
import SingleLocationMap from "../../components/maps/SingleLocationMap";
import { withCallStatusDot } from "../../utils/callStatus";
import { isGisEnabled } from "../../api/mapConfig";
import { useImageValidation } from "../../hooks/useImageValidation";
import { useAttachmentPolicy } from "../../hooks/useAttachmentPolicy";
import { AttachmentUploadPanel } from "../../components/attachments/AttachmentUpload";
import {
  useParams,
  useNavigate,
  useSearchParams,
  Link,
} from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  Calendar,
  User,
  Users,
  Building2,
  MapPin,
  Edit2,
  Trash2,
  MessageSquare,
  Paperclip,
  Send,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Play,
  FileText,
  Download,
  X,
  Upload,
  History,
  Tags,
  Star,
  ArrowRightLeft,
  ExternalLink,
  Radio,
  Copy,
  Search,
  ChevronDown,
  ArrowRight,
  Bot,
  ShieldCheck,
  Phone,
  Maximize2,
  Minimize2,
  ChevronLeft,
  Mail,
  Globe2,
  Share2,
  ScrollText,
} from "lucide-react";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/ui";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import NearbyIncidents from "../../components/incidents/NearbyIncidents";
import { TreeSelect } from "../../components/ui/TreeSelect";
import { getNodePath, type TreeSelectNode } from "../../utils/treeUtils";
import { MiniWorkflowView } from "../../components/workflow";
import {
  RevisionHistory,
  CommunicationHistory,
  ConvertToRequestModal,
  UnmergeIncidentsModal,
  BulkUnmergeModal,
  RejectedAttachmentsList,
  PolicyRejectedList,
  ShareIncidentsReportModal,
} from "../../components/incidents";
import EscalationLogView from "../../components/escalation/EscalationLogView";
import {
  incidentApi,
  userApi,
  workflowApi,
  departmentApi,
  lookupApi,
  incidentMergeApi,
  locationApi,
  classificationApi,
  rejectionLogApi,
  aiQualityApi,
  commentTemplateApi,
  feedbackTemplateApi,
  gisLocationApi,
} from "../../api/admin";
import { API_URL } from "../../api/client";
import type {
  IncidentDetail,
  AvailableTransition,
  IncidentComment,
  IncidentAttachment,
  TransitionHistory,
  User as UserType,
  DepartmentMatchResponse,
  UserMatchResponse,
  LookupValue,
  Department,
  IncidentRejectionLog,
  AIQualityFeedback,
  NasaqVerificationResult,
  ValidationRules,
  IncidentRevision,
} from "../../types";
import {
  cn,
  getChangeSummary,
  getLocalizedField,
  getLocalizedName,
} from "@/lib/utils";
import { usePermissions } from "../../hooks/usePermissions";
import { NazahaIncidentDetails } from "../../components/incidents/NazahaIncidentDetails";
import { isNazahaClient } from "../../utils/nazaha";
import { IncidentDispatchLogTab } from "../incidents/components/workspace/IncidentDispatchLogTab";
import { IncidentCallRecording } from "../../components/incidents/IncidentCallRecording";
import { PERMISSIONS } from "../../constants/permissions";
import { useAuthStore } from "../../stores/authStore";
import "leaflet/dist/leaflet.css";
import {
  parseCustomLookupFields,
  formatCustomLookupValue,
} from "../../utils/customFields";
import { useIncidentWebSocket } from "../../lib/services/incidentWebSocket";
import { ZoomableImage } from "@/components/common/ZoomableImage";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useAllUsers } from "../../hooks/useAllUsers";
import { integrationApi } from "../../api/integration";
import type { IncidentBridge } from "../../api/integration";
import { useSoftphoneStore } from "../../stores/softphoneStore";
import { IncidentMentionTextarea } from "@/components/common/IncidentMentionTextarea";
import RenderWithIncidentMentions from "@/components/common/RenderWithIncidentMentions";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import { resolveSourceLabel } from "@/utils/sourceLabel";
import { localizeDurationLabel } from "@/utils/localizedDurationOptions";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const ImageEditor = lazy(() => import("@/components/common/ImageEditor"));

const parseAllowMultiple = (validationRules?: string): boolean => {
  if (!validationRules) return false;
  try {
    const rules = JSON.parse(validationRules) as ValidationRules;
    return !!rules.allowMultiple;
  } catch {
    return false;
  }
};

const formatVisitDateTime = (dateStr: string) =>
  new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// "Allow multiple values" lookup categories (e.g. Visit Number) render
// compactly: only the most recently recorded value is shown by default
// (as a chip, since that's the one anyone scanning the Details panel
// actually cares about), with everything else collapsed behind a single
// "+N more" toggle instead of a wall of individually-bordered chips.
// Hovering a value shows the visit date and the incident status at the
// time it was recorded, when that's known.
const VisitNumberChipGroup: React.FC<{
  categoryLabel: string;
  values: LookupValue[];
  visitInfo: Record<string, { date: string; status: string }>;
}> = ({ categoryLabel, values, visitInfo }) => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(
    () =>
      [...values].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [values],
  );
  const [latest, ...rest] = sorted;
  const hasVisitInfo = Object.keys(visitInfo).length > 0;

  const displayName = (value: LookupValue) =>
    i18n.language === "ar" && value.name_ar ? value.name_ar : value.name;

  const chipTooltip = (value: LookupValue) => {
    const info = visitInfo[`lookup:${value.category?.code}:${value.name}`];
    if (!info) return undefined;
    return `${showDate(formatVisitDateTime(info.date), info.date, true)} · ${info.status}`;
  };

  return (
    <div>
      <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
        {categoryLabel}{" "}
        <span className="text-[hsl(var(--primary))] normal-case">
          ({values.length})
        </span>
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <span
          title={chipTooltip(latest)}
          className="inline-flex items-center px-2 py-0.5 rounded-lg text-sm font-mono font-bold border border-[hsl(var(--success))] text-[hsl(var(--success))] bg-[hsl(var(--success)/0.1)]"
        >
          {displayName(latest)}
        </span>
        {rest.length > 0 && (
          <span className="text-xs text-[hsl(var(--muted-foreground))]">
            ({t("incidents.latest", "latest")})
          </span>
        )}
        {rest.length > 0 &&
          (expanded ? (
            <>
              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                {rest.map((value, i) => (
                  <React.Fragment key={value.id}>
                    {i > 0 && ", "}
                    <span title={chipTooltip(value)}>{displayName(value)}</span>
                  </React.Fragment>
                ))}
              </span>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="text-xs text-[hsl(var(--muted-foreground))] hover:underline"
              >
                {t("common.showLess", "Show less")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="text-xs text-[hsl(var(--primary))] hover:underline"
            >
              +{rest.length} {t("common.more", "more")}
            </button>
          ))}
      </div>
      {expanded && hasVisitInfo && (
        <p className="mt-1 text-[11px] text-[hsl(var(--muted-foreground))]">
          {t(
            "incidents.hoverVisitNumberHint",
            "Hover a number to see visit date and status.",
          )}
        </p>
      )}
    </div>
  );
};

export const IncidentDetailPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const { id } = useParams<{ id: string }>();
  const configuredNearbyRadiusMeters =
    window.APP_CONFIG?.NEARBY_INCIDENT_RADIUS_METERS ||
    import.meta.env.VITE_NEARBY_INCIDENT_RADIUS_METERS;
  const nearbyIncidentsEnabled = !!configuredNearbyRadiusMeters;
  const recurrenceRadiusMeters = Number(configuredNearbyRadiusMeters || 500);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { hasPermission, isSuperAdmin, canViewAllIncidents } = usePermissions();
  const { users } = useAllUsers();

  const isEPM940 =
    window.APP_CONFIG?.CLIENT === "EPM940" ||
    import.meta.env.VITE_CLIENT === "EPM940";

  const isVd2 =
    window.APP_CONFIG?.CLIENT === "VD2" ||
    import.meta.env.VITE_CLIENT === "VD2";

  const isEPMCL =
    window.APP_CONFIG?.CLIENT === "EPMCL" ||
    import.meta.env.VITE_CLIENT === "EPMCL";

  const canViewReports =
    isSuperAdmin || hasPermission(PERMISSIONS.REPORTS_VIEW);
  const canShareIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_VIEW);
  const canIncludeReportLogs =
    isSuperAdmin || hasPermission(PERMISSIONS.ACTION_LOGS_VIEW);
  const canMergeIncidents =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_MERGE);
  const canCloneIncident =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_CREATE);

  const {
    setOpenCallerIncidents,
    setIncomingCallNumber,
    setIncomingCallName,
    setIsCallerIncidentsMinimized,
    setReporterId,
  } = useSoftphoneStore();

  const [activeTab, setActiveTab] = useState<
    | "activity"
    | "comments"
    | "attachments"
    | "nasaq"
    | "revisions"
    | "communications"
    | "escalation-log"
    | "dispatch-log"
    | "rejections"
    | "ai-quality"
    | "linked-systems"
  >("activity");
  const [recurrencePage, setRecurrencePage] = useState(1);
  const [commentText, setCommentText] = useState("");
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [transitionModalOpen, setTransitionModalOpen] = useState(false);
  const [selectedTransition, setSelectedTransition] =
    useState<AvailableTransition | null>(null);
  const [transitionComment, setTransitionComment] = useState("");
  const [transitionAttachment, setTransitionAttachment] = useState<File[]>([]);
  const [transitionUploading, setTransitionUploading] = useState(false);
  const transitionImageValidation = useImageValidation();
  const validatingTransitionAttachments =
    transitionImageValidation.isValidating;
  const [transitionFeedbackComment, setTransitionFeedbackComment] =
    useState("");
  const [transitionFieldValues, setTransitionFieldValues] = useState<
    Record<string, string>
  >({});
  const [transitionErrors, setTransitionErrors] = useState<
    Record<string, string>
  >({});
  // Ready-to-Close duration picker state
  const [readyToCloseDuration, setReadyToCloseDuration] = useState<string>("");
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<string>("");
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [unmergeModalOpen, setUnmergeModalOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [mergedIncidents, setMergedIncidents] = useState<any[]>([]);
  const [showMergedIncidents, setShowMergedIncidents] = useState(false);
  const [selectedForUnmerge, setSelectedForUnmerge] = useState<Set<string>>(
    new Set(),
  );
  const [bulkUnmergeModalOpen, setBulkUnmergeModalOpen] = useState(false);

  // Inline edit for closed incident description
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [editedDescription, setEditedDescription] = useState("");
  const [isSavingDescription, setIsSavingDescription] = useState(false);

  // Assignment matching state
  const [matchLoading, setMatchLoading] = useState(false);
  const [departmentMatchResult, setDepartmentMatchResult] =
    useState<DepartmentMatchResponse | null>(null);
  const [userMatchResult, setUserMatchResult] =
    useState<UserMatchResponse | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [deptSearchQuery, setDeptSearchQuery] = useState("");
  const [collapsedDeptIds, setCollapsedDeptIds] = useState<Set<string>>(
    new Set(),
  );
  const [collapsedUserGroups, setCollapsedUserGroups] = useState<Set<string>>(
    new Set(),
  );
  const [transitionStep, setTransitionStep] = useState(0);

  // Image lightbox state
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
    attachment: IncidentAttachment;
  } | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const lightboxFullscreen = useFullscreen<HTMLDivElement>();

  // Image comparison state
  const [compareMode, setCompareMode] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<
    IncidentAttachment[]
  >([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareSliderPosition, setCompareSliderPosition] = useState(50);
  const compareFullscreen = useFullscreen<HTMLDivElement>();
  const [locationMapModalOpen, setLocationMapModalOpen] = useState(false);

  //Image Editor state
  const [openImageEditor, setOpenImageEditor] = useState(false);
  const [selectedImage, setSelectedImage] = useState<IncidentAttachment | null>(
    null,
  );
  const [feedbackRating, setFeedbackRating] = useState<number>(5);

  const [disableApproveTransition, setDisableApproveTransition] =
    useState(false);

  const [showAllAssignees, setShowAllAssignees] = useState<boolean>();

  // Queries
  const {
    data: incidentData,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["incident", id],
    queryFn: () => incidentApi.getById(id!),
    enabled: !!id,
  });

  const { data: transitionsData, refetch: refetchTransitions } = useQuery({
    queryKey: ["incident", id, "transitions"],
    queryFn: () => incidentApi.getAvailableTransitions(id!),
    enabled: !!id,
  });

  const { data: historyData } = useQuery({
    queryKey: ["incident", id, "history"],
    queryFn: () => incidentApi.getHistory(id!),
    enabled: !!id,
  });

  const {
    data: recurrenceData,
    isLoading: recurrenceLoading,
    isError: recurrenceError,
  } = useQuery({
    queryKey: ["incident", id, "recurrence", recurrencePage],
    queryFn: () =>
      incidentApi.searchNearby({
        incidentId: id!,
        limit: 20,
        page: recurrencePage,
        radius: recurrenceRadiusMeters,
        recurrence_of_incident_id: incidentData?.data?.id,
      }),
    enabled:
      nearbyIncidentsEnabled &&
      !!id &&
      typeof incidentData?.data?.latitude === "number" &&
      typeof incidentData?.data?.longitude === "number",
  });

  useEffect(() => {
    setRecurrencePage(1);
  }, [id]);

  const { data: combinedCommentData, refetch: refetchComments } = useQuery({
    queryKey: ["incident", id, "activity"],
    queryFn: async () => {
      const [commentsRes, feedbacksRes] = await Promise.all([
        incidentApi.listComments(id!),
        incidentApi.listFeedbacks(id!),
      ]);

      // Rating-only/empty feedback has no text, so it must not render as a blank comment
      const feedbacks = (feedbacksRes?.data || [])
        .filter((item: any) => item?.comment?.trim())
        .map((item: any) => ({
          ...item,
          author: item?.created_by,
          content: item?.comment,
          type: "feedback",
        }));

      const commentItems = (commentsRes?.data || []).filter((c: any) =>
        c?.content?.trim(),
      );

      return [...commentItems, ...feedbacks].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    },
    enabled: !!id,
  });

  const { data: attachmentsData, refetch: refetchAttachments } = useQuery({
    queryKey: ["incident", id, "attachments"],
    queryFn: () => incidentApi.listAttachments(id!),
    enabled: !!id,
  });

  // Fetch merged incidents if this is a master incident
  const { data: mergedIncidentsData, refetch: refetchMergedIncidents } =
    useQuery({
      queryKey: ["incident", id, "merged"],
      queryFn: () => incidentMergeApi.getMergedIncidents(id!),
      enabled: !!id,
    });

  // Fetch rejection logs for this incident
  const { data: rejectionLogsData } = useQuery({
    queryKey: ["incident", id, "rejection-logs"],
    queryFn: () => rejectionLogApi.getByIncident(id!),
    enabled: !!id,
  });

  // Fetch AI quality feedback for this incident
  const { data: aiQualityData, isLoading: aiQualityLoading } = useQuery({
    queryKey: ["incident", id, "ai-quality"],
    queryFn: async () => {
      console.log("[AIQuality] Fetching for incident:", id);
      const result = await aiQualityApi.getByIncident(id!);
      console.log("[AIQuality] Response:", result);
      return result;
    },
    enabled: !!id,
    retry: false,
  });

  const { data: bridgesData } = useQuery({
    queryKey: ["incident", id, "bridges"],
    queryFn: () => integrationApi.listIncidentBridges(id!),
    enabled: !!id && activeTab === "linked-systems",
  });
  const bridges: IncidentBridge[] = bridgesData?.data?.data ?? [];

  const { data: usersData } = useQuery({
    queryKey: ["admin", "users", 1, 100],
    queryFn: () => userApi.list(1, 100),
  });

  const { data: lookupCategoriesData } = useQuery({
    queryKey: ["admin", "lookups", "categories"],
    queryFn: () => lookupApi.listCategories(),
  });

  const attachmentPolicy = useAttachmentPolicy("internal");
  const MAX_TRANSITION_ATTACHMENTS = attachmentPolicy.maxFiles;
  const MAX_TRANSITION_ATTACHMENT_SIZE_MB = attachmentPolicy.maxSizeMB;

  const isTransitionAttachmentOversized = (file: File) =>
    file.size > MAX_TRANSITION_ATTACHMENT_SIZE_MB * 1024 * 1024;

  const transitionAttachmentLimitReached =
    !attachmentPolicy.enabled ||
    transitionAttachment.length >= MAX_TRANSITION_ATTACHMENTS;

  const validateTransitionAttachments = (files: File[]): string => {
    if (files.length > MAX_TRANSITION_ATTACHMENTS) {
      return t("incidents.attachmentLimitExceeded", {
        max: MAX_TRANSITION_ATTACHMENTS,
        defaultValue: `Maximum ${MAX_TRANSITION_ATTACHMENTS} attachments allowed`,
      });
    }
    const oversized = files.find(isTransitionAttachmentOversized);
    if (oversized) {
      return t("incidents.attachmentTooLarge", {
        name: oversized.name,
        max: MAX_TRANSITION_ATTACHMENT_SIZE_MB,
        defaultValue: `${oversized.name} exceeds the maximum size of ${MAX_TRANSITION_ATTACHMENT_SIZE_MB}MB`,
      });
    }
    return "";
  };

  // `replace` is used by the single-file picker: the selection replaces the
  // current attachment instead of being appended.
  const addTransitionAttachmentFiles = async (
    newFiles: File[],
    replace = false,
  ) => {
    const base = replace ? [] : transitionAttachment;
    const picked = replace ? newFiles.slice(0, 1) : newFiles;
    const accepted = await attachmentPolicy.filterFiles(picked, base.length);
    attachmentPolicy.logRejectedAttachments(picked, accepted, id);
    const { valid } = await transitionImageValidation.validate(accepted);
    const next = [...base, ...valid];
    setTransitionAttachment(next);
    setTransitionErrors((prev) => ({
      ...prev,
      attachment: validateTransitionAttachments(next),
    }));
  };

  // Fetch duration options for partial-close transitions only
  //const isReadyToCloseTransition =
  // selectedTransition?.transition?.to_state?.is_ready_to_close === true;
  const isPartialCloseTransition =
    selectedTransition?.transition?.to_state?.is_partial_close === true;
  const isDurationTransition = isPartialCloseTransition;
  const { data: rtcDurationOptionsData } = useQuery({
    queryKey: ["incidents", "ready-to-close", "duration-options"],
    queryFn: () => incidentApi.getReadyToCloseDurationOptions(),
    enabled: isDurationTransition,
    staleTime: 5 * 60 * 1000,
  });

  // Merge state-specific options with global defaults (state-specific takes priority)
  const readyToCloseDurationOptions: string[] = isDurationTransition
    ? selectedTransition.transition.to_state?.duration_options?.length
      ? selectedTransition.transition.to_state.duration_options
      : (rtcDurationOptionsData?.data ?? [])
    : [];

  // Tree data for field change selectors — fetch trees so the TreeSelect component can show hierarchy

  const { data: fcDepartmentsData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });

  // Recursively filter department tree by type ('internal' | 'external')
  const filterDeptTree = (nodes: Department[], type: string): Department[] =>
    nodes
      .map((node) => ({
        ...node,
        children: node.children ? filterDeptTree(node.children, type) : [],
      }))
      .filter(
        (node) =>
          node.type === type || (node.children && node.children.length > 0),
      );

  const { data: fcLocationsData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });
  const { data: fcClassificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
  });

  // Check if user can convert incident to request
  const { data: canConvertData } = useQuery({
    queryKey: ["incident", id, "can-convert"],
    queryFn: () => incidentApi.canConvertToRequest(id!),
    enabled: !!id && incidentData?.data?.record_type === "incident",
  });

  const incident = incidentData?.data as IncidentDetail | undefined;
  const canConvertToRequest = canConvertData?.data?.can_convert ?? false;

  // For a MOMRA-sourced incident, external-entity department options must be
  // restricted to this specific incident's own EEList (custom_fields.eeList — the set
  // MOMRA declared eligible at submission time), matching the server-side enforcement
  // in incident_service.go's validateExternalDepartmentAssignment. Internal
  // departments and non-MOMRA incidents are never restricted. Returns null when no
  // restriction applies, so callers can treat "no filtering" and "empty allow-list" as
  // distinct states.
  const momraAllowedEEList = useMemo((): {
    codes: Set<string>;
    names: Set<string>;
  } | null => {
    if (incident?.source !== "MOMRA" || !incident?.available_ee_list)
      return null;
    const codes = new Set<string>();
    const names = new Set<string>();
    for (const entry of incident.available_ee_list) {
      const code = String(entry?.EntityID || entry?.EECode || "")
        .trim()
        .toLowerCase();
      if (code) codes.add(code);
      const name = String(entry?.EEName || "")
        .trim()
        .toLowerCase();
      if (name) names.add(name);
    }
    return { codes, names };
  }, [incident?.source, incident?.available_ee_list]);

  // Drops external-type departments not in momraAllowedEEList; internal departments
  // and non-restricted (allowed === null) cases pass through unchanged.
  const isDepartmentMomraAllowed = (
    dept: Pick<Department, "type" | "code" | "name" | "name_ar">,
    allowed: { codes: Set<string>; names: Set<string> } | null,
  ): boolean => {
    if (dept.type !== "external" || !allowed) return true;
    const code = dept.code?.trim().toLowerCase();
    const name = dept.name?.trim().toLowerCase();
    const nameAr = dept.name_ar?.trim().toLowerCase();
    return (
      (!!code && allowed.codes.has(code)) ||
      (!!name && allowed.names.has(name)) ||
      (!!nameAr && allowed.names.has(nameAr))
    );
  };

  // Tree-shaped version of isDepartmentMomraAllowed: keeps a node if it's allowed, or
  // if it has at least one allowed descendant (so an internal ancestor isn't pruned
  // just because a sibling external leaf was filtered out).
  const filterDeptTreeForMomraEE = (
    nodes: Department[],
    allowed: { codes: Set<string>; names: Set<string> } | null,
  ): Department[] =>
    nodes
      .map((node) => ({
        ...node,
        children: node.children
          ? filterDeptTreeForMomraEE(node.children, allowed)
          : [],
      }))
      .filter(
        (node) =>
          (node.children && node.children.length > 0) ||
          isDepartmentMomraAllowed(node, allowed),
      );

  // Server-resolved auto-detect matches (departmentMatchResult) don't know about
  // custom_fields.eeList — they're computed purely from classification/location links
  // (see department_repository.go's FindMatching). Re-derive single_match/departments
  // here so the UI doesn't confidently offer or auto-select an external entity that
  // validateExternalDepartmentAssignment would reject at submit time for a MOMRA
  // incident.
  const momraFilteredDepartmentMatch =
    useMemo((): DepartmentMatchResponse | null => {
      if (!departmentMatchResult) return null;
      if (!momraAllowedEEList) return departmentMatchResult;
      const filtered = departmentMatchResult.departments.filter((d) =>
        isDepartmentMomraAllowed(d, momraAllowedEEList),
      );
      return {
        departments: filtered,
        single_match: filtered.length === 1,
        matched_department_id:
          filtered.length === 1 ? filtered[0].id : undefined,
      };
    }, [departmentMatchResult, momraAllowedEEList]);

  const lookupCategories = useMemo(
    () => lookupCategoriesData?.data || [],
    [lookupCategoriesData?.data],
  );

  const classificationPath = useMemo(() => {
    if (!incident?.classification?.id || !fcClassificationsData?.data)
      return [];
    return getNodePath(
      fcClassificationsData.data as unknown as TreeSelectNode[],
      incident.classification.id,
      i18n.language,
    );
  }, [
    incident?.classification?.id,
    fcClassificationsData?.data,
    i18n.language,
  ]);

  const locationPath = useMemo(() => {
    if (!incident?.location?.id || !fcLocationsData?.data) return [];
    return getNodePath(
      fcLocationsData.data as unknown as TreeSelectNode[],
      incident.location.id,
      i18n.language,
    );
  }, [incident?.location?.id, fcLocationsData?.data, i18n.language]);

  const departmentPath = useMemo(() => {
    if (!incident?.department?.id || !fcDepartmentsData?.data) return [];
    return getNodePath(
      fcDepartmentsData.data as unknown as TreeSelectNode[],
      incident.department.id,
      i18n.language,
    );
  }, [incident?.department?.id, fcDepartmentsData?.data, i18n.language]);
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    const checkLocation = async () => {
      try {
        if (!isGisEnabled()) {
          setDisableApproveTransition(false);
          return;
        }
        if (!incident?.latitude || !incident?.longitude) return;

        const response: any = await gisLocationApi.identifyLocation({
          x: incident.longitude,
          y: incident.latitude,
        });

        const results = response?.results || [];

        // Disable only when results array is empty
        if (Array.isArray(results) && results.length === 0) {
          setDisableApproveTransition(true);
        } else {
          setDisableApproveTransition(false);
        }
      } catch (error) {
        // API failure should NOT disable approve
        console.error("GIS identify failed", error);
        setDisableApproveTransition(false);
      }
    };

    checkLocation();
    // Re-check only when the incident or its coordinates change, not on every
    // refetch of the same incident.
  }, [incident?.id, incident?.latitude, incident?.longitude]);

  // State-level edit restriction: if current state has editable_roles configured,
  // user must be in one of those roles (superadmin bypasses this check).
  const canEditIncident = (() => {
    if (!hasPermission(PERMISSIONS.INCIDENTS_UPDATE)) return false;
    if (isSuperAdmin) return true;
    const editableRoles = incident?.current_state?.editable_roles;
    if (!editableRoles || editableRoles.length === 0) return true;
    return editableRoles.some((r) => user?.roles?.some((ur) => ur.id === r.id));
  })();

  // Check merge permission based on incident's workflow
  // const { data: mergePermissionData } = useQuery({
  //   queryKey: ['incidents', 'merge', 'can-merge', incident?.workflow?.id],
  //   queryFn: () => incidentMergeApi.canMerge(incident?.workflow?.id),
  //   enabled: !!incident?.workflow?.id,
  // });

  // const canMergeIncidents = isSuperAdmin || (incident?.workflow?.id && mergePermissionData?.data?.can_merge) || false;

  // Update merged incidents when data changes
  useEffect(() => {
    if (mergedIncidentsData?.data) {
      setMergedIncidents(mergedIncidentsData.data);
    }
  }, [mergedIncidentsData]);

  // WebSocket real-time connection - replaces polling!
  // Automatically handles presence, updates, and notifications
  useIncidentWebSocket(id, user?.id);

  // Close transition modal if incident state changes (due to another user's action)
  useEffect(() => {
    if (
      transitionModalOpen &&
      incident?.current_state?.id &&
      selectedTransition
    ) {
      // If current state doesn't match the "from state" of the selected transition anymore,
      // it means someone else executed a transition - close the modal
      if (
        incident.current_state.id !==
        selectedTransition.transition.from_state_id
      ) {
        setTransitionModalOpen(false);
        setSelectedTransition(null);
        setTransitionComment("");
        setTransitionAttachment([]);

        transitionImageValidation.clearRejected();
        setTransitionFeedbackComment("");
        setReadyToCloseDuration("");
        setDepartmentMatchResult(null);
        setUserMatchResult(null);
        setSelectedDepartmentId("");
        setSelectedUserIds([]);
        toast.info(t("incidents.incidentUpdated", "Incident Updated"), {
          description: t(
            "incidents.incidentUpdatedDescription",
            "This incident was updated by another user. Please review the changes.",
          ),
          duration: 5000,
        });
      }
    }
  }, [
    incident?.current_state?.id,
    incident?.version,
    transitionModalOpen,
    selectedTransition,
  ]);

  // Presence tracking - get active users viewing this incident
  // Now only fetches initially and when WebSocket pushes updates
  const { data: presenceData } = useQuery({
    queryKey: ["incident-presence", id],
    queryFn: () => incidentApi.getPresence(id!),
    enabled: !!id,
    refetchInterval: 60000, // Only poll every 60 seconds as backup (WebSocket is primary)
    refetchOnWindowFocus: false,
  });

  // Mark presence on mount and periodically as backup
  // (WebSocket connection is primary presence indicator)
  useEffect(() => {
    if (!id) return;

    // Mark initial presence
    incidentApi.markPresence(id).catch((err) => {
      // eslint-disable-next-line no-console
      console.error("Failed to mark presence:", err);
    });

    // Update presence every 3 minutes as backup (WebSocket is primary)
    const presenceInterval = setInterval(() => {
      incidentApi.markPresence(id).catch((err) => {
        // eslint-disable-next-line no-console
        console.error("Failed to mark presence:", err);
      });
    }, 180000); // 3 minutes (increased from 2 min since WebSocket handles this)

    // Cleanup on unmount
    return () => {
      clearInterval(presenceInterval);
      incidentApi.removePresence(id).catch((err) => {
        // eslint-disable-next-line no-console
        console.error("Failed to remove presence:", err);
      });
    };
  }, [id]);

  // Calculate other users (exclude current user)
  const otherUsers = useMemo(() => {
    return presenceData?.data?.filter((u) => u.user_id !== user?.id) || [];
  }, [presenceData, user?.id]);

  const groupedLookupValues = useMemo(() => {
    if (!incident?.lookup_values) return {};
    return incident.lookup_values.reduce(
      (acc, value) => {
        const categoryName = value.category?.name || "Other";
        if (!acc[categoryName]) {
          acc[categoryName] = [];
        }
        acc[categoryName].push(value);
        return acc;
      },
      {} as Record<string, LookupValue[]>,
    );
  }, [incident?.lookup_values]);

  // "Allow multiple values" lookup categories (e.g. Visit Number) render as
  // an accumulating chip list instead of a plain badge. To show the visit
  // date + incident status each value was recorded at (on hover), correlate
  // each value back to the "status_changed" revision that recorded it.
  const { data: statusChangeRevisionsData } = useQuery({
    queryKey: ["incident", id, "revisions", "status_changed"],
    queryFn: () =>
      incidentApi.getRevisions(id!, {
        action_type: "status_changed",
        limit: 200,
      }),
    enabled: !!id,
  });

  const lookupValueVisitInfo = useMemo(() => {
    const map: Record<string, { date: string; status: string }> = {};
    const revisions =
      (statusChangeRevisionsData?.data as IncidentRevision[] | undefined) ?? [];
    for (const rev of revisions) {
      const statusChange = rev.changes?.find(
        (c) => c.field_name === "current_state_id",
      );
      const status = statusChange?.new_value || "";
      for (const change of rev.changes ?? []) {
        if (!change.field_name.startsWith("lookup:") || !change.new_value) {
          continue;
        }
        const key = `${change.field_name}:${change.new_value}`;
        // Multiple revisions can carry the same value (e.g. the same visit
        // number re-entered later) — keep the most recent one.
        if (!map[key] || new Date(rev.created_at) > new Date(map[key].date)) {
          map[key] = { date: rev.created_at, status };
        }
      }
    }
    return map;
  }, [statusChangeRevisionsData]);

  // Parse custom lookup fields from custom_fields JSON
  const customLookupFields = useMemo(() => {
    return parseCustomLookupFields(incident?.custom_fields, lookupCategories);
  }, [incident?.custom_fields, lookupCategories]);

  // Fetch full workflow with states and transitions for visualization
  const { data: fullWorkflowData } = useQuery({
    queryKey: ["admin", "workflow", incident?.workflow?.id],
    queryFn: () => workflowApi.getById(incident!.workflow!.id),
    enabled: !!incident?.workflow?.id,
  });

  // Mutations
  const transitionMutation = useMutation({
    mutationFn: ({
      transitionId,
      comment,
      attachments,
      feedback,
      department_id,
      user_ids,
      field_changes,
      ready_to_close_duration,
    }: {
      transitionId: string;
      comment?: string;
      attachments?: string[];
      feedback?: { rating: number; comment?: string };
      department_id?: string;
      user_ids?: string[];
      field_changes?: Record<string, string>;
      ready_to_close_duration?: string;
    }) =>
      incidentApi.transition(id!, {
        transition_id: transitionId,
        comment,
        attachments,
        feedback: {
          rating: feedbackRating || 0,
          comment: feedback?.comment,
        },
        department_id,
        user_ids,
        field_changes,
        ready_to_close_duration,
        version: incident?.version || 1, // Include current version for optimistic locking
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incident", id] });
      queryClient.invalidateQueries({ queryKey: ["incidents", "stats"] });
      refetchTransitions();
      refetchAttachments();
      setTransitionModalOpen(false);
      setSelectedTransition(null);
      setTransitionComment("");
      setTransitionAttachment([]);

      transitionImageValidation.clearRejected();
      setTransitionFeedbackComment("");
      setTransitionFieldValues({});
      setReadyToCloseDuration("");
      setDepartmentMatchResult(null);
      setUserMatchResult(null);
      setSelectedDepartmentId("");
      setSelectedUserIds([]);
      toast.success(t("incidents.transitionSuccess"));
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        "Failed to execute transition";

      // Check for version conflict
      if (
        errorMessage.includes("conflict") ||
        errorMessage.includes("modified by another user")
      ) {
        toast.error(t("incidents.conflictDetected", "Conflict Detected"), {
          description: t(
            "incidents.incidentModifiedByAnotherUser",
            "This incident was modified by another user. Refreshing...",
          ),
          duration: 5000,
        });

        // Auto-refresh after short delay
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ["incident", id] });
          refetchTransitions();
        }, 1000);
      } else {
        toast.error(t("incidents.transitionFailed", "Transition Failed"), {
          description: errorMessage,
        });
      }
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (data: { content: string; is_internal?: boolean }) =>
      incidentApi.addComment(id!, data),
    onSuccess: () => {
      refetchComments();
      setCommentText("");
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      incidentApi.deleteComment(id!, commentId),
    onSuccess: () => refetchComments(),
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: (file: File) => incidentApi.uploadAttachment(id!, file),
    onSuccess: () => refetchAttachments(),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      incidentApi.deleteAttachment(id!, attachmentId),
    onSuccess: () => refetchAttachments(),
  });

  const assignMutation = useMutation({
    mutationFn: (assigneeId: string) => incidentApi.assign(id!, assigneeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incident", id] });
      setAssignModalOpen(false);
      setSelectedAssignee("");
    },
  });

  // Update closed incident summary (requires 'incidents:edit-closed' permission)
  const updateClosedSummaryMutation = useMutation({
    mutationFn: (description: string) =>
      incidentApi.updateClosedSummary(id!, {
        description,
        reason: "Updated via IMS interface",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incident", id] });
      toast.success(
        t(
          "incidents.summaryUpdatedSuccessfully",
          "Incident summary updated successfully",
        ),
      );
      setIsEditingDescription(false);
      setIsSavingDescription(false);
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.error ||
        error.message ||
        "Failed to update summary";
      toast.error(t("incidents.error", "Error"), {
        description: errorMessage,
      });
      setIsSavingDescription(false);
    },
  });

  const requestInfoMutation = useMutation({
    mutationFn: () => incidentApi.requestCitizenInfo(id!),
    onSuccess: () => {
      toast.success(
        t("incidents.requestInfoSmsSent", "SMS sent successfully to citizen"),
      );
    },
    onError: (err: any) => {
      const errorMsg =
        err.response?.data?.error ||
        t(
          "incidents.requestInfoFailed",
          "Failed to send request for information",
        );
      toast.error(errorMsg);
    },
  });

  const availableTransitions =
    incident?.location?.name != "Default" ? transitionsData?.data || [] : [];
  const history = historyData?.data || [];
  const comments = combinedCommentData || [];

  const attachments = attachmentsData?.data || [];
  const fullWorkflow = fullWorkflowData?.data;

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return "-";
    return showDate(
      new Date(dateStr).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      dateStr,
      true,
    );
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "-";
    return showDate(
      new Date(dateStr).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      dateStr,
    );
  };

  // Helper to check if attachment is an image
  const isImageAttachment = (mimeType: string) => {
    return mimeType.startsWith("image/");
  };

  // Helper to check if attachment is audio
  const isAudioAttachment = (mimeType: string) => {
    return mimeType.startsWith("audio/");
  };

  // Get attachment URL with auth token (forces download via Content-Disposition: attachment)
  const getAttachmentUrl = (attachmentId: string) => {
    const token = localStorage.getItem("token");
    return `${API_URL}/attachments/${attachmentId}?token=${token}`;
  };

  // Get attachment preview URL (inline display via Content-Disposition: inline)
  const getAttachmentPreviewUrl = (attachmentId: string) => {
    const token = localStorage.getItem("token");
    return `${API_URL}/attachments/${attachmentId}/preview?token=${token}`;
  };

  const imageAttachments = attachments.filter((a: IncidentAttachment) =>
    isImageAttachment(a.mime_type),
  );

  // Open image in lightbox
  const openLightbox = (attachment: IncidentAttachment) => {
    const index = imageAttachments.findIndex((a) => a.id === attachment.id);
    setLightboxIndex(index >= 0 ? index : 0);
    setLightboxImage({
      url: getAttachmentPreviewUrl(attachment.id),
      name: attachment.file_name,
      attachment: attachment,
    });
    setLightboxOpen(true);
  };

  const showLightboxAttachmentAt = (index: number) => {
    const attachment = imageAttachments[index];
    if (!attachment) return;
    setLightboxIndex(index);
    setLightboxImage({
      url: getAttachmentPreviewUrl(attachment.id),
      name: attachment.file_name,
      attachment,
    });
  };

  const goToPreviousAttachment = () => {
    if (lightboxIndex > 0) showLightboxAttachmentAt(lightboxIndex - 1);
  };

  const goToNextAttachment = () => {
    if (lightboxIndex < imageAttachments.length - 1) {
      showLightboxAttachmentAt(lightboxIndex + 1);
    }
  };

  // Toggle image selection for comparison
  const toggleCompareSelection = (attachment: IncidentAttachment) => {
    setSelectedForCompare((prev) => {
      const isSelected = prev.some((a) => a.id === attachment.id);
      if (isSelected) {
        return prev.filter((a) => a.id !== attachment.id);
      } else if (prev.length < 2) {
        return [...prev, attachment];
      }
      return prev;
    });
  };

  // Check if attachment is selected for comparison
  const isSelectedForCompare = (attachmentId: string) => {
    return selectedForCompare.some((a) => a.id === attachmentId);
  };

  // Open comparison modal
  const openCompareModal = () => {
    if (selectedForCompare.length === 2) {
      setCompareSliderPosition(50);
      setCompareModalOpen(true);
    }
  };

  // Exit compare mode
  const exitCompareMode = () => {
    setCompareMode(false);
    setSelectedForCompare([]);
    setCompareModalOpen(false);
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    lightboxFullscreen.enterFullscreen();
    return () => {
      lightboxFullscreen.exitFullscreen();
    };
  }, [lightboxOpen]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement) {
          lightboxFullscreen.exitFullscreen();
        } else {
          setLightboxOpen(false);
        }
      } else if (e.key === "ArrowLeft") {
        goToPreviousAttachment();
      } else if (e.key === "ArrowRight") {
        goToNextAttachment();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen, lightboxIndex, imageAttachments]);

  useEffect(() => {
    if (!compareModalOpen) return;
    compareFullscreen.enterFullscreen();
    return () => {
      compareFullscreen.exitFullscreen();
    };
  }, [compareModalOpen]);

  useEffect(() => {
    if (!compareModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement) {
          compareFullscreen.exitFullscreen();
        } else {
          setCompareModalOpen(false);
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [compareModalOpen]);

  const [generatingReport, setGeneratingReport] = useState(false);
  const [includeReportLogs, setIncludeReportLogs] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const handleDownloadReport = async () => {
    if (!id || !incident) return;
    try {
      setGeneratingReport(true);
      const lang = i18n.language.startsWith("ar") ? "ar" : "en";
      const blob = await incidentApi.downloadReport(
        id,
        "pdf",
        lang,
        isEPM940 ? canIncludeReportLogs && includeReportLogs : undefined,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `incident_${incident.incident_number}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setReportModalOpen(false);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to download report:", err);
    } finally {
      setGeneratingReport(false);
    }
  };

  // Nasaq verification: manual-only per Phase 1 - the latest known result is
  // loaded (not re-verified) when the incident is eligible, and a fresh
  // verification only ever runs when the user clicks "Verify Nasaq".
  const isNasaqEligible = !!incident?.classification?.is_nasaq;
  const [verifyingNasaq, setVerifyingNasaq] = useState(false);
  const [nasaqResult, setNasaqResult] =
    useState<NasaqVerificationResult | null>(null);
  const [nasaqError, setNasaqError] = useState<string | null>(null);

  const { data: nasaqLatestResponse } = useQuery({
    queryKey: ["incident-nasaq-verification", id],
    queryFn: () => incidentApi.getNasaqVerification(id!),
    enabled: !!id && isNasaqEligible,
  });

  useEffect(() => {
    if (nasaqLatestResponse?.data) {
      setNasaqResult(nasaqLatestResponse.data);
    }
  }, [nasaqLatestResponse]);

  const handleVerifyNasaq = async () => {
    if (!id) return;
    setVerifyingNasaq(true);
    setNasaqError(null);
    try {
      const response = await incidentApi.verifyNasaq(id);
      setNasaqResult(response.data ?? null);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Nasaq verification failed:", err);
      setNasaqError(
        t(
          "incidents.nasaqVerifyFailed",
          "Nasaq verification could not be completed. Please try again.",
        ),
      );
    } finally {
      setVerifyingNasaq(false);
    }
  };

  type TransitionStepKey =
    | "department"
    | "user"
    | "field_changes"
    | "duration"
    | "attachment"
    | "feedback"
    | "comment";

  // Compute ordered step list from the selected transition config
  const transitionSteps = useMemo((): TransitionStepKey[] => {
    if (!selectedTransition) return [];
    const trans = selectedTransition.transition;
    const steps: TransitionStepKey[] = [];
    if (trans.assign_department_id || trans.auto_detect_department)
      steps.push("department");
    if (
      trans.assign_user_id ||
      ((trans.auto_match_user || trans.manual_select_user) &&
        trans.assignment_roles &&
        trans.assignment_roles.length > 0 &&
        trans.view_assigne_user_list)
    )
      steps.push("user");
    if (trans.field_changes && trans.field_changes.length > 0)
      steps.push("field_changes");
    if (trans.to_state?.is_partial_close) steps.push("duration");
    if (
      selectedTransition.requirements?.some(
        (r) => r.requirement_type === "comment",
      )
    )
      steps.push("comment");
    if (
      selectedTransition.requirements?.some(
        (r) => r.requirement_type === "attachment",
      )
    )
      steps.push("attachment");
    if (
      selectedTransition.requirements?.some(
        (r) => r.requirement_type === "feedback",
      )
    )
      steps.push("feedback");
    return steps;
  }, [selectedTransition]);

  const transitionAttachmentAllowsMultiple = useMemo(
    () =>
      selectedTransition?.requirements?.some(
        (r) => r.requirement_type === "attachment" && r.is_multiple,
      ) ?? false,
    [selectedTransition],
  );

  const closeTransitionModal = () => {
    setTransitionModalOpen(false);
    setSelectedTransition(null);
    setTransitionComment("");
    setTransitionAttachment([]);

    transitionImageValidation.clearRejected();
    setTransitionFeedbackComment("");
    setTransitionFieldValues({});
    setReadyToCloseDuration("");
    setTransitionErrors({});
    setTransitionStep(0);
  };

  const validateCurrentStep = (): boolean => {
    if (!selectedTransition || transitionSteps.length === 0) return true;
    const stepKey = transitionSteps[transitionStep];
    const trans = selectedTransition.transition;
    const newErrors: Record<string, string> = {};

    if (stepKey === "department") {
      if (
        trans.auto_detect_department &&
        !trans.assign_department_id &&
        !selectedDepartmentId
      )
        newErrors.department = t(
          "incidents.departmentSelectionRequired",
          "Please select a department",
        );
    } else if (stepKey === "user") {
      if (
        trans.manual_select_user &&
        trans.assignment_roles &&
        trans.assignment_roles.length > 0 &&
        !trans.assign_user_id &&
        selectedUserIds.length === 0
      )
        newErrors.user = t(
          "incidents.userSelectionRequired",
          "Please select a user to assign",
        );
    } else if (stepKey === "field_changes") {
      const required = trans.field_changes?.filter((f) => f.is_required) || [];
      for (const fc of required) {
        if (!transitionFieldValues[fc.field_name])
          newErrors[fc.field_name] = t(
            "incidents.fieldRequired",
            "{{field}} is required",
            { field: getLocalizedField(fc, "label") || fc.field_name },
          );
      }
    } else if (stepKey === "duration") {
      if (!readyToCloseDuration)
        newErrors.duration = t(
          "incidents.durationRequired",
          "Please select a duration",
        );
    } else if (stepKey === "attachment") {
      if (
        selectedTransition.requirements?.some(
          (r) => r.requirement_type === "attachment" && r.is_mandatory,
        ) &&
        transitionAttachment.length === 0
      ) {
        newErrors.attachment = t(
          "incidents.attachmentRequired",
          "Attachment is required",
        );
      } else if (transitionAttachment.length > 0) {
        const attachmentError =
          validateTransitionAttachments(transitionAttachment);
        if (attachmentError) newErrors.attachment = attachmentError;
      }
    } else if (stepKey === "feedback") {
      if (
        selectedTransition.requirements?.some(
          (r) => r.requirement_type === "feedback" && r.is_mandatory,
        ) &&
        transitionFeedbackComment === ""
      )
        newErrors.feedback = t(
          "incidents.feedbackRequired",
          "Please provide feedback",
        );
    } else if (stepKey === "comment") {
      if (
        selectedTransition.requirements?.some(
          (r) => r.requirement_type === "comment" && r.is_mandatory,
        ) &&
        !transitionComment.trim()
      )
        newErrors.comment = t(
          "incidents.commentRequired",
          "Comment is required",
        );
    }

    setTransitionErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleStepNext = () => {
    if (!validateCurrentStep()) {
      toast.error(
        t(
          "incidents.fixErrorsBeforeSubmit",
          "Please fix the errors before continuing",
        ),
      );
      return;
    }
    setTransitionErrors({});
    if (transitionStep < transitionSteps.length - 1) {
      setTransitionStep((prev) => prev + 1);
    } else {
      executeTransition();
    }
  };

  const handleStepBack = () => {
    setTransitionErrors({});
    setTransitionStep((prev) => Math.max(0, prev - 1));
  };

  const handleTransitionClick = async (transition: AvailableTransition) => {
    setSelectedTransition(transition);
    setTransitionModalOpen(true);
    setTransitionStep(0);
    setDepartmentMatchResult(null);
    setUserMatchResult(null);
    setSelectedDepartmentId("");
    setSelectedUserIds([]);
    setUserSearchQuery("");
    setDeptSearchQuery("");
    setCollapsedDeptIds(new Set());
    setCollapsedUserGroups(new Set());

    // Check if we need to fetch assignment matches
    const trans = transition.transition;
    const needsDeptMatch =
      trans.auto_detect_department && !trans.assign_department_id;
    // Fetch users for both auto_match_user AND manual_select_user
    const needsUserMatch =
      (trans.auto_match_user || trans.manual_select_user) &&
      trans.assignment_roles &&
      trans.assignment_roles.length > 0 &&
      !trans.assign_user_id;

    if ((needsDeptMatch || needsUserMatch) && incident) {
      setMatchLoading(true);
      try {
        // Fetch department matches if needed
        if (needsDeptMatch) {
          const deptResult = await departmentApi.match({
            classification_id: incident.classification?.id,
            location_id: incident.location?.id,
            incident_id: incident.id,
            ...(trans.department_type_filter
              ? {
                  department_type: trans.department_type_filter as
                    | "internal"
                    | "external",
                }
              : {}),
          });
          if (deptResult.success && deptResult.data) {
            setDepartmentMatchResult(deptResult.data);
            // Auto-select if single match — filtered against this incident's
            // MOMRA EEList first (see momraAllowedEEList/isDepartmentMomraAllowed),
            // since the match API itself has no knowledge of custom_fields.eeList
            // and auto-selecting a since-disallowed external entity here would
            // desync selectedDepartmentId from what momraFilteredDepartmentMatch
            // renders as selectable.
            const eligible = deptResult.data.departments.filter((d) =>
              isDepartmentMomraAllowed(d, momraAllowedEEList),
            );
            if (eligible.length === 1) {
              setSelectedDepartmentId(eligible[0].id);
            }
          }
        }

        // Fetch user matches if needed
        if (needsUserMatch) {
          const userResult = await userApi.match({
            role_ids: trans.assignment_roles?.map((r) => r.id),
            classification_id: incident.classification?.id,
            location_id: incident.location?.id,
            department_id: incident.department?.id,
          });
          if (userResult.success && userResult.data) {
            setUserMatchResult(userResult.data);
            // Auto-select if only one user matches (both auto_match and manual_select modes)
            if (
              userResult.data.single_match &&
              userResult.data.matched_user_id
            ) {
              setSelectedUserIds([userResult.data.matched_user_id]);
            }
          }
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to fetch assignment matches:", error);
      } finally {
        setMatchLoading(false);
      }
    }
  };

  // Auto-open reopen transition modal when navigated with ?action=reopen
  useEffect(() => {
    if (searchParams.get("action") !== "reopen") return;
    if (!availableTransitions.length) return;
    const reopenTransition = availableTransitions.find(
      (t) => t.transition.is_reopen && t.can_execute,
    );
    if (reopenTransition) {
      handleTransitionClick(reopenTransition as any);
    }
    // Clear the param so it doesn't re-trigger
    setSearchParams({}, { replace: true });
  }, [availableTransitions, searchParams]);

  const evaluateReplaceButton = () => {
    if (selectedImage && selectedImage.uploaded_by?.id === user?.id) {
      return true;
    }
    return false;
  };

  const evaluateSaveAsCopyButton = () => {
    return true;
  };

  const replaceImage = async (editedImage: string) => {
    setOpenImageEditor(true); // Keep modal or indicator if loading

    try {
      // Convert dataURL to File
      const response = await fetch(editedImage);
      const blob = await response.blob();
      const file = new File([blob], `edited_${Date.now()}.png`, {
        type: "image/png",
      });

      // Upload to incident
      incidentApi.deleteAttachment(incident?.id || "", selectedImage?.id ?? "");
      await incidentApi.uploadAttachment(incident?.id || "", file);
      refetchAttachments();

      toast.success(
        t(
          "incidents.attachmentUploaded",
          "Edited image saved as new attachment",
        ),
      );
      setOpenImageEditor(false);
      refetch(); // Reload incident data to show new attachment
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to save edited image:", error);
      toast.error(t("incidents.saveFailed"));
      setOpenImageEditor(false);
    }
  };

  const saveAsCopy = async (editedImage: string) => {
    setOpenImageEditor(true); // Keep modal or indicator if loading

    try {
      // Convert dataURL to File
      const response = await fetch(editedImage);
      const blob = await response.blob();
      const file = new File([blob], `edited_${Date.now()}.png`, {
        type: "image/png",
      });

      // Upload to incident
      await incidentApi.uploadAttachment(id!, file);
      refetchAttachments();
      toast.success(
        t(
          "incidents.attachmentUploaded",
          "Edited image saved as new attachment",
        ),
      );
      setOpenImageEditor(false);
      refetch(); // Reload incident data to show new attachment
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to save edited image:", error);
      toast.error(t("incidents.saveFailed", "Failed to save edited image"));
      setOpenImageEditor(false);
    }
  };

  const canEdit = useMemo(() => {
    if (!incident) return false;
    const roles = incident.current_state?.editable_roles ?? [];
    const userRoles = user?.roles?.map((role) => role?.id) ?? [];

    return (
      roles.length === 0 || roles.some((r: any) => userRoles.includes(r.id))
    );
  }, [incident, user]);

  const executeTransition = async () => {
    if (!selectedTransition) return;

    // Check if comment is required
    const requiresComment = selectedTransition.requirements?.some(
      (r) => r.requirement_type === "comment" && r.is_mandatory,
    );

    // Check if attachment is required
    const requiresAttachment = selectedTransition.requirements?.some(
      (r) => r.requirement_type === "attachment" && r.is_mandatory,
    );

    // Check if feedback is required
    // const requiresFeedback = selectedTransition.requirements?.some(
    //   r => r.requirement_type === 'feedback' && r.is_mandatory
    // );

    const newTransitionErrors: Record<string, string> = {};

    if (requiresComment && !transitionComment.trim())
      newTransitionErrors.comment = t(
        "incidents.commentRequired",
        "Comment is required",
      );

    if (requiresAttachment && transitionAttachment.length === 0)
      newTransitionErrors.attachment = t(
        "incidents.attachmentRequired",
        "Attachment is required",
      );

    // Validate duration when required (ready-to-close or partial-close)
    if (isDurationTransition && !readyToCloseDuration)
      newTransitionErrors.duration = t(
        "incidents.durationRequired",
        "Please select a duration",
      );

    // Validate required field changes
    const requiredFieldChanges =
      selectedTransition.transition.field_changes?.filter(
        (f) => f.is_required,
      ) || [];
    for (const fc of requiredFieldChanges) {
      if (!transitionFieldValues[fc.field_name])
        newTransitionErrors[fc.field_name] = t(
          "incidents.fieldRequired",
          "{{field}} is required",
          { field: getLocalizedField(fc, "label") || fc.field_name },
        );
    }

    // Validate department selection when auto-detect is on: block if no department selected
    // (covers: 0 results found, multiple results but none chosen, or result still loading)
    const trans = selectedTransition.transition;
    if (
      trans.auto_detect_department &&
      !trans.assign_department_id &&
      !selectedDepartmentId
    ) {
      const noDeptAvailable =
        departmentMatchResult && departmentMatchResult.departments.length === 0;
      newTransitionErrors.department = noDeptAvailable
        ? t(
            "incidents.noDepartmentAssigned",
            "No department assigned - Contact administrator for this",
          )
        : t(
            "incidents.departmentSelectionRequired",
            "Please select a department",
          );
    }

    // Validate user selection when manual_select_user is on: block if no user selected
    // (covers: 0 users found, multiple but none chosen, or result still loading)
    if (
      trans.manual_select_user &&
      trans.assignment_roles &&
      trans.assignment_roles.length > 0 &&
      !trans.assign_user_id &&
      selectedUserIds.length === 0
    ) {
      newTransitionErrors.user = t(
        "incidents.userSelectionRequired",
        "Please select a user to assign",
      );
    }

    if (Object.keys(newTransitionErrors).length > 0) {
      setTransitionErrors(newTransitionErrors);
      return;
    }
    setTransitionErrors({});

    try {
      let attachmentIds: string[] | undefined;

      // Upload attachment first if provided
      if (transitionAttachment.length > 0) {
        setTransitionUploading(true);
        const uploadResults = await Promise.all(
          transitionAttachment.map((file) =>
            incidentApi.uploadAttachment(id!, file),
          ),
        );
        setTransitionUploading(false);

        attachmentIds = uploadResults
          .map((uploadResult) => uploadResult.data?.id)
          .filter((id): id is string => Boolean(id));
      }

      // Determine assignment IDs
      let departmentId: string | undefined;

      // Department assignment
      if (trans.assign_department_id) {
        // Static assignment
        departmentId = trans.assign_department_id;
      } else if (trans.auto_detect_department && selectedDepartmentId) {
        // Auto-detect with selection
        departmentId = selectedDepartmentId;
      }

      // User assignment — static assign_user_id is handled server-side from transition config
      const userIds =
        (trans.manual_select_user || trans.auto_match_user) &&
        selectedUserIds.length > 0
          ? selectedUserIds
          : undefined;

      transitionMutation.mutate({
        transitionId: selectedTransition.transition.id,
        comment: transitionComment || undefined,
        attachments: attachmentIds,
        feedback: transitionFeedbackComment
          ? {
              rating: 0,
              comment: transitionFeedbackComment || undefined,
            }
          : undefined,
        department_id: departmentId,
        user_ids: userIds,
        field_changes:
          Object.keys(transitionFieldValues).length > 0
            ? transitionFieldValues
            : undefined,
        ready_to_close_duration: readyToCloseDuration || undefined,
      });
    } catch {
      setTransitionUploading(false);
      toast.error(
        t(
          "incidents.attachmentUploadFailed",
          "Failed to upload attachment. Please try again.",
        ),
      );
    }
  };

  const getHistoryById = (id: string) => {
    return history.find((h: any) => h.id === id);
  };

  const { data: commentTemplatesData } = useQuery({
    queryKey: ["comment-templates", selectedTransition?.transition.id],
    queryFn: () =>
      commentTemplateApi.listByTransition(selectedTransition!.transition.id),
    enabled: !!selectedTransition?.transition.id,
  });

  const { data: feedbackTemplatesData } = useQuery({
    queryKey: ["feedback-templates", selectedTransition?.transition.id],
    queryFn: () =>
      feedbackTemplateApi.listByTransition(selectedTransition!.transition.id),
    enabled: !!selectedTransition?.transition.id,
  });

  const { data: sourceData } = useQuery({
    queryKey: ["lookups", "categories"],
    queryFn: async () => {
      const categories = await lookupApi.listCategories();
      return (
        (categories.data || []).find((cat) => cat.code === "SOURCE") || null
      );
    },
  });

  const commentTemplates = commentTemplatesData?.data || [];
  const feedbackTemplates = feedbackTemplatesData?.data || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-[hsl(var(--primary)/0.1)] rounded-2xl mb-4">
            <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-[hsl(var(--muted-foreground))]">
            {t("incidents.loadingIncident")}
          </p>
        </div>
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-12 shadow-sm">
        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-[hsl(var(--destructive)/0.1)] rounded-2xl flex items-center justify-center mb-4">
            <XCircle className="w-8 h-8 text-[hsl(var(--destructive))]" />
          </div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
            {t("incidents.incidentNotFound")}
          </h3>
          <p className="text-[hsl(var(--muted-foreground))] mb-6">
            {t("incidents.incidentNotFoundDesc")}
          </p>
          <Button
            size="xl"
            onClick={() => navigate("/incidents")}
            icon={<ArrowLeft className="w-4 h-4" />}
          >
            {t("incidents.backToIncidents")}
          </Button>
        </div>
      </div>
    );
  }

  const reporterName =
    [
      incident.reporter?.first_name,
      incident.reporter?.middle_name,
      incident.reporter?.last_name,
    ]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(" ") ||
    incident.reporter?.username ||
    incident.reporter_name ||
    t("common.unknown", "Unknown");

  const generatedTitle = generateRecordTitle({
    classification: incident.classification,
    location: incident.location,
    city: incident.city,
    address: incident.address,
  });

  const customFields = incident?.custom_fields
    ? JSON.parse(incident.custom_fields)
    : null;

  const momra_ref = customFields?.momra_incident_no;

  return (
    <div className="space-y-6">
      {/* Presence Indicator - Show who else is viewing this incident */}
      {otherUsers.length > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-500 rounded-lg p-4 shadow-sm animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <div className="relative">
                <Users className="h-6 w-6 text-yellow-600" />
                <span className="absolute -top-1 -right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-yellow-500 items-center justify-center text-[10px] text-white font-bold">
                    {otherUsers.length}
                  </span>
                </span>
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-semibold text-yellow-900">
                  {otherUsers.length === 1
                    ? t("incidents.alsoViewing")
                    : t("incidents.usersViewing", { count: otherUsers.length })}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {otherUsers.map((u, idx) => (
                    <div
                      key={u.user_id || idx}
                      className="flex items-center gap-1.5 bg-yellow-100 px-2.5 py-1 rounded-full"
                    >
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-xs font-medium text-yellow-900">
                        {u.user_name ||
                          u.user_email ||
                          t("incidents.unknownUser")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-xs text-yellow-700 mt-1.5 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                {t("incidents.liveCollaborationActiveChangesMayOccurIn")}
              </p>
            </div>
          </div>
        </div>
      )}

      {disableApproveTransition && (
        <div className="w-full mb-3">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
            <div className="flex-shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="text-sm">
              <div className="font-medium">
                {t(
                  "incidents.outsideBoundaryTitle",
                  "Outside Location Boundary",
                )}
              </div>
              <div className="mt-1">
                {t(
                  "incidents.outsideBoundary",
                  "Incident appears outside the defined location boundary — approvals disabled",
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <button
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/incidents");
              }
            }}
            className="flex items-center gap-1 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] mb-3 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("incidents.backToIncidents")}
          </button>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-sm font-medium text-[hsl(var(--primary))]">
              {incident.incident_number}
            </span>
            {incident.current_state && (
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"
                style={{
                  backgroundColor: incident.current_state.color
                    ? `${incident.current_state.color}20`
                    : "hsl(var(--muted))",
                  color:
                    incident.current_state.color || "hsl(var(--foreground))",
                }}
              >
                {getLocalizedName(incident.current_state)}
              </span>
            )}
            {incident.sla_breached && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-red-500/10 text-red-600">
                <AlertTriangle className="w-3 h-3" />
                {t("incidents.slaBreached")}
              </span>
            )}
            {incident.ready_to_close_expires_at &&
              incident.current_state?.is_ready_to_close &&
              (() => {
                const hoursLeft =
                  (new Date(incident.ready_to_close_expires_at).getTime() -
                    Date.now()) /
                  (1000 * 60 * 60);
                const urgent = hoursLeft > 0 && hoursLeft <= 24;
                return (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${urgent ? "bg-amber-500/20 text-amber-700 animate-pulse" : "bg-amber-500/10 text-amber-600"}`}
                  >
                    <Clock className="w-3 h-3" />
                    {urgent
                      ? `RTC expires in ${Math.floor(hoursLeft)}h ${Math.round((hoursLeft % 1) * 60)}m`
                      : `${t("incidents.expiresAt") || "Expires"}: ${showDate(new Date(incident.ready_to_close_expires_at).toLocaleDateString(undefined, { calendar: "gregory" }), incident.ready_to_close_expires_at)}`}
                  </span>
                );
              })()}
            {incident.partial_close_expires_at &&
              incident.current_state?.is_partial_close &&
              (() => {
                const hoursLeft =
                  (new Date(incident.partial_close_expires_at).getTime() -
                    Date.now()) /
                  (1000 * 60 * 60);
                const urgent = hoursLeft > 0 && hoursLeft <= 24;
                return (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${urgent ? "bg-orange-500/20 text-orange-700 animate-pulse" : "bg-orange-500/10 text-orange-600"}`}
                  >
                    <Clock className="w-3 h-3" />
                    {urgent
                      ? `${t("incidents.partialCloseExpiringIn", "Partial Close — Expiring in")}${Math.floor(hoursLeft)}h ${Math.round((hoursLeft % 1) * 60)}m`
                      : `${t("incidents.expiresAt") || "Expires"}: ${showDate(new Date(incident.partial_close_expires_at).toLocaleDateString(undefined, { calendar: "gregory" }), incident.partial_close_expires_at)}`}
                  </span>
                );
              })()}
          </div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
            {generatedTitle}
          </h1>

          {/* Converted Request Link */}
          {incident.converted_request_id && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                {t("incidents.convertedTo", "Converted to")}:
              </span>
              <Link
                to={`/requests/${incident.converted_request_id}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {incident.converted_request?.incident_number ||
                  t("incidents.viewRequest", "View Request")}
              </Link>
            </div>
          )}

          {/* Linked Complaint */}
          {incident.complaint?.id && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className="text-sm text-[hsl(var(--muted-foreground))]">
                {t("incidents.linkedComplaint", "Linked Complaint")}:
              </span>
              <Link
                to={`/complaints/${incident.complaint.id}`}
                title={incident.complaint.title}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-700 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {incident.complaint.incident_number ||
                  t("incidents.viewComplaint", "View Complaint")}
              </Link>
              {(incident.complaint.state_name ||
                incident.complaint.state_name_ar) && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]">
                  {i18n.language === "ar" && incident.complaint.state_name_ar
                    ? incident.complaint.state_name_ar
                    : incident.complaint.state_name}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(canViewAllIncidents() ||
            incident?.assignees?.some((assignee) => assignee.id === user?.id) ||
            incident?.assignee?.id === user?.id) && (
            <>
              {(!incident?.is_merged ||
                (incident?.is_merged &&
                  incident?.master_incident_id === incident?.id)) &&
                availableTransitions
                  .filter((t) => t.can_execute)
                  .map((transition: any) => (
                    <Button
                      key={transition.transition.id}
                      variant="outline"
                      size="lg"
                      onClick={() => handleTransitionClick(transition)}
                      icon={<Play className="w-4 h-4" />}
                      disabled={
                        transition.transition.name?.toLowerCase() ===
                          "approve" && disableApproveTransition
                      }
                    >
                      {getLocalizedName(transition.transition)}
                    </Button>
                  ))}
              {(!incident.record_type || incident.record_type === "incident") &&
                canConvertToRequest &&
                incident?.location?.name != "Default" && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setConvertModalOpen(true)}
                    icon={<ArrowRightLeft className="w-4 h-4" />}
                  >
                    {t("incidents.convertToRequest", "Convert to Request")}
                  </Button>
                )}
            </>
          )}
          {(isSuperAdmin ||
            hasPermission(PERMISSIONS.INCIDENTS_REQUEST_INFO)) && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => requestInfoMutation.mutate()}
              loading={requestInfoMutation.isPending}
              icon={<Send className="w-4 h-4" />}
            >
              {t("incidents.requestInfo", "Request Information")}
            </Button>
          )}
          {canViewReports && (
            <Button
              variant="outline"
              size="lg"
              onClick={() =>
                isEPM940 ? setReportModalOpen(true) : handleDownloadReport()
              }
              disabled={!isEPM940 && generatingReport}
              icon={
                !isEPM940 && generatingReport ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )
              }
            >
              {!isEPM940 && generatingReport
                ? t("incidents.generating", "Generating...")
                : t("incidents.downloadReport", "Download Report")}
            </Button>
          )}
          {canShareIncident && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShareModalOpen(true)}
              icon={<Share2 className="w-4 h-4" />}
            >
              {t("incidents.sharePdf")}
            </Button>
          )}
          <Button
            className="text-muted-foreground"
            variant="ghost"
            size="lg"
            onClick={() => refetch()}
            loading={isRefetching}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            {t("incidents.refresh")}
          </Button>
          {canEditIncident && canEdit && (
            <Button
              className="text-muted-foreground"
              variant="ghost"
              size="lg"
              icon={<Edit2 className="w-4 h-4" />}
              onClick={() => navigate(`/incidents/${incident.id}/edit`)}
            >
              {t("incidents.edit")}
            </Button>
          )}
          {/* Show unmerge button if this incident is a child (merged into another) */}
          {canCloneIncident && (
            <Button
              className="text-muted-foreground"
              variant="ghost"
              size="lg"
              icon={<Copy className="w-4 h-4" />}
              onClick={() => navigate(`/incidents/${incident.id}/clone`)}
            >
              {t("incidents.clone")}
            </Button>
          )}
          {canMergeIncidents && incident?.is_merged && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setUnmergeModalOpen(true);
              }}
              icon={<ArrowRightLeft className="w-4 h-4" />}
            >
              {t("incidents.merge.unmerge")}
            </Button>
          )}
          {/* Show bulk unmerge button if this incident is a master (has merged children) */}
          {canMergeIncidents && mergedIncidents.length > 0 && (
            <>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setShowMergedIncidents(!showMergedIncidents)}
                icon={<Users className="w-4 h-4" />}
              >
                {t("incidents.merge.mergedIncidents")} ({mergedIncidents.length}
                )
              </Button>
              {showMergedIncidents && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setBulkUnmergeModalOpen(true);
                    setSelectedForUnmerge(
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      new Set(mergedIncidents.map((m: any) => m.id)),
                    );
                  }}
                  icon={<ArrowRightLeft className="w-4 h-4" />}
                >
                  {t("incidents.merge.bulkUnmerge")} ({mergedIncidents.length})
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Ready-to-Close pre-expiry warning banner */}
      {incident.ready_to_close_expires_at &&
        incident.current_state?.is_ready_to_close &&
        (() => {
          const expiresAt = new Date(incident.ready_to_close_expires_at);
          const hoursLeft =
            (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60);
          if (hoursLeft <= 0 || hoursLeft > 24) return null;
          const h = Math.floor(hoursLeft);
          const m = Math.round((hoursLeft % 1) * 60);
          return (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 shadow-sm">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-amber-800">
                  {t("incidents.readyToCloseExpiringIn")}
                  {h}h {m}m
                </p>
                <p className="text-sm text-amber-700 mt-0.5">
                  {t("incidents.thisIncidentWillAutomaticallyRevertIfNot")}{" "}
                  <strong>
                    {showDate(
                      expiresAt.toLocaleString(undefined, {
                        calendar: "gregory",
                      }),
                      incident.ready_to_close_expires_at,
                      true,
                    )}
                  </strong>
                  .
                  {incident.ready_to_close_duration &&
                    ` Duration selected: ${incident.ready_to_close_duration}.`}
                </p>
              </div>
            </div>
          );
        })()}

      {/* Partial Close pre-expiry warning banner */}
      {incident.partial_close_expires_at &&
        incident.current_state?.is_partial_close &&
        (() => {
          const expiresAt = new Date(incident.partial_close_expires_at);
          const hoursLeft =
            (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60);
          if (hoursLeft <= 0 || hoursLeft > 24) return null;
          const h = Math.floor(hoursLeft);
          const m = Math.round((hoursLeft % 1) * 60);
          return (
            <div className="bg-orange-50 border border-orange-300 rounded-xl p-4 flex items-start gap-3 shadow-sm">
              <AlertTriangle className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-orange-800">
                  {t(
                    "incidents.partialCloseExpiringIn",
                    "Partial Close — Expiring in",
                  )}
                  {h}h {m}m
                </p>
                <p className="text-sm text-orange-700 mt-0.5">
                  {t("incidents.thisIncidentWillAutomaticallyRevertIfNot")}{" "}
                  <strong>
                    {showDate(
                      expiresAt.toLocaleString(undefined, {
                        calendar: "gregory",
                      }),
                      incident.partial_close_expires_at,
                      true,
                    )}
                  </strong>
                  .
                  {incident.partial_close_duration &&
                    ` Duration selected: ${incident.partial_close_duration}.`}
                </p>
              </div>
            </div>
          );
        })()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {t("incidents.description")}
              </h3>
              {/* Edit button for closed incidents (requires permission) */}
              {incident.current_state?.state_type === "terminal" &&
                hasPermission(PERMISSIONS.INCIDENTS_EDIT_CLOSED) && (
                  <button
                    onClick={() => {
                      setEditedDescription(incident.description || "");
                      setIsEditingDescription(true);
                    }}
                    className="p-2 hover:bg-[hsl(var(--muted))] rounded-lg transition-colors"
                    title={t("incidents.editDescription")}
                    disabled={isSavingDescription}
                  >
                    <Edit2 className="w-4 h-4 text-[hsl(var(--foreground))]" />
                  </button>
                )}
            </div>
            {isEditingDescription ? (
              <textarea
                value={editedDescription}
                onChange={(e) => setEditedDescription(e.target.value)}
                onBlur={() => {
                  if (editedDescription !== incident.description) {
                    setIsSavingDescription(true);
                    updateClosedSummaryMutation.mutate(editedDescription);
                  } else {
                    setIsEditingDescription(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setEditedDescription(incident.description || "");
                    setIsEditingDescription(false);
                  }
                }}
                autoFocus
                disabled={isSavingDescription}
                className="w-full min-h-[120px] p-3 border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--background))] text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary))] resize-none"
                placeholder={t("incidents.enterDescription")}
              />
            ) : (
              <p className="text-[hsl(var(--foreground))] whitespace-pre-wrap">
                {incident.description ? (
                  <RenderWithIncidentMentions text={incident.description} />
                ) : (
                  t("incidents.noDescription")
                )}
              </p>
            )}
            {isSavingDescription && (
              <div className="flex items-center gap-2 mt-2 text-xs text-[hsl(var(--muted-foreground))]">
                <RefreshCw className="w-3 h-3 animate-spin" />
                {t("users.saving")}
              </div>
            )}
          </div>

          {/* Keyed by incident so a revealed reporter never carries over to another incident. */}
          {isNazahaClient && (
            <NazahaIncidentDetails key={incident.id} incident={incident} />
          )}

          <NearbyIncidents
            incidentId={incident.id}
            latitude={incident.latitude}
            longitude={incident.longitude}
            classificationId={incident.classification?.id}
            incidentNumber={incident.incident_number}
          />

          {/* Merged Incidents Section */}
          {showMergedIncidents && mergedIncidents.length > 0 && (
            <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={
                      selectedForUnmerge.size === mergedIncidents.length &&
                      mergedIncidents.length > 0
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedForUnmerge(
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          new Set(mergedIncidents.map((m: any) => m.id)),
                        );
                      } else {
                        setSelectedForUnmerge(new Set());
                      }
                    }}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                    {t("incidents.merge.mergedIncidents")}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {selectedForUnmerge.size > 0 && (
                    <Button
                      variant="destructive"
                      size="lg"
                      onClick={() => setBulkUnmergeModalOpen(true)}
                    >
                      {t("incidents.merge.confirmUnmerge")} (
                      {selectedForUnmerge.size})
                    </Button>
                  )}
                  <button
                    onClick={() => setShowMergedIncidents(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                {mergedIncidents.map((merged) => (
                  <div
                    key={merged.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border"
                  >
                    <div className="flex items-center gap-3 flex-1">
                      <input
                        type="checkbox"
                        checked={selectedForUnmerge.has(merged.id)}
                        onChange={(e) => {
                          const next = new Set(selectedForUnmerge);
                          if (e.target.checked) {
                            next.add(merged.id);
                          } else {
                            next.delete(merged.id);
                          }
                          setSelectedForUnmerge(next);
                        }}
                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                      />
                      <div className="flex-1">
                        <Link
                          to={`/incidents/${merged.id}`}
                          className="font-medium text-[hsl(var(--primary))] hover:underline"
                        >
                          {merged.incident_number} - {merged.title}
                        </Link>
                        <p className="text-sm text-gray-500 mt-1">
                          {t("incidents.status")}:{" "}
                          {getLocalizedName(merged.current_state)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => {
                        navigate(`/incidents/${merged.id}`);
                      }}
                    >
                      {t("common.view")}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm overflow-hidden">
            <div className="flex border-b border-[hsl(var(--border))] overflow-x-auto">
              <button
                onClick={() => setActiveTab("activity")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "activity"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <Clock className="w-4 h-4" />
                  {t("incidents.activity")}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("comments")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "comments"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  {t("incidents.comments")} ({comments.length})
                </span>
              </button>
              <button
                onClick={() => setActiveTab("attachments")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "attachments"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <Paperclip className="w-4 h-4" />
                  {t("incidents.attachments")} ({attachments.length})
                </span>
              </button>
              {isNasaqEligible &&
                (isSuperAdmin ||
                  hasPermission(PERMISSIONS.INCIDENTS_VERIFY_NASAQ)) && (
                  <button
                    onClick={() => setActiveTab("nasaq")}
                    className={cn(
                      "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                      activeTab === "nasaq"
                        ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                        : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                    )}
                  >
                    <span className="flex items-center justify-center gap-2">
                      <ShieldCheck className="w-4 h-4" />
                      {t("incidents.nasaqInformation")}
                    </span>
                  </button>
                )}
              <button
                onClick={() => setActiveTab("revisions")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "revisions"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <History className="w-4 h-4" />
                  {t("incidents.revisions")}
                </span>
              </button>
              {hasPermission(PERMISSIONS.NOTIFICATIONS_READ) && (
                <button
                  onClick={() => setActiveTab("communications")}
                  className={cn(
                    "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                    activeTab === "communications"
                      ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                      : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                  )}
                >
                  <span className="flex items-center justify-center gap-2">
                    <Mail className="w-4 h-4" />
                    {t("incidents.communications", "Communication")}
                  </span>
                </button>
              )}
              {hasPermission(PERMISSIONS.ESCALATION_LOGS_VIEW) && (
                <button
                  onClick={() => setActiveTab("escalation-log")}
                  className={cn(
                    "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                    activeTab === "escalation-log"
                      ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                      : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                  )}
                >
                  <span className="flex items-center justify-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    {t("escalation.tabs.breachLog", "Escalation Log")}
                  </span>
                </button>
              )}
              <button
                onClick={() => setActiveTab("dispatch-log")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "dispatch-log"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <ScrollText className="w-4 h-4" />
                  {t("dispatcher.incidentDispatchLog", "Incident Dispatch Log")}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("rejections")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "rejections"
                    ? "text-[hsl(var(--destructive))] border-b-2 border-[hsl(var(--destructive))] bg-[hsl(var(--destructive)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <XCircle className="w-4 h-4" />
                  {t("incidents.rejectionHistory")}
                  {(rejectionLogsData?.data?.length ?? 0) > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]">
                      {rejectionLogsData?.data?.length}
                    </span>
                  )}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("ai-quality")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "ai-quality"
                    ? "text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 dark:text-emerald-400"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <Bot className="w-4 h-4" />
                  {t("incidents.aiQuality")}
                  {aiQualityData?.data && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                      1
                    </span>
                  )}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("linked-systems")}
                className={cn(
                  "flex-1 min-w-fit px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                  activeTab === "linked-systems"
                    ? "text-[hsl(var(--primary))] border-b-2 border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]",
                )}
              >
                <span className="flex items-center justify-center gap-2">
                  <ArrowRightLeft className="w-4 h-4" />
                  {t("incidents.linkedSystems")}
                  {bridges.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]">
                      {bridges.length}
                    </span>
                  )}
                </span>
              </button>
            </div>

            <div className="p-4">
              {/* Activity Tab */}
              {activeTab === "activity" && (
                <div className="space-y-4">
                  {history.length === 0 ? (
                    <p className="text-center text-[hsl(var(--muted-foreground))] py-8">
                      {t("incidents.noActivity")}
                    </p>
                  ) : (
                    <div className="relative">
                      <div className="absolute left-4 rtl:right-4 top-0 bottom-0 w-0.5 bg-[hsl(var(--border))]" />
                      {history.map((item: TransitionHistory, index: number) => (
                        <div
                          key={item.id}
                          className="relative pl-10 rtl:pl-0 rtl:pr-10 pb-6"
                        >
                          <div
                            className={cn(
                              "absolute left-2 rtl:right-2 w-5 h-5 rounded-full flex items-center justify-center",
                              index === 0
                                ? "bg-[hsl(var(--primary))]"
                                : "bg-[hsl(var(--muted))]",
                            )}
                          >
                            <ChevronRight
                              className={cn(
                                "w-3 h-3 rtl:-rotate-180",
                                index === 0
                                  ? "text-white"
                                  : "text-[hsl(var(--muted-foreground))]",
                              )}
                            />
                          </div>
                          <div className="bg-[hsl(var(--muted)/0.3)] rounded-lg p-4">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="min-w-0 flex-1 wrap-break-word">
                                <bdi className="font-medium text-[hsl(var(--foreground))]">
                                  {getLocalizedName(item.transition) ||
                                    t("incidents.stateChanged")}
                                </bdi>
                                <span className="text-[hsl(var(--muted-foreground))] mx-2">
                                  {t("incidents.by")}
                                </span>
                                <bdi className="font-medium text-[hsl(var(--foreground))]">
                                  {item.performed_by?.first_name ||
                                    item.performed_by?.username ||
                                    t("incidents.system")}
                                </bdi>
                                {item.performed_by && (
                                  <span className="text-xs text-[hsl(var(--muted-foreground))] ms-2">
                                    (
                                    <bdi>
                                      {(() => {
                                        const u = users.find(
                                          (user) =>
                                            user.id === item.performed_by?.id,
                                        );
                                        return (
                                          getLocalizedName(u?.department) ||
                                          getLocalizedName(
                                            u?.departments?.[0],
                                          ) ||
                                          getLocalizedName(
                                            item.performed_by?.department,
                                          ) ||
                                          getLocalizedName(
                                            item.performed_by?.departments?.[0],
                                          ) ||
                                          "-"
                                        );
                                      })()}
                                    </bdi>
                                    )
                                  </span>
                                )}
                              </div>
                              <span className="shrink-0 text-xs text-[hsl(var(--muted-foreground))]">
                                {formatDateTime(item.transitioned_at)}
                              </span>
                            </div>
                            {item.from_state && item.to_state && (
                              <div className="flex items-center gap-2 text-sm">
                                <span
                                  className="px-2 py-0.5 rounded text-xs font-medium"
                                  style={{
                                    backgroundColor: item.from_state.color
                                      ? `${item.from_state.color}20`
                                      : "hsl(var(--muted))",
                                    color:
                                      item.from_state.color ||
                                      "hsl(var(--foreground))",
                                  }}
                                >
                                  {getLocalizedName(item.from_state)}
                                </span>
                                <ChevronRight className="w-4 h-4 text-[hsl(var(--muted-foreground))] rtl:-rotate-180" />
                                <span
                                  className="px-2 py-0.5 rounded text-xs font-medium"
                                  style={{
                                    backgroundColor: item.to_state.color
                                      ? `${item.to_state.color}20`
                                      : "hsl(var(--muted))",
                                    color:
                                      item.to_state.color ||
                                      "hsl(var(--foreground))",
                                  }}
                                >
                                  {getLocalizedName(item.to_state)}
                                </span>
                              </div>
                            )}
                            {item.comment && (
                              <p className="mt-2 text-sm text-[hsl(var(--foreground))] italic">
                                <RenderWithIncidentMentions
                                  text={item.comment}
                                />
                              </p>
                            )}
                            {item.feedbacks?.comment && (
                              <p className="mt-2 text-sm text-[hsl(var(--foreground))] italic">
                                "
                                <RenderWithIncidentMentions
                                  text={item.feedbacks.comment}
                                />
                                "
                              </p>
                            )}
                            {item.feedbacks?.rating > 0 &&
                              item.transition?.is_final_close && (
                                <div className="flex items-center gap-1 mt-2">
                                  {[...Array(5).keys()].map((i) => (
                                    <Star
                                      fill={
                                        i <= item.feedbacks?.rating
                                          ? "#FFD700"
                                          : "#CCC"
                                      }
                                      name={
                                        i <= item.feedbacks?.rating
                                          ? "star"
                                          : "star-outline"
                                      }
                                      size={20}
                                      color={
                                        i <= item.feedbacks?.rating
                                          ? "#FFD700"
                                          : "#CCC"
                                      }
                                    />
                                  ))}
                                </div>
                              )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {nearbyIncidentsEnabled &&
                    (recurrenceLoading ||
                      recurrenceError ||
                      recurrenceData) && (
                      <div className="space-y-4">
                        {Boolean(recurrenceData?.total_items) && (
                          <section className="rounded-lg border border-amber-500/40 bg-[hsl(var(--card))] p-4">
                            <div className="flex items-start gap-3">
                              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-amber-500">
                                <AlertTriangle className="h-5 w-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-semibold text-[hsl(var(--foreground))]">
                                    {t("incidents.locationRecurrence.title")} :
                                  </h3>
                                  {recurrenceData && (
                                    <span className="text-sm font-medium text-[hsl(var(--foreground))]">
                                      {t(
                                        recurrenceData.total_items === 1
                                          ? "incidents.locationRecurrence.oneOccurrence"
                                          : "incidents.locationRecurrence.multipleOccurrences",
                                        { count: recurrenceData.total_items },
                                      )}
                                    </span>
                                  )}
                                  <span className="rounded-full border border-amber-500/50 px-2.5 py-1 text-xs font-medium text-amber-500">
                                    {t(
                                      "incidents.locationRecurrence.recurrenceOf",
                                      {
                                        incidentNumber:
                                          incident.incident_number,
                                      },
                                    )}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">
                                  {t(
                                    "incidents.locationRecurrence.coordinates",
                                    {
                                      radius: recurrenceRadiusMeters,
                                      latitude: incident.latitude?.toFixed(6),
                                      longitude: incident.longitude?.toFixed(6),
                                    },
                                  )}
                                </p>
                              </div>
                            </div>
                          </section>
                        )}

                        <section className="rounded-lg border border-[hsl(var(--border))] bg-background p-4">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Calendar className="h-5 w-5 text-teal-500" />
                              <h3 className="font-semibold uppercase text-[hsl(var(--foreground))]">
                                {t(
                                  "incidents.locationRecurrence.inspectionHistory",
                                )}
                              </h3>
                            </div>
                            <span className="text-xs text-[hsl(var(--muted-foreground))]">
                              {t("incidents.locationRecurrence.radius", {
                                radius: recurrenceRadiusMeters,
                              })}
                            </span>
                          </div>

                          {recurrenceLoading ? (
                            <p className="py-3 text-sm text-[hsl(var(--muted-foreground))]">
                              {t("common.loading")}
                            </p>
                          ) : recurrenceError ? (
                            <p className="py-3 text-sm text-red-500">
                              {t("incidents.locationRecurrence.error")}
                            </p>
                          ) : recurrenceData?.data.length === 0 ? (
                            <p className="py-3 text-sm text-[hsl(var(--muted-foreground))]">
                              {t("incidents.locationRecurrence.empty")}
                            </p>
                          ) : (
                            <div className="max-h-[280px] space-y-2 overflow-y-auto overscroll-contain pe-1">
                              {recurrenceData?.data.map((item) => {
                                const isArabic = i18n.language === "ar";
                                return (
                                  <Link
                                    key={item.id}
                                    to={`/incidents/${item.id}`}
                                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.2)] px-3 py-2.5 hover:bg-[hsl(var(--muted)/0.5)]"
                                  >
                                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                                      <span className="rounded bg-[hsl(var(--muted))] px-2 py-1 text-xs font-semibold text-[hsl(var(--foreground))]">
                                        {isArabic && item.classification_name_ar
                                          ? item.classification_name_ar
                                          : item.classification_name}
                                      </span>
                                      <span className="font-mono text-sm font-bold text-[hsl(var(--primary))]">
                                        {item.incident_number}
                                      </span>
                                      <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                        {(isArabic && item.location_name_ar
                                          ? item.location_name_ar
                                          : item.location_name) || "-"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {item.status
                                        .toLowerCase()
                                        .includes("closed") && (
                                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                      )}
                                      <span
                                        className="rounded px-2 py-1 text-xs font-medium text-white"
                                        style={{
                                          backgroundColor:
                                            item.status_color || "#6b7280",
                                        }}
                                      >
                                        {isArabic && item.status_ar
                                          ? item.status_ar
                                          : item.status}
                                      </span>
                                      <time className="text-xs text-[hsl(var(--muted-foreground))]">
                                        {formatDateTime(item.created_at)}
                                      </time>
                                    </div>
                                  </Link>
                                );
                              })}
                              {(recurrenceData?.total_pages ?? 1) > 1 && (
                                <div className="flex items-center justify-between pt-1 text-sm">
                                  <span className="text-[hsl(var(--muted-foreground))]">
                                    {t("incidents.locationRecurrence.page", {
                                      page: recurrenceData?.page,
                                      totalPages: recurrenceData?.total_pages,
                                    })}
                                  </span>
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRecurrencePage((page) =>
                                          Math.max(1, page - 1),
                                        )
                                      }
                                      disabled={recurrencePage <= 1}
                                      aria-label={t("common.previous")}
                                      className="rounded border border-[hsl(var(--border))] p-1.5 disabled:opacity-40"
                                    >
                                      <ChevronLeft className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRecurrencePage((page) =>
                                          Math.min(
                                            recurrenceData?.total_pages ?? page,
                                            page + 1,
                                          ),
                                        )
                                      }
                                      disabled={
                                        recurrencePage >=
                                        (recurrenceData?.total_pages ?? 1)
                                      }
                                      aria-label={t("common.next")}
                                      className="rounded border border-[hsl(var(--border))] p-1.5 disabled:opacity-40"
                                    >
                                      <ChevronRight className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </section>
                      </div>
                    )}
                </div>
              )}

              {/* Comments Tab */}
              {activeTab === "comments" && (
                <div className="space-y-4">
                  {/* Add Comment Form */}
                  <div className="flex gap-3">
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={t("incidents.addCommentPlaceholder")}
                      rows={3}
                      className="flex-1 px-4 py-3 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                      <input
                        type="checkbox"
                        checked={isInternalComment}
                        onChange={(e) => setIsInternalComment(e.target.checked)}
                        className="rounded border-[hsl(var(--border))]"
                      />
                      {t("incidents.internalComment")}
                    </label>
                    <Button
                      size="lg"
                      onClick={() =>
                        addCommentMutation.mutate({
                          content: commentText,
                          is_internal: isInternalComment,
                        })
                      }
                      disabled={
                        !commentText.trim() || addCommentMutation.isPending
                      }
                      loading={addCommentMutation.isPending}
                      icon={
                        !addCommentMutation.isPending ? (
                          <Send className="w-4 h-4" />
                        ) : undefined
                      }
                    >
                      {t("incidents.addComment")}
                    </Button>
                  </div>

                  {/* Comments List */}
                  <div className="space-y-4 mt-6">
                    {comments.length === 0 ? (
                      <p className="text-center text-[hsl(var(--muted-foreground))] py-8">
                        {t("incidents.noCommentsYet")}
                      </p>
                    ) : (
                      comments.map((comment: IncidentComment) => (
                        <div
                          key={comment.id}
                          className="bg-[hsl(var(--muted)/0.3)] rounded-lg p-4"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              {comment.author?.avatar ? (
                                <img
                                  src={comment.author.avatar}
                                  alt={comment.author.username}
                                  className="w-8 h-8 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center">
                                  <span className="text-white text-sm font-semibold">
                                    {comment.author?.first_name?.[0] ||
                                      comment.author?.username?.[0] ||
                                      "?"}
                                  </span>
                                </div>
                              )}
                              <div>
                                <span className="font-medium text-[hsl(var(--foreground))]">
                                  {comment.author?.first_name ||
                                    comment.author?.username ||
                                    "Unknown"}
                                </span>
                                {comment.is_internal && (
                                  <span className="ml-2 px-1.5 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded">
                                    {t("incidents.internal")}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                {formatDateTime(comment.created_at)}
                              </span>
                              {comment.type !== "feedback" ? (
                                <button
                                  onClick={() =>
                                    deleteCommentMutation.mutate(comment.id)
                                  }
                                  className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <p className="text-sm text-[hsl(var(--foreground))] whitespace-pre-wrap">
                            <RenderWithIncidentMentions
                              text={comment.content}
                            />
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Attachments Tab */}
              {activeTab === "attachments" && (
                <div className="space-y-4">
                  {/* Upload */}
                  <AttachmentUploadPanel
                    audience="internal"
                    incidentId={id}
                    uploadFile={(file) =>
                      uploadAttachmentMutation.mutateAsync(file)
                    }
                  />

                  {/* Voice Recordings */}
                  {isNazahaClient &&
                    hasPermission(PERMISSIONS.CALL_LOGS_VIEW) && (
                      <IncidentCallRecording
                        key={incident.call_log_id ?? incident.id}
                        callUuid={incident.call_uuid}
                        callLogId={incident.call_log_id}
                        hasCallRecording={incident.has_call_recording}
                        callDuration={incident.call_duration}
                      />
                    )}

                  {/* Attachments List */}
                  <div className="space-y-3">
                    {attachments.length === 0 ? (
                      <p className="text-center text-[hsl(var(--muted-foreground))] py-8">
                        {t("incidents.noAttachmentsYet")}
                      </p>
                    ) : (
                      <>
                        {/* Image Grid */}
                        {attachments.filter((a: IncidentAttachment) =>
                          isImageAttachment(a.mime_type),
                        ).length > 0 && (
                          <>
                            {/* Compare Mode Controls */}
                            {attachments.filter((a: IncidentAttachment) =>
                              isImageAttachment(a.mime_type),
                            ).length >= 2 && (
                              <div className="flex items-center justify-between mb-3 p-3 bg-[hsl(var(--muted)/0.3)] rounded-lg">
                                <div className="flex items-center gap-3">
                                  <button
                                    onClick={() => {
                                      if (compareMode) {
                                        exitCompareMode();
                                      } else {
                                        setCompareMode(true);
                                      }
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                                      compareMode
                                        ? "bg-[hsl(var(--primary))] text-white"
                                        : "bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]",
                                    )}
                                  >
                                    {compareMode
                                      ? t("incidents.exitCompare")
                                      : t("incidents.compareImages")}
                                  </button>
                                  {compareMode && (
                                    <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                      {t("incidents.selectImagesToCompare")} (
                                      {selectedForCompare.length}/2)
                                    </span>
                                  )}
                                </div>
                                {compareMode &&
                                  selectedForCompare.length === 2 && (
                                    <button
                                      onClick={openCompareModal}
                                      className="px-4 py-1.5 bg-[hsl(var(--primary))] text-white rounded-lg text-sm font-medium hover:bg-[hsl(var(--primary)/0.9)] transition-colors"
                                    >
                                      {t("incidents.compareNow")}
                                    </button>
                                  )}
                              </div>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-3 mb-4">
                              {attachments
                                .filter((a: IncidentAttachment) =>
                                  isImageAttachment(a.mime_type),
                                )
                                .map((attachment: IncidentAttachment) => (
                                  <div
                                    key={attachment.id}
                                    className={cn(
                                      "relative group rounded-lg overflow-hidden border-2 bg-[hsl(var(--muted)/0.3)] transition-all",
                                      compareMode &&
                                        isSelectedForCompare(attachment.id)
                                        ? "border-[hsl(var(--primary))] ring-2 ring-[hsl(var(--primary)/0.3)]"
                                        : "border-[hsl(var(--border))]",
                                    )}
                                  >
                                    {/* Selection checkbox for compare mode */}
                                    {compareMode && (
                                      <div
                                        className="absolute top-2 left-2 z-10 cursor-pointer"
                                        onClick={() =>
                                          toggleCompareSelection(attachment)
                                        }
                                      >
                                        <div
                                          className={cn(
                                            "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                                            isSelectedForCompare(attachment.id)
                                              ? "bg-[hsl(var(--primary))] border-[hsl(var(--primary))]"
                                              : "bg-white/90 border-gray-400 hover:border-[hsl(var(--primary))]",
                                          )}
                                        >
                                          {isSelectedForCompare(
                                            attachment.id,
                                          ) && (
                                            <CheckCircle2 className="w-4 h-4 text-white" />
                                          )}
                                          {!isSelectedForCompare(
                                            attachment.id,
                                          ) &&
                                            selectedForCompare.length < 2 && (
                                              <span className="text-xs text-gray-500">
                                                {selectedForCompare.length + 1}
                                              </span>
                                            )}
                                        </div>
                                      </div>
                                    )}

                                    <img
                                      src={getAttachmentPreviewUrl(
                                        attachment.id,
                                      )}
                                      alt={attachment.file_name}
                                      className={cn(
                                        "w-full h-48 object-cover transition-opacity",
                                        compareMode
                                          ? "cursor-pointer"
                                          : "cursor-pointer hover:opacity-90",
                                      )}
                                      onClick={() => {
                                        if (compareMode) {
                                          toggleCompareSelection(attachment);
                                        } else {
                                          openLightbox(attachment);
                                        }
                                      }}
                                    />
                                    {!compareMode && (
                                      <div className="absolute mb-3 inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 gap-2">
                                        <button
                                          onClick={() =>
                                            openLightbox(attachment)
                                          }
                                          className="p-2 bg-white/90 rounded-full text-gray-700 hover:bg-white transition-colors"
                                        >
                                          <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="w-5 h-5"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                          >
                                            <path
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                              strokeWidth={2}
                                              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"
                                            />
                                          </svg>
                                        </button>
                                        <a
                                          href={getAttachmentUrl(attachment.id)}
                                          download={attachment.file_name}
                                          className="p-2 bg-white/90 rounded-full text-gray-700 hover:bg-white transition-colors"
                                        >
                                          <Download className="w-5 h-5" />
                                        </a>
                                        <button
                                          onClick={() =>
                                            deleteAttachmentMutation.mutate(
                                              attachment.id,
                                            )
                                          }
                                          className="p-2 bg-white/90 rounded-full text-red-600 hover:bg-white transition-colors"
                                        >
                                          <Trash2 className="w-5 h-5" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            setOpenImageEditor(true);
                                            setSelectedImage(attachment);
                                          }}
                                          className="p-2 bg-white/90 rounded-full text-red-600 hover:bg-white transition-colors"
                                        >
                                          <Edit2 className="w-5 h-5" />
                                        </button>
                                      </div>
                                    )}
                                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-2">
                                      <p className="truncate">
                                        {attachment.file_name}
                                      </p>
                                      <p className="text-xs text-white/70 mt-0.5">
                                        {formatDateTime(attachment.created_at)}
                                      </p>
                                      {attachment.uploaded_by && (
                                        <div className="text-white/70 mt-0.5">
                                          {attachment.uploaded_by.first_name}{" "}
                                          {attachment.uploaded_by.last_name}
                                          <span className="ml-1 opacity-60">
                                            ·{" "}
                                            {getLocalizedName(
                                              attachment.uploaded_by.roles?.[0],
                                            ) || t("incidents.noRole")}
                                          </span>
                                          <p className="truncate">
                                            {(
                                              attachment.uploaded_by
                                                ?.departments || []
                                            )
                                              .map((department: any) =>
                                                getLocalizedName(department),
                                              )
                                              .join(", ") ||
                                              t("incidents.noDepartment")}
                                          </p>
                                        </div>
                                      )}

                                      {/* transition */}
                                      {getHistoryById(
                                        attachment.transition_history_id || "",
                                      ) && (
                                        <div className="flex justify-start items-center gap-2">
                                          <span
                                            className={
                                              "text-xs  mt-0.5" +
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.from_state?.color
                                            }
                                          >
                                            {getLocalizedName(
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.from_state,
                                            )}
                                          </span>
                                          <ArrowRight className="w-4 h-4 rtl:-rotate-180" />
                                          <span
                                            className={
                                              "text-xs  mt-0.5" +
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.to_state?.color
                                            }
                                          >
                                            {getLocalizedName(
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.to_state,
                                            )}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </>
                        )}

                        {/* Audio Files */}
                        {attachments.filter((a: IncidentAttachment) =>
                          isAudioAttachment(a.mime_type),
                        ).length > 0 && (
                          <div className="space-y-2 mb-4">
                            {attachments
                              .filter((a: IncidentAttachment) =>
                                isAudioAttachment(a.mime_type),
                              )
                              .map((attachment: IncidentAttachment) => (
                                <div
                                  key={attachment.id}
                                  className="p-3 bg-[hsl(var(--muted)/0.3)] rounded-lg"
                                >
                                  <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-3">
                                      <div className="p-2 bg-[hsl(var(--background))] rounded-lg">
                                        <svg
                                          className="w-5 h-5 text-[hsl(var(--primary))]"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
                                          />
                                        </svg>
                                      </div>
                                      <div>
                                        <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                                          {attachment.file_name}
                                        </p>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                          {formatDateTime(
                                            attachment.created_at,
                                          )}
                                        </p>
                                        {attachment.uploaded_by && (
                                          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                                            {attachment.uploaded_by.first_name}{" "}
                                            {attachment.uploaded_by.last_name}
                                            <span className="ml-1 opacity-60">
                                              ·{" "}
                                              {getLocalizedName(
                                                attachment.uploaded_by
                                                  .roles?.[0],
                                              ) || t("incidents.noRole")}
                                            </span>
                                            <span className="ml-1 opacity-60">
                                              ·{" "}
                                              {users
                                                .find(
                                                  (user: any) =>
                                                    user.id ===
                                                    attachment.uploaded_by?.id,
                                                )
                                                ?.departments?.map(
                                                  (department: any) =>
                                                    getLocalizedName(
                                                      department,
                                                    ),
                                                )
                                                .join(", ") ||
                                                t("incidents.noDepartment")}
                                            </span>
                                          </p>
                                        )}
                                        {/* transition */}
                                        {getHistoryById(
                                          attachment.transition_history_id ||
                                            "",
                                        ) && (
                                          <div className="flex justify-start items-center gap-2">
                                            <span
                                              className={
                                                "text-xs  mt-0.5" +
                                                getHistoryById(
                                                  attachment.transition_history_id ||
                                                    "",
                                                )?.from_state?.color
                                              }
                                            >
                                              {getLocalizedName(
                                                getHistoryById(
                                                  attachment.transition_history_id ||
                                                    "",
                                                )?.from_state,
                                              )}
                                            </span>
                                            <ArrowRight className="w-4 h-4 rtl:-rotate-180" />
                                            <span
                                              className={
                                                "text-xs  mt-0.5" +
                                                getHistoryById(
                                                  attachment.transition_history_id ||
                                                    "",
                                                )?.to_state?.color
                                              }
                                            >
                                              {getLocalizedName(
                                                getHistoryById(
                                                  attachment.transition_history_id ||
                                                    "",
                                                )?.to_state,
                                              )}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <a
                                        href={getAttachmentUrl(attachment.id)}
                                        download={attachment.file_name}
                                        className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                                      >
                                        <Download className="w-4 h-4" />
                                      </a>
                                      <button
                                        onClick={() =>
                                          deleteAttachmentMutation.mutate(
                                            attachment.id,
                                          )
                                        }
                                        className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                  <audio
                                    controls
                                    className="w-full h-10"
                                    src={getAttachmentPreviewUrl(attachment.id)}
                                    preload="metadata"
                                  >
                                    {t(
                                      "incidents.yourBrowserDoesNotSupportTheAudio",
                                    )}
                                  </audio>
                                </div>
                              ))}
                          </div>
                        )}

                        {/* Other Non-Image Files List */}
                        {attachments.filter(
                          (a: IncidentAttachment) =>
                            !isImageAttachment(a.mime_type) &&
                            !isAudioAttachment(a.mime_type),
                        ).length > 0 && (
                          <div className="space-y-2">
                            {attachments
                              .filter(
                                (a: IncidentAttachment) =>
                                  !isImageAttachment(a.mime_type) &&
                                  !isAudioAttachment(a.mime_type),
                              )
                              .map((attachment: IncidentAttachment) => (
                                <div
                                  key={attachment.id}
                                  className="flex items-center justify-between p-3 bg-[hsl(var(--muted)/0.3)] rounded-lg"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="p-2 bg-[hsl(var(--background))] rounded-lg">
                                      <FileText className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                                    </div>
                                    <div>
                                      <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                                        {attachment.file_name}
                                      </p>
                                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                        {formatDateTime(attachment.created_at)}
                                      </p>
                                      {attachment.uploaded_by && (
                                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                                          {attachment.uploaded_by.first_name}{" "}
                                          {attachment.uploaded_by.last_name}
                                          <span className="ml-1 opacity-60">
                                            ·{" "}
                                            {getLocalizedName(
                                              attachment.uploaded_by.roles?.[0],
                                            ) || t("incidents.noRole")}
                                          </span>
                                          <span className="ml-1 opacity-60">
                                            ·{" "}
                                            {users
                                              .find(
                                                (user: any) =>
                                                  user.id ===
                                                  attachment.uploaded_by?.id,
                                              )
                                              ?.departments?.map(
                                                (department: any) =>
                                                  getLocalizedName(department),
                                              )
                                              .join(", ") ||
                                              t("incidents.noDepartment")}
                                          </span>
                                        </p>
                                      )}
                                      {/* transition */}
                                      {getHistoryById(
                                        attachment.transition_history_id || "",
                                      ) && (
                                        <div className="flex justify-start items-center gap-2">
                                          <span
                                            className={
                                              "text-xs  mt-0.5" +
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.from_state?.color
                                            }
                                          >
                                            {getLocalizedName(
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.from_state,
                                            )}
                                          </span>
                                          <ArrowRight className="w-4 h-4 rtl:-rotate-180" />
                                          <span
                                            className={
                                              "text-xs  mt-0.5" +
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.to_state?.color
                                            }
                                          >
                                            {getLocalizedName(
                                              getHistoryById(
                                                attachment.transition_history_id ||
                                                  "",
                                              )?.to_state,
                                            )}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <a
                                      href={getAttachmentUrl(attachment.id)}
                                      download={attachment.file_name}
                                      className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                                    >
                                      <Download className="w-4 h-4" />
                                    </a>
                                    <button
                                      onClick={() =>
                                        deleteAttachmentMutation.mutate(
                                          attachment.id,
                                        )
                                      }
                                      className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Nasaq Information Tab - manual-only action, only for
                  incidents whose classification is configured as
                  is_nasaq=true. Read-only display of the latest verification. */}
              {activeTab === "nasaq" &&
                isNasaqEligible &&
                (isSuperAdmin ||
                  hasPermission(PERMISSIONS.INCIDENTS_VERIFY_NASAQ)) && (
                  <div className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <ShieldCheck className="w-5 h-5 text-[hsl(var(--primary))]" />
                      <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                        {t("incidents.nasaqVerification")}
                      </h3>
                    </div>

                    {verifyingNasaq ? (
                      <div className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        {t("incidents.verifyingNasaq")}
                      </div>
                    ) : nasaqError ? (
                      <div className="space-y-3">
                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/5 border border-red-500/15">
                          <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span className="text-sm text-red-600">
                            {nasaqError}
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          size="lg"
                          onClick={handleVerifyNasaq}
                        >
                          {t("incidents.verifyAgain")}
                        </Button>
                      </div>
                    ) : !nasaqResult ? (
                      <Button
                        variant="outline"
                        size="lg"
                        icon={<ShieldCheck className="w-4 h-4" />}
                        onClick={handleVerifyNasaq}
                      >
                        {t("incidents.verifyNasaq")}
                      </Button>
                    ) : (
                      <div className="space-y-3 max-w-xl">
                        <div className="flex items-center gap-2">
                          {nasaqResult.status === "MATCHED" && (
                            <CheckCircle2 className="w-4 h-4 text-[hsl(var(--success))]" />
                          )}
                          {nasaqResult.status === "NO_MATCH" && (
                            <XCircle className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                          )}
                          {nasaqResult.status === "REVIEW_REQUIRED" && (
                            <AlertTriangle className="w-4 h-4 text-orange-500" />
                          )}
                          {nasaqResult.status === "ERROR" && (
                            <XCircle className="w-4 h-4 text-red-600" />
                          )}
                          <span
                            className={cn(
                              "text-sm font-semibold",
                              nasaqResult.status === "MATCHED" &&
                                "text-[hsl(var(--success))]",
                              nasaqResult.status === "NO_MATCH" &&
                                "text-[hsl(var(--muted-foreground))]",
                              nasaqResult.status === "REVIEW_REQUIRED" &&
                                "text-orange-500",
                              nasaqResult.status === "ERROR" && "text-red-600",
                            )}
                          >
                            {nasaqResult.status === "MATCHED" &&
                              t("incidents.nasaqStatusMatched")}
                            {nasaqResult.status === "NO_MATCH" &&
                              t("incidents.nasaqStatusNoMatch")}
                            {nasaqResult.status === "REVIEW_REQUIRED" &&
                              t("incidents.nasaqStatusReviewRequired")}
                            {nasaqResult.status === "ERROR" &&
                              t("incidents.nasaqStatusError")}
                          </span>
                        </div>

                        {nasaqResult.status === "REVIEW_REQUIRED" && (
                          <p className="text-xs text-[hsl(var(--muted-foreground))]">
                            {t("incidents.nasaqReviewRequiredMessage")}
                          </p>
                        )}

                        {nasaqResult.status === "ERROR" &&
                          (nasaqResult.errorMessage || nasaqResult.message) && (
                            <p className="text-xs text-red-600">
                              {nasaqResult.errorMessage || nasaqResult.message}
                            </p>
                          )}

                        {nasaqResult.status === "MATCHED" &&
                          nasaqResult.nasaqData && (
                            <div className="space-y-2 text-sm">
                              <div>
                                <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                  {t("incidents.nasaqPermitNumber")}
                                </label>
                                <div className="text-[hsl(var(--foreground))] font-semibold">
                                  {nasaqResult.permitNumber}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqPermitStatus")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.nasaqData.permitStatusName}
                                  </div>
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqPermitExpiry")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.nasaqData.permitExpiryDate}
                                  </div>
                                </div>
                                {nasaqResult.nasaqData
                                  .permitWarrantyExpiryDate && (
                                  <div>
                                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                      {t("incidents.nasaqWarrantyExpiry")}
                                    </label>
                                    <div className="text-[hsl(var(--foreground))]">
                                      {
                                        nasaqResult.nasaqData
                                          .permitWarrantyExpiryDate
                                      }
                                    </div>
                                  </div>
                                )}
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqWarrantyStatus")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.nasaqData.warrantyStatus}
                                  </div>
                                </div>
                              </div>
                              <div>
                                <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                  {t("incidents.nasaqContractorName")}
                                </label>
                                <div className="text-[hsl(var(--foreground))]">
                                  {nasaqResult.nasaqData.mainContractorName}
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqContractorPmName")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {
                                      nasaqResult.nasaqData
                                        .mainContractorProjectManagerName
                                    }
                                  </div>
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqContractorPmMobile")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {
                                      nasaqResult.nasaqData
                                        .mainContractorProjectManagerMobile
                                    }
                                  </div>
                                </div>
                              </div>
                              {nasaqResult.nasaqData.polygonPathId && (
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqPolygonPathId")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.nasaqData.polygonPathId}
                                  </div>
                                </div>
                              )}
                              {typeof nasaqResult.distance === "number" && (
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqDistance")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.distance.toFixed(2)} m
                                  </div>
                                </div>
                              )}
                              {nasaqResult.responseId && (
                                <div>
                                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                                    {t("incidents.nasaqResponseId")}
                                  </label>
                                  <div className="text-[hsl(var(--foreground))]">
                                    {nasaqResult.responseId}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                        <div className="flex items-center justify-between pt-2 border-t border-[hsl(var(--border))] border-dashed">
                          <span className="text-xs text-[hsl(var(--muted-foreground))]">
                            {t("incidents.nasaqLastCheckedOn")}{" "}
                            {formatDateTime(nasaqResult.retrievedAt)}
                          </span>
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={handleVerifyNasaq}
                          >
                            {t("incidents.verifyAgain")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              {/* Revisions Tab */}
              {activeTab === "revisions" && (
                <RevisionHistory incidentId={id!} />
              )}

              {/* Communication Tab */}
              {activeTab === "communications" &&
                hasPermission(PERMISSIONS.NOTIFICATIONS_READ) && (
                  <CommunicationHistory incidentId={id!} />
                )}

              {/* Escalation Log Tab */}
              {activeTab === "dispatch-log" && (
                <IncidentDispatchLogTab incidentId={incident.id} />
              )}

              {activeTab === "escalation-log" &&
                hasPermission(PERMISSIONS.ESCALATION_LOGS_VIEW) && (
                  <EscalationLogView incidentId={id!} />
                )}

              {/* AI Quality Tab */}
              {activeTab === "ai-quality" && (
                <div className="space-y-4">
                  {aiQualityLoading ? (
                    <div className="flex items-center justify-center py-12 text-[hsl(var(--muted-foreground))]">
                      <RefreshCw className="w-5 h-5 animate-spin mr-2" />
                      <span className="text-sm">
                        {t("incidents.loadingAiQualityReport")}
                      </span>
                    </div>
                  ) : !aiQualityData?.data ? (
                    <div className="flex flex-col items-center justify-center py-12 text-[hsl(var(--muted-foreground))]">
                      <Bot className="w-10 h-10 mb-3 opacity-30" />
                      <p className="text-sm font-medium">
                        {t("incidents.noAiQualityReport")}
                      </p>
                      <p className="text-xs mt-1 text-center max-w-xs">
                        {t("incidents.aiQualityProcessing")}
                      </p>
                    </div>
                  ) : (
                    <AIQualityReport feedback={aiQualityData.data} />
                  )}
                </div>
              )}

              {/* Rejection History Tab */}
              {activeTab === "rejections" && (
                <div className="space-y-3">
                  {!rejectionLogsData?.data?.length ? (
                    <div className="flex flex-col items-center justify-center py-12 text-[hsl(var(--muted-foreground))]">
                      <XCircle className="w-10 h-10 mb-3 opacity-30" />
                      <p className="text-sm">
                        {t("incidents.noRejectionRecords")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        {t("incidents.thisIncidentHasBeenRejected")}{" "}
                        <span className="font-semibold text-[hsl(var(--destructive))]">
                          {rejectionLogsData.data.length}
                        </span>{" "}
                        {t("incidents.time")}
                        {rejectionLogsData.data.length !== 1 ? "s" : ""}.
                      </p>
                      {rejectionLogsData.data.map(
                        (log: IncidentRejectionLog) => (
                          <div
                            key={log.id}
                            className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--destructive)/0.03)] p-4 space-y-3"
                          >
                            {/* Header row */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))] text-xs font-bold">
                                  #{log.rejection_sequence}
                                </span>
                                <div>
                                  <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                                    {log.from_state?.name ?? "—"} →{" "}
                                    {log.to_state?.name ?? "—"}
                                  </p>
                                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                                    {t("incidents.rejectedBy")}{" "}
                                    <span className="font-medium">
                                      {log.rejected_by?.first_name ??
                                        log.rejected_by_username}
                                    </span>
                                    {log.rejected_by_roles_snapshot?.length >
                                      0 && (
                                      <span className="ml-1">
                                        (
                                        {log.rejected_by_roles_snapshot.join(
                                          ", ",
                                        )}
                                        )
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-full text-xs font-medium",
                                    log.sla_status === "breached"
                                      ? "bg-[hsl(var(--destructive)/0.1)] text-[hsl(var(--destructive))]"
                                      : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
                                  )}
                                >
                                  {log.sla_status === "breached"
                                    ? "SLA Breached"
                                    : "Within SLA"}
                                </span>
                                <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                  {showDate(
                                    new Date(log.rejected_at).toLocaleString(
                                      undefined,
                                      { calendar: "gregory" },
                                    ),
                                    log.rejected_at,
                                    true,
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* Metrics row */}
                            <div className="grid grid-cols-3 gap-3 text-xs">
                              <div className="bg-[hsl(var(--muted)/0.4)] rounded p-2">
                                <p className="text-[hsl(var(--muted-foreground))] mb-0.5">
                                  {t("incidents.reactionTime")}
                                </p>
                                <p className="font-semibold text-[hsl(var(--foreground))]">
                                  {log.reaction_time_minutes < 60
                                    ? `${log.reaction_time_minutes}m`
                                    : `${Math.floor(log.reaction_time_minutes / 60)}h ${log.reaction_time_minutes % 60}m`}
                                </p>
                              </div>
                              <div className="bg-[hsl(var(--muted)/0.4)] rounded p-2">
                                <p className="text-[hsl(var(--muted-foreground))] mb-0.5">
                                  {t("incidents.slaThreshold")}
                                </p>
                                <p className="font-semibold text-[hsl(var(--foreground))]">
                                  {log.sla_threshold_hours != null
                                    ? `${log.sla_threshold_hours}h`
                                    : "—"}
                                </p>
                              </div>
                              <div className="bg-[hsl(var(--muted)/0.4)] rounded p-2">
                                <p className="text-[hsl(var(--muted-foreground))] mb-0.5">
                                  {t("incidents.totalRejections")}
                                </p>
                                <p className="font-semibold text-[hsl(var(--foreground))]">
                                  {log.total_rejection_count}
                                </p>
                              </div>
                            </div>

                            {/* Rejection reason */}
                            {log.rejection_reason && (
                              <div className="text-xs">
                                <p className="text-[hsl(var(--muted-foreground))] mb-1 font-medium">
                                  {t("incidents.rejectionReason")}
                                </p>
                                <p className="text-[hsl(var(--foreground))] bg-[hsl(var(--muted)/0.3)] rounded p-2 leading-relaxed">
                                  {log.rejection_reason}
                                </p>
                              </div>
                            )}
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Linked Systems Tab */}
              {activeTab === "linked-systems" && (
                <div className="space-y-3">
                  {bridges.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-[hsl(var(--muted-foreground))]">
                      <ArrowRightLeft className="w-10 h-10 mb-3 opacity-30" />
                      <p className="text-sm font-medium">
                        {t("incidents.noLinkedSystems", "No linked systems")}
                      </p>
                      <p className="text-xs mt-1 text-center max-w-xs">
                        {t(
                          "incidents.noLinkedSystemsDescription",
                          "When this incident is sent to or received from another Automax system, the link will appear here",
                        )}
                      </p>
                    </div>
                  ) : (
                    bridges.map((bridge) => {
                      const isOutbound = bridge.direction === "outbound";

                      const remoteUrl =
                        bridge.remote_system_url && bridge.remote_incident_id
                          ? `${bridge.remote_system_url.replace(/\/$/, "")}/incidents/${bridge.remote_incident_id}`
                          : null;
                      return (
                        <div
                          key={bridge.id}
                          className="flex items-start gap-4 p-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"
                        >
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isOutbound ? "bg-blue-500/10" : "bg-emerald-500/10"}`}
                          >
                            {isOutbound ? (
                              <ArrowRight className={`w-4 h-4 text-blue-500`} />
                            ) : (
                              <ArrowLeft
                                className={`w-4 h-4 text-emerald-500`}
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-[hsl(var(--foreground))]">
                                {bridge.remote_system_name}
                              </span>
                              {bridge.remote_incident_number && (
                                <span className="text-xs font-mono px-2 py-0.5 bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] rounded-full">
                                  {bridge.remote_incident_number}
                                </span>
                              )}

                              <span
                                className={`text-xs px-2 py-0.5 rounded-full ${
                                  isOutbound
                                    ? "bg-blue-500/10 text-blue-600"
                                    : "bg-emerald-500/10 text-emerald-600"
                                }`}
                              >
                                {isOutbound ? "↗ sent" : "↙ received"}
                              </span>
                            </div>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                              {isOutbound ? "Sent" : "Received"}{" "}
                              {showDate(
                                new Date(bridge.created_at).toLocaleString(
                                  undefined,
                                  { calendar: "gregory" },
                                ),
                                bridge.created_at,
                                true,
                              )}
                              {bridge.closed_at &&
                                ` · Closed ${showDate(new Date(bridge.closed_at).toLocaleString(undefined, { calendar: "gregory" }), bridge.closed_at, true)}`}
                            </p>
                          </div>
                          {remoteUrl && (
                            <a
                              href={remoteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors shrink-0"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Details Card */}
          <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-3">
              {t("incidents.details")}
            </h3>
            <div className="space-y-3">
              {/* Two-column grid for compact display */}
              <div className="space-y-3">
                {/* Classification */}
                {incident.classification && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.classification")}
                    </label>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Tags className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] shrink-0" />
                      {classificationPath.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {classificationPath.map((part, idx) => (
                            <React.Fragment key={idx}>
                              <span
                                className={cn(
                                  idx === classificationPath.length - 1
                                    ? "font-semibold"
                                    : "text-[hsl(var(--muted-foreground))]",
                                )}
                              >
                                {part}
                              </span>
                              {idx < classificationPath.length - 1 && (
                                <ChevronRight className="w-3 h-3 text-[hsl(var(--muted-foreground))] rtl:-rotate-180" />
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      ) : (
                        getLocalizedName(incident.classification)
                      )}
                    </div>
                  </div>
                )}

                {/* Department */}
                {incident.department && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.department")}
                    </label>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Building2 className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] shrink-0" />
                      {departmentPath.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {departmentPath.map((part, idx) => (
                            <React.Fragment key={idx}>
                              <span
                                className={cn(
                                  idx === departmentPath.length - 1
                                    ? "font-semibold"
                                    : "text-[hsl(var(--muted-foreground))]",
                                )}
                              >
                                {part}
                              </span>
                              {idx < departmentPath.length - 1 && (
                                <ChevronRight className="w-3 h-3 text-[hsl(var(--muted-foreground))] rtl:-rotate-180" />
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      ) : (
                        getLocalizedName(incident.department)
                      )}
                    </div>
                  </div>
                )}

                {/* MOMRA External Entity assignment (docs/MOMRA_Outbound_Integration_Spec_v1.0.md §7) */}
                {incident.external_entity && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.externalEntity")}
                    </label>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Globe2 className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] shrink-0" />
                      <span className="font-semibold">
                        {incident.external_entity.name}
                      </span>
                      {incident.external_assignment_status && (
                        <span className="text-xs px-2 py-0.5 bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] rounded-full capitalize">
                          {incident.external_assignment_status}
                        </span>
                      )}
                      {incident.external_assigned_at && (
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">
                          {showDate(
                            new Date(
                              incident.external_assigned_at,
                            ).toLocaleString(undefined, {
                              calendar: "gregory",
                            }),
                            incident.external_assigned_at,
                            true,
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Location */}
                {incident.location && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {isNazahaClient
                        ? t("nazaha.processingBranch")
                        : t("incidents.location")}
                    </label>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <MapPin className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] shrink-0" />
                      {locationPath.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {locationPath.map((part, idx) => (
                            <React.Fragment key={idx}>
                              <span
                                className={cn(
                                  idx === locationPath.length - 1
                                    ? "font-semibold"
                                    : "text-[hsl(var(--muted-foreground))]",
                                )}
                              >
                                {part}
                              </span>
                              {idx < locationPath.length - 1 && (
                                <ChevronRight className="w-3 h-3 text-[hsl(var(--muted-foreground))] rtl:-rotate-180" />
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      ) : (
                        getLocalizedName(incident.location)
                      )}
                    </div>
                    {incident.location?.name === "Default" && (
                      <span className="text-xs text-orange-500">
                        {t("incidents.locationUpdateRequired")}
                      </span>
                    )}
                    {(incident.caller_identity_text ||
                      incident.cooperation_status) && (
                      <div className="mt-2 pt-2 border-t border-[hsl(var(--border))]">
                        <div className="space-y-2 text-sm">
                          {incident.caller_identity_text ? (
                            <div className="min-w-0">
                              <span className="block text-xs font-medium uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                                {t(
                                  "incidents.callerIdentity",
                                  "Caller Identity",
                                )}
                              </span>
                              <p className="mt-0.5 text-[hsl(var(--foreground))] break-words whitespace-pre-wrap">
                                {incident.caller_identity_text}
                              </p>
                            </div>
                          ) : null}
                          {incident.cooperation_status ? (
                            <div className="min-w-0">
                              <span className="block text-xs font-medium uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                                {t(
                                  "incidents.cooperationStatus",
                                  "Cooperation Status",
                                )}
                              </span>
                              <p className="mt-0.5 text-[hsl(var(--foreground))]">
                                {t(
                                  `incidents.cooperationStatus.${incident.cooperation_status}`,
                                  incident.cooperation_status === "cooperative"
                                    ? "Cooperative"
                                    : "Uncooperative",
                                )}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Remaining details in two-column grid */}
              <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-[hsl(var(--border))] border-dashed">
                {/* Source */}
                {incident.source && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.source")}
                    </label>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Radio className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                      <span className="capitalize">
                        {resolveSourceLabel(incident.source, sourceData)}
                      </span>
                    </div>
                  </div>
                )}

                {momra_ref && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.momraIncidentNumber")}
                    </label>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <span className="capitalize font-semibold">
                        {momra_ref}
                      </span>
                    </div>
                  </div>
                )}

                {/* Due Date - only show if set */}
                {incident.due_date && (
                  <div>
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.dueDate")}
                    </label>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Calendar className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                      {formatDate(incident.due_date)}
                    </div>
                  </div>
                )}

                {/* SLA Deadline */}
                {incident.sla_deadline && (
                  <div className="flex justify-center flex-col">
                    <div className="flex gap-2 items-center">
                      <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {t("incidents.slaDeadline")}
                      </label>
                      {incident.sla_breached && (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                      )}
                    </div>
                    <div
                      className={cn(
                        "mt-0.5 flex items-center gap-1.5 text-sm",
                        incident.sla_breached
                          ? "text-red-600"
                          : "text-[hsl(var(--foreground))]",
                      )}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatDateTime(incident.sla_deadline)}</span>
                    </div>
                  </div>
                )}

                {/* Created */}
                <div>
                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("incidents.created")}
                  </label>
                  <div className="mt-0.5 text-sm text-[hsl(var(--foreground))]">
                    {formatDateTime(incident.created_at)}
                  </div>
                </div>

                {/* Dynamic Lookups - in 2-column grid */}
                {Object.entries(groupedLookupValues).map(
                  ([category, values]) => {
                    const typedValues = values as LookupValue[];
                    const categoryLabel =
                      i18n.language === "ar"
                        ? typedValues[0]?.category?.name_ar || category
                        : category;

                    if (
                      parseAllowMultiple(
                        typedValues[0]?.category?.validation_rules,
                      )
                    ) {
                      return (
                        <VisitNumberChipGroup
                          key={category}
                          categoryLabel={categoryLabel}
                          values={typedValues}
                          visitInfo={lookupValueVisitInfo}
                        />
                      );
                    }

                    return (
                      <div key={category}>
                        <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                          {categoryLabel}
                        </label>
                        <div className="mt-0.5 flex flex-wrap gap-1.5">
                          {typedValues.map((value) => (
                            <span
                              key={value.id}
                              className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                              style={{
                                backgroundColor: value.color
                                  ? `${value.color}20`
                                  : "",
                                color: value.color || "",
                              }}
                            >
                              <RenderWithIncidentMentions
                                text={
                                  i18n.language === "ar" && value.name_ar
                                    ? value.name_ar
                                    : value.name
                                }
                              />
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  },
                )}

                {/* Custom Lookup Fields (text, number, date, checkbox, textarea) - inside main grid */}
                {Object.entries(customLookupFields).map(([key, field]) => {
                  const categoryName =
                    i18n.language === "ar" && field.category_name_ar
                      ? field.category_name_ar
                      : field.category_name || key.replace("lookup:", "");

                  const formattedValue = formatCustomLookupValue(
                    field,
                    i18n.language,
                    (key: string, defaultValue?: string) =>
                      t(key, { defaultValue }),
                  );
                  const displayValue =
                    field.field_type === "date"
                      ? showDate(formattedValue, String(field.value), true)
                      : formattedValue;

                  return (
                    <div key={key} className="flex flex-col">
                      <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                        {categoryName}
                      </label>
                      {field.redirect_url ? (
                        <a
                          className="mt-0.5 !text-blue-500 flex gap-1 text-sm text-[hsl(var(--foreground))]"
                          href={field.redirect_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {displayValue}
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      ) : (
                        <div className="mt-0.5 text-sm text-[hsl(var(--foreground))]">
                          <RenderWithIncidentMentions text={displayValue} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Assignees - full width */}
              <div className="pt-2 border-t border-[hsl(var(--border))]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {incident.assignees && incident.assignees.length > 1
                      ? t("incidents.assignees")
                      : t("incidents.assignee")}
                    {incident.assignees && incident.assignees.length > 0 && (
                      <span className="ml-1 text-[hsl(var(--primary))]">
                        ({incident.assignees.length})
                      </span>
                    )}
                  </label>
                  {/* <button
                    onClick={() => setAssignModalOpen(true)}
                    className="text-xs text-[hsl(var(--primary))] hover:underline"
                  >
                    {t("incidents.change")}
                  </button> */}
                </div>
                <div className="mt-1">
                  {incident.assignees && incident.assignees.length > 0 ? (
                    <>
                      <div
                        className={`flex flex-col gap-1 ${
                          showAllAssignees
                            ? "max-h-48 overflow-y-auto pr-1"
                            : ""
                        }`}
                      >
                        {(showAllAssignees
                          ? incident.assignees
                          : incident.assignees.slice(0, 5)
                        ).map((assignee) => (
                          <div
                            key={assignee.id}
                            className="inline-flex items-center gap-1.5"
                          >
                            {assignee.avatar ? (
                              <img
                                src={assignee.avatar}
                                alt={assignee.username}
                                className="w-5 h-5 rounded-full object-cover"
                              />
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-linear-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center shrink-0">
                                <span className="text-white text-[10px] font-semibold">
                                  {assignee.first_name?.[0] ||
                                    assignee.username[0]}
                                </span>
                              </div>
                            )}

                            <span className="text-xs text-[hsl(var(--foreground))]">
                              {assignee.first_name
                                ? `${assignee.first_name} ${assignee.last_name || ""}`.trim()
                                : assignee.username}
                            </span>
                          </div>
                        ))}
                      </div>

                      {incident.assignees.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllAssignees((prev) => !prev)}
                          className="mt-2 text-xs font-medium text-[hsl(var(--primary))] hover:underline"
                        >
                          {showAllAssignees
                            ? t("common.viewLess")
                            : t("common.viewMoreWithCount", {
                                count: incident.assignees.length - 5,
                              })}
                        </button>
                      )}
                    </>
                  ) : incident.assignee ? (
                    <div className="inline-flex items-center gap-1.5 bg-[hsl(var(--muted)/0.5)] px-2 py-1 rounded-md">
                      {incident.assignee.avatar ? (
                        <img
                          src={incident.assignee.avatar}
                          alt={incident.assignee.username}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[hsl(var(--primary))] to-[hsl(var(--accent))] flex items-center justify-center">
                          <span className="text-white text-[10px] font-semibold">
                            {incident.assignee.first_name?.[0] ||
                              incident.assignee.username[0]}
                          </span>
                        </div>
                      )}
                      <span className="text-xs text-[hsl(var(--foreground))]">
                        {incident.assignee.first_name ||
                          incident.assignee.username}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-[hsl(var(--muted-foreground))] flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      {t("incidents.unassigned")}
                    </span>
                  )}
                </div>
              </div>

              {/* Caller Information - form-entered contact */}
              {(!isEPM940 || incident.source?.toLowerCase() === "web") &&
                (incident.reporter_name ||
                  incident.reporter_email ||
                  incident.reporter_phone) && (
                  <div className="pt-2 border-t border-[hsl(var(--border))]">
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {isVd2 || isEPMCL
                        ? t("incidents.reporter")
                        : t(
                            "incidents.callerInformation",
                            "Caller Information",
                          )}
                    </label>
                    <div className="mt-1 space-y-1.5">
                      {incident.reporter_name && (
                        <button
                          type="button"
                          onClick={() => {
                            const phone = incident.reporter_phone;
                            if (phone) {
                              setIncomingCallNumber(phone);
                              setIncomingCallName(incident.reporter_name);
                              setOpenCallerIncidents(true);
                              setIsCallerIncidentsMinimized(false);
                              setReporterId(null);
                            }
                          }}
                          className="text-sm text-[hsl(var(--primary))] hover:underline flex items-center gap-1.5 text-left"
                        >
                          <User className="w-3.5 h-3.5" />
                          {incident.reporter_name}
                        </button>
                      )}
                      {incident.reporter_email && (
                        <a
                          href={`mailto:${incident.reporter_email}`}
                          className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                            />
                          </svg>
                          {incident.reporter_email}
                        </a>
                      )}
                      {incident.reporter_phone && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              window.dispatchEvent(
                                new CustomEvent("initiate-call", {
                                  detail: { number: incident.reporter_phone },
                                }),
                              );
                            }}
                            className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {incident.reporter_phone}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              {/* Reporter - compact */}
              {!isVd2 && !isEPMCL && !incident.reporter_hidden ? (
                <div className="pt-2 border-t border-[hsl(var(--border))]">
                  <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {t("incidents.reporter")}
                  </label>
                  <div className="mt-1 flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const phone = incident.reporter?.phone;
                        if (phone) {
                          setIncomingCallNumber(phone);
                          setReporterId(incident.reporter?.id || null);
                          setIncomingCallName(reporterName);
                          setOpenCallerIncidents(true);
                          setIsCallerIncidentsMinimized(false);
                        }
                      }}
                      className="text-sm text-[hsl(var(--primary))] hover:underline flex items-center gap-1.5 text-left"
                    >
                      <User className="w-3.5 h-3.5" />
                      {reporterName}
                    </button>

                    {incident.reporter?.email && (
                      <a
                        href={`mailto:${incident.reporter?.email}`}
                        className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                      >
                        <svg
                          className="w-3.5 h-3.5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                          />
                        </svg>
                        {incident.reporter?.email}
                      </a>
                    )}
                    {incident.reporter?.phone ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const phone = incident.reporter?.phone;
                            window.dispatchEvent(
                              new CustomEvent("initiate-call", {
                                detail: { number: phone },
                              }),
                            );
                          }}
                          className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {incident.reporter.phone}
                        </button>
                      </div>
                    ) : null}
                    {incident.reporter?.alternate_mobile ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const phone = incident.reporter?.alternate_mobile;
                            window.dispatchEvent(
                              new CustomEvent("initiate-call", {
                                detail: { number: phone },
                              }),
                            );
                          }}
                          className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                          title={t(
                            "users.alternateMobile",
                            "Alternate Mobile Number",
                          )}
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {incident.reporter.alternate_mobile}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Geolocation - only show if has coordinates */}
              {incident.latitude !== undefined &&
                incident.longitude !== undefined && (
                  <div className="pt-2 border-t border-[hsl(var(--border))]">
                    <label className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                      {t("incidents.geolocation")}
                    </label>
                    <div className="mt-1.5 space-y-1.5">
                      {/* Map - smaller height */}
                      <div className="relative h-32 rounded-lg overflow-hidden border border-[hsl(var(--border))]">
                        <SingleLocationMap
                          latitude={incident.latitude}
                          longitude={incident.longitude}
                        />
                        <button
                          type="button"
                          onClick={() => setLocationMapModalOpen(true)}
                          className="absolute top-2 right-2 z-50 p-1 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-md shadow-md hover:bg-white transition-all text-gray-600 hover:text-blue-600"
                          title={t("locationPicker.expandMap")}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                      </div>
                      {/* Compact location info */}
                      <div className="text-xs text-[hsl(var(--muted-foreground))]">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[hsl(var(--primary))]" />
                          <span className="font-medium text-[hsl(var(--foreground))]">
                            {incident.latitude?.toFixed(6)},{" "}
                            {incident.longitude?.toFixed(6)}
                          </span>
                        </div>
                        {incident.address && (
                          <p className="mt-0.5 pl-5 break-words">
                            {incident.address}
                          </p>
                        )}
                        {(incident.city ||
                          incident.state ||
                          incident.country) && (
                          <p className="pl-5">
                            {[
                              incident.city,
                              incident.state,
                              incident.country,
                              incident.postal_code,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* feedback view */}
          {incident.feedback && incident.feedback.length > 0 && (
            <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-4 shadow-sm">
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-2">
                {t("incidents.feedback")}
              </h3>
              <div className="space-y-3">
                {/* Two-column grid for compact display */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm text-[hsl(var(--foreground))]">
                      <Star className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                      <span className="text-gray-500 whitespace-nowrap">
                        " {incident.feedback?.[0].comment} "
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Workflow Info */}
          {incident.workflow && (
            <div className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-4">
                {t("incidents.workflow")}
              </h3>
              <p className="text-sm text-[hsl(var(--foreground))]">
                {getLocalizedName(incident.workflow)}
              </p>
              {incident.workflow.description && (
                <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1 mb-4">
                  {/* workflow model has description_ar but when checked api response not available */}
                  {i18n.language === "ar" && incident.workflow.description_ar
                    ? incident.workflow.description_ar
                    : incident.workflow.description}
                </p>
              )}
              {fullWorkflow && (
                <div className="mt-4 pt-4 border-t border-[hsl(var(--border))]">
                  <MiniWorkflowView
                    workflow={fullWorkflow}
                    currentStateId={incident.current_state?.id}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Transition Modal — step-by-step wizard */}
      {transitionModalOpen &&
        selectedTransition &&
        (() => {
          const isLastStep = transitionStep === transitionSteps.length - 1;
          const trans = selectedTransition.transition;
          const currentStepKey = transitionSteps[transitionStep];
          const stepTitles: Record<string, string> = {
            department: t("incidents.departmentAssignment"),
            user: t("incidents.userAssignment"),
            field_changes: t("incidents.fieldChanges"),
            duration: t("incidents.closingDuration", "Duration"),
            attachment: t("incidents.attachment"),
            feedback: t("incidents.feedback"),
            comment: t("incidents.comment"),
          };
          const isMandatory =
            (currentStepKey === "comment" &&
              selectedTransition.requirements?.some(
                (r) => r.requirement_type === "comment" && r.is_mandatory,
              )) ||
            (currentStepKey === "attachment" &&
              selectedTransition.requirements?.some(
                (r) => r.requirement_type === "attachment" && r.is_mandatory,
              )) ||
            (currentStepKey === "feedback" &&
              selectedTransition.requirements?.some(
                (r) => r.requirement_type === "feedback" && r.is_mandatory,
              )) ||
            (currentStepKey === "department" &&
              trans.auto_detect_department &&
              !trans.assign_department_id) ||
            (currentStepKey === "user" &&
              trans.manual_select_user &&
              !trans.assign_user_id) ||
            currentStepKey === "duration";

          return (
            <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
              <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-start justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
                  <div>
                    <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                      {t("incidents.executeTransition")}
                    </h3>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                      {t("incidents.stepOf", {
                        current: transitionStep + 1,
                        total: transitionSteps.length,
                      })}
                    </p>
                  </div>
                  <button
                    onClick={closeTransitionModal}
                    className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] rounded-lg transition-colors mt-0.5"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Fixed info: from→to state + step progress dots */}
                <div className="px-6 py-3 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
                  <div className="flex items-center justify-center gap-3 text-sm">
                    <span
                      className="px-3 py-1 rounded-full font-medium"
                      style={{
                        backgroundColor: trans.from_state?.color
                          ? `${trans.from_state.color}20`
                          : "hsl(var(--muted))",
                        color:
                          trans.from_state?.color || "hsl(var(--foreground))",
                      }}
                    >
                      {getLocalizedName(trans.from_state) ||
                        t("incidents.current")}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[hsl(var(--muted-foreground))] rtl:-rotate-180" />
                    <span
                      className="px-3 py-1 rounded-full font-medium"
                      style={{
                        backgroundColor: trans.to_state?.color
                          ? `${trans.to_state.color}20`
                          : "hsl(var(--muted))",
                        color:
                          trans.to_state?.color || "hsl(var(--foreground))",
                      }}
                    >
                      {getLocalizedName(trans.to_state) || t("incidents.next")}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-2">
                    {transitionSteps.map((_, idx) => (
                      <div
                        key={idx}
                        className={`rounded-full transition-all duration-200 ${
                          idx === transitionStep
                            ? "w-4 h-2 bg-[hsl(var(--primary))]"
                            : idx < transitionStep
                              ? "w-2 h-2 bg-[hsl(var(--primary)/0.4)]"
                              : "w-2 h-2 bg-[hsl(var(--border))]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Step content */}
                <div
                  key={currentStepKey}
                  className="flex-1 overflow-y-auto p-6 space-y-4"
                >
                  {/* Step label — field changes show required markers per field */}
                  <div
                    className={`flex items-center justify-between ${currentStepKey === "field_changes" ? "hidden" : ""}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-[hsl(var(--foreground))]">
                        {stepTitles[currentStepKey]}
                      </span>
                      {transitionSteps.length >= 1 && (
                        <>
                          {isMandatory ? (
                            <span className="text-red-500 font-bold">*</span>
                          ) : (
                            <span className="text-xs text-[hsl(var(--muted-foreground))]">
                              ({t("incidents.optional")})
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* ── DEPARTMENT STEP ── */}
                  {currentStepKey === "department" &&
                    (matchLoading ? (
                      <div className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                        <div className="w-4 h-4 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
                        {t("incidents.loadingAssignmentOptions")}
                      </div>
                    ) : trans.assign_department_id ? (
                      <p className="text-sm text-[hsl(var(--foreground))]">
                        {t("incidents.willAssignTo")}{" "}
                        <span className="font-medium">
                          {getLocalizedName(trans.assign_department) ||
                            t("incidents.department")}
                        </span>
                      </p>
                    ) : momraFilteredDepartmentMatch ? (
                      momraFilteredDepartmentMatch.departments.length === 0 ? (
                        <p className="text-sm text-red-600 font-medium">
                          {t(
                            "incidents.noDepartmentAssigned",
                            "No department assigned - Contact administrator for this",
                          )}
                        </p>
                      ) : momraFilteredDepartmentMatch.single_match ? (
                        <p className="text-sm text-[hsl(var(--foreground))]">
                          {t("incidents.willAssignTo")}{" "}
                          <span className="font-medium">
                            {getLocalizedName(
                              momraFilteredDepartmentMatch.departments[0],
                            )}
                          </span>
                        </p>
                      ) : (
                        (() => {
                          const allDepts =
                            momraFilteredDepartmentMatch.departments;
                          const deptIdSet = new Set(allDepts.map((d) => d.id));
                          const parentIds = new Set(
                            allDepts
                              .map((d) => d.parent_id)
                              .filter(
                                (pid): pid is string =>
                                  pid !== null && deptIdSet.has(pid),
                              ),
                          );
                          const isLeaf = (id: string) => !parentIds.has(id);
                          const childrenMap = new Map<
                            string | null,
                            Department[]
                          >();
                          allDepts.forEach((d) => {
                            const key =
                              d.parent_id && deptIdSet.has(d.parent_id)
                                ? d.parent_id
                                : null;
                            if (!childrenMap.has(key)) childrenMap.set(key, []);
                            childrenMap.get(key)!.push(d);
                          });
                          const searchActive =
                            deptSearchQuery.trim().length > 0;
                          const filteredFlat = searchActive
                            ? allDepts.filter((d) =>
                                d.name
                                  .toLowerCase()
                                  .includes(deptSearchQuery.toLowerCase()),
                              )
                            : [];
                          const toggleDept = (id: string) =>
                            setCollapsedDeptIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              return next;
                            });
                          const renderDeptRow = (
                            dept: Department,
                            indent = 0,
                          ): React.ReactNode => {
                            const hasChildren = childrenMap.has(dept.id);
                            const isCollapsed = collapsedDeptIds.has(dept.id);
                            const isSelected = selectedDepartmentId === dept.id;
                            const isSelectableLeaf = isLeaf(dept.id);
                            return (
                              <React.Fragment key={dept.id}>
                                <div
                                  className={`flex items-center gap-1 px-3 py-2 transition-colors ${isSelectableLeaf ? "cursor-pointer hover:bg-[hsl(var(--muted)/0.5)]" : "cursor-default"} ${isSelected ? "bg-[hsl(var(--primary)/0.1)]" : ""}`}
                                  style={{
                                    paddingLeft: `${12 + indent * 16}px`,
                                  }}
                                  onClick={() => {
                                    if (!isSelectableLeaf) return;
                                    setSelectedDepartmentId(dept.id);
                                    if (transitionErrors.department)
                                      setTransitionErrors((prev) => ({
                                        ...prev,
                                        department: "",
                                      }));
                                  }}
                                >
                                  {hasChildren ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleDept(dept.id);
                                      }}
                                      className="p-0.5 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                                    >
                                      <ChevronDown
                                        className={`w-3 h-3 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                                      />
                                    </button>
                                  ) : (
                                    <span className="w-4" />
                                  )}
                                  <span
                                    className={`text-sm flex-1 truncate ${isSelected ? "text-[hsl(var(--primary))] font-medium" : "text-[hsl(var(--foreground))]"} ${!isSelectableLeaf ? "opacity-60" : ""}`}
                                  >
                                    {getLocalizedName(dept)}
                                  </span>
                                  {isSelected && (
                                    <CheckCircle2 className="w-4 h-4 text-[hsl(var(--primary))] flex-shrink-0" />
                                  )}
                                </div>
                                {hasChildren &&
                                  !isCollapsed &&
                                  (childrenMap.get(dept.id) || []).map(
                                    (child) => renderDeptRow(child, indent + 1),
                                  )}
                              </React.Fragment>
                            );
                          };
                          return (
                            <>
                              <div className="relative mb-2">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                                <input
                                  type="text"
                                  value={deptSearchQuery}
                                  onChange={(e) =>
                                    setDeptSearchQuery(e.target.value)
                                  }
                                  placeholder={t("incidents.searchDepartments")}
                                  className="w-full pl-8 pr-3 py-1.5 text-sm bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-md text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-1 focus:ring-[hsl(var(--primary))]"
                                />
                              </div>
                              <div
                                className={`border rounded-md overflow-y-auto max-h-52 bg-[hsl(var(--background))] ${transitionErrors.department ? "border-red-500" : "border-[hsl(var(--border))]"}`}
                              >
                                {searchActive ? (
                                  filteredFlat.length === 0 ? (
                                    <p className="text-sm text-[hsl(var(--muted-foreground))] px-3 py-2">
                                      {t("common.noResults")}
                                    </p>
                                  ) : (
                                    filteredFlat
                                      .filter((d) => isLeaf(d.id))
                                      .map((dept) => {
                                        const isSel =
                                          selectedDepartmentId === dept.id;
                                        return (
                                          <div
                                            key={dept.id}
                                            className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-[hsl(var(--muted)/0.5)] transition-colors ${isSel ? "bg-[hsl(var(--primary)/0.1)]" : ""}`}
                                            onClick={() => {
                                              setSelectedDepartmentId(dept.id);
                                              if (transitionErrors.department)
                                                setTransitionErrors((prev) => ({
                                                  ...prev,
                                                  department: "",
                                                }));
                                            }}
                                          >
                                            <span
                                              className={`text-sm flex-1 truncate ${isSel ? "text-[hsl(var(--primary))] font-medium" : "text-[hsl(var(--foreground))]"}`}
                                            >
                                              {getLocalizedName(dept)}
                                            </span>
                                            {isSel && (
                                              <CheckCircle2 className="w-4 h-4 text-[hsl(var(--primary))] flex-shrink-0" />
                                            )}
                                          </div>
                                        );
                                      })
                                  )
                                ) : (
                                  (childrenMap.get(null) || []).map((dept) =>
                                    renderDeptRow(dept, 0),
                                  )
                                )}
                              </div>
                              {transitionErrors.department && (
                                <p className="text-xs text-red-500 mt-1">
                                  {transitionErrors.department}
                                </p>
                              )}
                            </>
                          );
                        })()
                      )
                    ) : (
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        {t("incidents.loadingDepartments")}
                      </p>
                    ))}

                  {/* ── USER STEP ── */}
                  {currentStepKey === "user" &&
                    (matchLoading ? (
                      <div className="flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
                        <div className="w-4 h-4 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
                        {t("incidents.loadingAssignmentOptions")}
                      </div>
                    ) : trans.assign_user_id ? (
                      <p className="text-sm text-[hsl(var(--foreground))]">
                        {t("incidents.willAssignTo")}{" "}
                        <span className="font-medium">
                          {trans.assign_user?.first_name ||
                            trans.assign_user?.username ||
                            t("incidents.assignee")}
                        </span>
                      </p>
                    ) : trans.manual_select_user ? (
                      userMatchResult ? (
                        userMatchResult.users.length === 0 ? (
                          <>
                            <p className="text-sm text-amber-600">
                              {t("incidents.noUsersWithRole")}
                            </p>
                            {transitionErrors.user && (
                              <p className="text-xs text-red-500 mt-1">
                                {transitionErrors.user}
                              </p>
                            )}
                          </>
                        ) : userMatchResult.single_match ? (
                          <div className="flex items-center gap-2 px-3 py-2 bg-[hsl(var(--primary)/0.05)] border border-[hsl(var(--primary)/0.2)] rounded-md">
                            <User className="w-4 h-4 text-[hsl(var(--primary))]" />
                            <span className="text-sm text-[hsl(var(--foreground))] font-medium">
                              {userMatchResult.users[0].first_name
                                ? `${userMatchResult.users[0].first_name} ${userMatchResult.users[0].last_name || ""}`
                                : userMatchResult.users[0].username}
                            </span>
                            <span className="text-xs text-[hsl(var(--muted-foreground))] ml-auto">
                              {t("incidents.autoSelected")}
                            </span>
                          </div>
                        ) : (
                          (() => {
                            const allUsers = userMatchResult.users;
                            const assignmentRoles =
                              selectedTransition.transition.assignment_roles ??
                              [];
                            const searchActive =
                              userSearchQuery.trim().length > 0;
                            const filteredUsers = searchActive
                              ? allUsers.filter((u) =>
                                  `${u.first_name || ""} ${u.last_name || ""} ${u.username} ${u.email}`
                                    .toLowerCase()
                                    .includes(userSearchQuery.toLowerCase()),
                                )
                              : allUsers;
                            const roleGroups: Array<{
                              role: (typeof assignmentRoles)[0];
                              users: typeof allUsers;
                            }> = assignmentRoles.map((role) => ({
                              role,
                              users: allUsers.filter((u) =>
                                u.roles?.some((r) => r.id === role.id),
                              ),
                            }));
                            const allGroupKeys = roleGroups.map(
                              (g) => g.role.id,
                            );
                            const allCollapsed =
                              allGroupKeys.length > 0 &&
                              allGroupKeys.every((k) =>
                                collapsedUserGroups.has(k),
                              );
                            const allUsersSelected =
                              allUsers.length > 0 &&
                              allUsers.every((u) =>
                                selectedUserIds.includes(u.id),
                              );
                            const someSelected = selectedUserIds.length > 0;
                            const allFilteredSelected =
                              filteredUsers.length > 0 &&
                              filteredUsers.every((u) =>
                                selectedUserIds.includes(u.id),
                              );
                            const someFilteredSelected = filteredUsers.some(
                              (u) => selectedUserIds.includes(u.id),
                            );
                            const toggleSelectUser = (
                              userId: string,
                              isChecked: boolean,
                            ) => {
                              setSelectedUserIds((prev) =>
                                isChecked
                                  ? prev.filter((id) => id !== userId)
                                  : [...prev, userId],
                              );
                              if (transitionErrors.user)
                                setTransitionErrors((prev) => ({
                                  ...prev,
                                  user: "",
                                }));
                            };
                            const renderUserRow = (
                              user: UserType,
                              indent = false,
                            ) => {
                              const isChecked = selectedUserIds.includes(
                                user.id,
                              );
                              return (
                                <label
                                  key={user.id}
                                  className={`flex items-center gap-2 py-2 pr-3 cursor-pointer hover:bg-[hsl(var(--muted)/0.5)] select-none border-b border-[hsl(var(--border))] last:border-0 ${isChecked ? "bg-[hsl(var(--primary)/0.04)]" : ""}`}
                                  style={{
                                    paddingLeft: indent ? "28px" : "12px",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() =>
                                      toggleSelectUser(user.id, isChecked)
                                    }
                                    className="rounded flex-shrink-0"
                                  />
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-sm text-[hsl(var(--foreground))] font-medium truncate">
                                      {user.first_name
                                        ? `${user.first_name} ${user.last_name || ""}`.trim()
                                        : user.username}
                                    </span>
                                    <span className="text-xs text-[hsl(var(--muted-foreground))] truncate">
                                      {user.email}
                                    </span>
                                  </div>
                                </label>
                              );
                            };
                            return (
                              <>
                                {selectedUserIds.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mb-2">
                                    {selectedUserIds.map((id) => {
                                      const u = allUsers.find(
                                        (x) => x.id === id,
                                      );
                                      if (!u) return null;
                                      return (
                                        <span
                                          key={id}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.2)]"
                                        >
                                          {u.first_name
                                            ? `${u.first_name} ${u.last_name || ""}`.trim()
                                            : u.username}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedUserIds((prev) =>
                                                prev.filter((x) => x !== id),
                                              )
                                            }
                                            className="hover:text-red-500 leading-none"
                                          >
                                            ×
                                          </button>
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                                <div className="flex items-center gap-2 mb-1">
                                  <div className="relative flex-1">
                                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                                    <input
                                      type="text"
                                      value={userSearchQuery}
                                      onChange={(e) =>
                                        setUserSearchQuery(e.target.value)
                                      }
                                      placeholder={t("incidents.searchUsers")}
                                      className="w-full pl-8 pr-3 py-1.5 text-sm bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-md text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                                    />
                                  </div>
                                  {!searchActive && roleGroups.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCollapsedUserGroups(
                                          allCollapsed
                                            ? new Set()
                                            : new Set(allGroupKeys),
                                        )
                                      }
                                      className="flex-shrink-0 text-xs text-[hsl(var(--primary))] hover:underline whitespace-nowrap"
                                    >
                                      {allCollapsed
                                        ? t("common.expandAll")
                                        : t("common.collapseAll")}
                                    </button>
                                  )}
                                </div>
                                <div
                                  className={`border rounded-md overflow-y-auto max-h-52 bg-[hsl(var(--background))] ${transitionErrors.user ? "border-red-500" : "border-[hsl(var(--border))]"}`}
                                >
                                  <label className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-[hsl(var(--muted)/0.5)] border-b border-[hsl(var(--border))] select-none sticky top-0 bg-[hsl(var(--background))] z-10">
                                    <input
                                      type="checkbox"
                                      checked={
                                        searchActive
                                          ? allFilteredSelected
                                          : allUsersSelected
                                      }
                                      ref={(el) => {
                                        if (el)
                                          el.indeterminate = searchActive
                                            ? !allFilteredSelected &&
                                              someFilteredSelected
                                            : !allUsersSelected && someSelected;
                                      }}
                                      onChange={() => {
                                        const targets = searchActive
                                          ? filteredUsers
                                          : allUsers;
                                        const allSel = targets.every((u) =>
                                          selectedUserIds.includes(u.id),
                                        );
                                        if (allSel) {
                                          setSelectedUserIds((prev) =>
                                            prev.filter(
                                              (id) =>
                                                !targets.some(
                                                  (u) => u.id === id,
                                                ),
                                            ),
                                          );
                                        } else {
                                          setSelectedUserIds((prev) => [
                                            ...prev,
                                            ...targets
                                              .filter(
                                                (u) => !prev.includes(u.id),
                                              )
                                              .map((u) => u.id),
                                          ]);
                                        }
                                        if (transitionErrors.user)
                                          setTransitionErrors((prev) => ({
                                            ...prev,
                                            user: "",
                                          }));
                                      }}
                                      className="rounded"
                                    />
                                    <span className="text-sm font-medium text-[hsl(var(--foreground))]">
                                      {searchActive
                                        ? t("common.selectAllFiltered")
                                        : t("common.selectAll")}
                                    </span>
                                    <span className="ml-auto text-xs text-[hsl(var(--muted-foreground))]">
                                      {selectedUserIds.length}/{allUsers.length}{" "}
                                      {t("common.selected")}
                                    </span>
                                  </label>
                                  {searchActive ? (
                                    filteredUsers.length === 0 ? (
                                      <p className="px-3 py-3 text-sm text-[hsl(var(--muted-foreground))] text-center">
                                        {t("common.noResults")}
                                      </p>
                                    ) : (
                                      filteredUsers.map((u) =>
                                        renderUserRow(u, false),
                                      )
                                    )
                                  ) : (
                                    roleGroups.map(({ role, users }) => {
                                      const isCollapsed =
                                        collapsedUserGroups.has(role.id);
                                      const groupAllSelected =
                                        users.length > 0 &&
                                        users.every((u) =>
                                          selectedUserIds.includes(u.id),
                                        );
                                      const groupSomeSelected = users.some(
                                        (u) => selectedUserIds.includes(u.id),
                                      );
                                      return (
                                        <React.Fragment key={role.id}>
                                          <div className="flex items-center border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setCollapsedUserGroups(
                                                  (prev) => {
                                                    const next = new Set(prev);
                                                    if (next.has(role.id))
                                                      next.delete(role.id);
                                                    else next.add(role.id);
                                                    return next;
                                                  },
                                                )
                                              }
                                              className="flex items-center gap-1.5 px-3 py-1.5 flex-1 hover:bg-[hsl(var(--muted)/0.5)] transition-colors min-w-0"
                                            >
                                              {isCollapsed ? (
                                                <ChevronRight className="w-3 h-3 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                                              ) : (
                                                <ChevronDown className="w-3 h-3 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                                              )}
                                              <span className="text-xs font-semibold text-[hsl(var(--foreground))] truncate">
                                                {role.name}
                                              </span>
                                              <span className="text-xs text-[hsl(var(--muted-foreground))] ml-1 flex-shrink-0">
                                                ({users.length})
                                              </span>
                                            </button>
                                            <label className="flex items-center pr-3 cursor-pointer select-none flex-shrink-0">
                                              <input
                                                type="checkbox"
                                                checked={groupAllSelected}
                                                disabled={users.length === 0}
                                                ref={(el) => {
                                                  if (el)
                                                    el.indeterminate =
                                                      !groupAllSelected &&
                                                      groupSomeSelected;
                                                }}
                                                onChange={() => {
                                                  if (groupAllSelected) {
                                                    setSelectedUserIds((prev) =>
                                                      prev.filter(
                                                        (id) =>
                                                          !users.some(
                                                            (u) => u.id === id,
                                                          ),
                                                      ),
                                                    );
                                                  } else {
                                                    setSelectedUserIds(
                                                      (prev) => [
                                                        ...prev,
                                                        ...users
                                                          .filter(
                                                            (u) =>
                                                              !prev.includes(
                                                                u.id,
                                                              ),
                                                          )
                                                          .map((u) => u.id),
                                                      ],
                                                    );
                                                  }
                                                  if (transitionErrors.user)
                                                    setTransitionErrors(
                                                      (prev) => ({
                                                        ...prev,
                                                        user: "",
                                                      }),
                                                    );
                                                }}
                                                className="rounded"
                                              />
                                            </label>
                                          </div>
                                          {!isCollapsed &&
                                            (users.length === 0 ? (
                                              <p className="px-6 py-2 text-xs text-[hsl(var(--muted-foreground))]">
                                                {t("incidents.noUsersWithRole")}
                                              </p>
                                            ) : (
                                              users.map((u) =>
                                                renderUserRow(u, true),
                                              )
                                            ))}
                                        </React.Fragment>
                                      );
                                    })
                                  )}
                                </div>
                                {transitionErrors.user && (
                                  <p className="text-xs text-red-500 mt-1">
                                    {transitionErrors.user}
                                  </p>
                                )}
                              </>
                            );
                          })()
                        )
                      ) : (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                          {t("incidents.loadingUsers")}
                        </p>
                      )
                    ) : trans.auto_match_user ? (
                      userMatchResult ? (
                        userMatchResult.users.length === 0 ? (
                          <p className="text-sm text-amber-600">
                            {t("incidents.noMatchingUsers")}
                          </p>
                        ) : (
                          <div>
                            <p className="text-sm text-[hsl(var(--foreground))] mb-2">
                              {t("incidents.willAssignToUsers", {
                                count: userMatchResult.users.length,
                              })}
                            </p>
                            <div className="border border-[hsl(var(--border))] rounded-md overflow-y-auto max-h-40 divide-y divide-[hsl(var(--border))]">
                              {userMatchResult.users.map((user) => (
                                <div
                                  key={user.id}
                                  className="flex items-center gap-2 px-3 py-2"
                                >
                                  <User className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-sm text-[hsl(var(--foreground))] font-medium truncate">
                                      {user.first_name
                                        ? `${user.first_name} ${user.last_name || ""}`.trim()
                                        : user.username}
                                    </span>
                                    <span className="text-xs text-[hsl(var(--muted-foreground))] truncate">
                                      {user.email}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )
                      ) : (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">
                          {t("incidents.autoAssignRoleCriteria")}
                        </p>
                      )
                    ) : (
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        {t("incidents.noAssignmentConfigured")}
                      </p>
                    ))}

                  {/* Attachment */}
                  {currentStepKey === "attachment" && (
                    <div>
                      {transitionAttachment.length > 0 ? (
                        <div className="space-y-3">
                          {transitionAttachment.map((file, index) => {
                            const invalid =
                              isTransitionAttachmentOversized(file);
                            return (
                              <div
                                key={`${file.name}-${file.size}-${index}`}
                                className={cn(
                                  "flex items-center justify-between p-3 border rounded-lg",
                                  invalid
                                    ? "bg-red-50 border-red-400"
                                    : "bg-primary/10 border-primary",
                                )}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Paperclip
                                    className={cn(
                                      "w-4 h-4",
                                      invalid
                                        ? "text-red-500"
                                        : "text-[hsl(var(--muted-foreground))]",
                                    )}
                                  />
                                  <span
                                    className={cn(
                                      "text-sm truncate max-w-[200px]",
                                      invalid
                                        ? "text-red-600"
                                        : "text-[hsl(var(--foreground))]",
                                    )}
                                  >
                                    {file.name}
                                  </span>
                                  <span
                                    className={cn(
                                      "text-xs",
                                      invalid
                                        ? "text-red-500"
                                        : "text-[hsl(var(--muted-foreground))]",
                                    )}
                                  >
                                    ({(file.size / 1024).toFixed(1)}{" "}
                                    {t("common.kb")})
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransitionAttachment((prev) => {
                                      const next = prev.filter(
                                        (_, i) => i !== index,
                                      );
                                      setTransitionErrors((errPrev) => ({
                                        ...errPrev,
                                        attachment:
                                          validateTransitionAttachments(next),
                                      }));
                                      return next;
                                    });
                                  }}
                                  className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}

                          <div className="flex flex-wrap items-center gap-3">
                            {transitionAttachmentAllowsMultiple ? (
                              <label
                                className={cn(
                                  "inline-flex items-center gap-2 px-4 py-2 bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] rounded-lg transition-opacity",
                                  transitionAttachmentLimitReached
                                    ? "opacity-50 cursor-not-allowed"
                                    : "cursor-pointer hover:opacity-90",
                                )}
                              >
                                <Upload className="w-4 h-4" />
                                {validatingTransitionAttachments
                                  ? t(
                                      "incidents.validatingImages",
                                      "Checking photos...",
                                    )
                                  : transitionAttachmentLimitReached
                                    ? t("incidents.attachmentLimit", {
                                        max: MAX_TRANSITION_ATTACHMENTS,
                                        defaultValue: `Max ${MAX_TRANSITION_ATTACHMENTS} attachments`,
                                      })
                                    : t(
                                        "incidents.addMoreAttachments",
                                        "Add more attachments",
                                      )}
                                <input
                                  type="file"
                                  className="hidden"
                                  multiple
                                  accept={attachmentPolicy.accept}
                                  disabled={
                                    transitionAttachmentLimitReached ||
                                    validatingTransitionAttachments
                                  }
                                  onChange={(e) => {
                                    const files = e.target.files;
                                    if (!files) return;
                                    void addTransitionAttachmentFiles(
                                      Array.from(files),
                                    );
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => {
                                setTransitionAttachment([]);
                                setTransitionErrors((prev) => ({
                                  ...prev,
                                  attachment: "",
                                }));
                              }}
                              className="text-sm text-[hsl(var(--foreground))] underline"
                            >
                              {t(
                                "incidents.removeAllAttachments",
                                "Remove all attachments",
                              )}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label
                          className={`flex items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer hover:border-[hsl(var(--primary))] hover:bg-[hsl(var(--muted)/0.3)] transition-colors ${transitionErrors.attachment ? "border-red-500" : "border-[hsl(var(--border))]"}`}
                        >
                          <Upload className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                          <span className="text-sm text-[hsl(var(--muted-foreground))]">
                            {validatingTransitionAttachments
                              ? t(
                                  "incidents.validatingImages",
                                  "Checking photos...",
                                )
                              : t("incidents.clickToUpload")}
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            multiple={transitionAttachmentAllowsMultiple}
                            accept={attachmentPolicy.accept}
                            disabled={validatingTransitionAttachments}
                            onChange={(e) => {
                              const files = e.target.files;
                              if (!files) return;
                              const selectedFiles = Array.from(files);
                              if (selectedFiles.length > 0) {
                                void addTransitionAttachmentFiles(
                                  selectedFiles,
                                  !transitionAttachmentAllowsMultiple,
                                );
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                      <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                        {attachmentPolicy.hint}
                      </p>
                      {transitionErrors.attachment && (
                        <p className="text-xs text-red-500 mt-1">
                          {transitionErrors.attachment}
                        </p>
                      )}
                      <div className="mt-2 space-y-2">
                        <PolicyRejectedList policy={attachmentPolicy} />
                        <RejectedAttachmentsList
                          items={transitionImageValidation.rejected}
                          onDismiss={transitionImageValidation.clearRejected}
                        />
                      </div>
                    </div>
                  )}

                  {/* Feedback */}
                  {currentStepKey === "feedback" && (
                    <div>
                      <div className="p-2 bg-[hsl(var(--muted)/0.5)] rounded-lg space-y-3">
                        {/* Feedback Comment */}
                        {selectedTransition.requirements?.find(
                          (x) => x.requirement_type === "rating",
                        ) && (
                          <div className="flex flex-col gap-2 w-full p-2 bg-background/35 rounded-lg">
                            <span className="text-sm text-[hsl(var(--muted-foreground))] mb-2 flex flex-row gap-1">
                              {t(
                                "incidents.rateYourExperience",
                                "Rate your experience with this resolution",
                              )}
                              {selectedTransition.requirements?.find(
                                (x) => x.requirement_type === "rating",
                              )?.is_mandatory && (
                                <span className="text-red-500">*</span>
                              )}
                            </span>
                            <div className="flex flex-col justify-center items-center gap-2">
                              <div className="flex flex-row">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <div
                                    key={star}
                                    onClick={() => setFeedbackRating(star)}
                                  >
                                    <Star
                                      fill={
                                        star <= feedbackRating
                                          ? "#FFD700"
                                          : "#CCC"
                                      }
                                      name={
                                        star <= feedbackRating
                                          ? "star"
                                          : "star-outline"
                                      }
                                      size={40}
                                      color={
                                        star <= feedbackRating
                                          ? "#FFD700"
                                          : "#CCC"
                                      }
                                    />
                                  </div>
                                ))}
                              </div>
                              {feedbackRating > 0 && (
                                <span className="text-sm">
                                  {feedbackRating === 1 &&
                                    t("incidents.ratingPoor")}
                                  {feedbackRating === 2 &&
                                    t("incidents.ratingFair")}
                                  {feedbackRating === 3 &&
                                    t("incidents.ratingGood")}
                                  {feedbackRating === 4 &&
                                    t("incidents.ratingVeryGood")}
                                  {feedbackRating === 5 &&
                                    t("incidents.ratingExcellent")}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                        <div className="space-y-3">
                          {feedbackTemplates?.length ? (
                            <Select
                              value={
                                feedbackTemplates.some(
                                  (tpl: any) =>
                                    tpl.feedback_text ===
                                    transitionFeedbackComment,
                                )
                                  ? transitionFeedbackComment
                                  : ""
                              }
                              onChange={(v) => {
                                setTransitionFeedbackComment(v);

                                if (transitionErrors.feedbackComment) {
                                  setTransitionErrors((prev) => ({
                                    ...prev,
                                    feedbackComment: "",
                                  }));
                                }
                              }}
                              options={[
                                {
                                  value: "",
                                  label: t("common.selectFeedback"),
                                },
                                ...feedbackTemplates.map((tpl: any) => ({
                                  value: tpl.feedback_text,
                                  label: tpl.feedback_text,
                                })),
                              ]}
                            />
                          ) : (
                            <textarea
                              value={transitionFeedbackComment}
                              onChange={(e) => {
                                setTransitionFeedbackComment(e.target.value);

                                if (transitionErrors.feedbackComment) {
                                  setTransitionErrors((prev) => ({
                                    ...prev,
                                    feedbackComment: "",
                                  }));
                                }
                              }}
                              placeholder={t(
                                "incidents.feedbackCommentPlaceholder",
                              )}
                              rows={3}
                              className={`w-full px-3 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none ${
                                transitionErrors.feedback
                                  ? "border-red-500"
                                  : "border-[hsl(var(--border))]"
                              }`}
                            />
                          )}

                          {transitionErrors.feedback && (
                            <p className="text-xs text-red-500 ">
                              {transitionErrors.feedback}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Field Changes */}
                  {currentStepKey === "field_changes" &&
                    trans.field_changes &&
                    trans.field_changes.length > 0 && (
                      <div className="space-y-3">
                        {trans.field_changes!.map((fc) => (
                          <div key={fc.id}>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
                              {getLocalizedField(fc, "label") || fc.field_name}
                              {fc.is_required && (
                                <span className="text-red-500 ml-1">*</span>
                              )}
                            </label>
                            {fc.field_name === "priority" && (
                              <>
                                <Select
                                  invalid={!!transitionErrors[fc.field_name]}
                                  value={
                                    transitionFieldValues[fc.field_name] || ""
                                  }
                                  onChange={(v) => {
                                    setTransitionFieldValues((prev) => ({
                                      ...prev,
                                      [fc.field_name]: v,
                                    }));
                                    if (transitionErrors[fc.field_name])
                                      setTransitionErrors((prev) => ({
                                        ...prev,
                                        [fc.field_name]: "",
                                      }));
                                  }}
                                  options={[
                                    {
                                      value: "",
                                      label: t("incidents.selectPriority"),
                                    },
                                    { value: "1", label: t("priorities.low") },
                                    {
                                      value: "2",
                                      label: t("priorities.medium"),
                                    },
                                    { value: "3", label: t("priorities.high") },
                                    {
                                      value: "4",
                                      label: t("priorities.urgent"),
                                    },
                                    {
                                      value: "5",
                                      label: t("priorities.critical"),
                                    },
                                  ]}
                                />
                                {transitionErrors[fc.field_name] && (
                                  <p className="text-xs text-red-500 mt-1">
                                    {transitionErrors[fc.field_name]}
                                  </p>
                                )}
                              </>
                            )}
                            {fc.field_name === "department_id" && (
                              <TreeSelect
                                data={(() => {
                                  const allDepts =
                                    (fcDepartmentsData?.data as unknown as Department[]) ||
                                    [];
                                  let filtered = fc.department_type_filter
                                    ? filterDeptTree(
                                        allDepts,
                                        fc.department_type_filter,
                                      )
                                    : allDepts;
                                  filtered = filterDeptTreeForMomraEE(
                                    filtered,
                                    momraAllowedEEList,
                                  );
                                  return filtered as unknown as TreeSelectNode[];
                                })()}
                                value={
                                  transitionFieldValues[fc.field_name] || ""
                                }
                                onChange={(id) => {
                                  setTransitionFieldValues((prev) => ({
                                    ...prev,
                                    [fc.field_name]: id,
                                  }));
                                  if (transitionErrors[fc.field_name])
                                    setTransitionErrors((prev) => ({
                                      ...prev,
                                      [fc.field_name]: "",
                                    }));
                                }}
                                placeholder={t(
                                  "incidents.selectDepartmentPlaceholder",
                                  {
                                    type: fc.department_type_filter || "",
                                  },
                                )}
                                leafOnly={false}
                                error={transitionErrors[fc.field_name]}
                                maxHeight="240px"
                              />
                            )}
                            {fc.field_name === "location_id" && (
                              <TreeSelect
                                data={
                                  (fcLocationsData?.data as unknown as TreeSelectNode[]) ||
                                  []
                                }
                                value={
                                  transitionFieldValues[fc.field_name] || ""
                                }
                                onChange={(id) => {
                                  setTransitionFieldValues((prev) => ({
                                    ...prev,
                                    [fc.field_name]: id,
                                  }));
                                  if (transitionErrors[fc.field_name])
                                    setTransitionErrors((prev) => ({
                                      ...prev,
                                      [fc.field_name]: "",
                                    }));
                                }}
                                placeholder={t("incidents.selectLocation")}
                                leafOnly={false}
                                maxHeight="240px"
                                error={transitionErrors[fc.field_name]}
                              />
                            )}
                            {fc.field_name === "classification_id" && (
                              <TreeSelect
                                data={
                                  (fcClassificationsData?.data as unknown as TreeSelectNode[]) ||
                                  []
                                }
                                value={
                                  transitionFieldValues[fc.field_name] || ""
                                }
                                onChange={(id) => {
                                  setTransitionFieldValues((prev) => ({
                                    ...prev,
                                    [fc.field_name]: id,
                                  }));
                                  if (transitionErrors[fc.field_name])
                                    setTransitionErrors((prev) => ({
                                      ...prev,
                                      [fc.field_name]: "",
                                    }));
                                }}
                                placeholder={t(
                                  "incidents.selectClassification",
                                )}
                                leafOnly={false}
                                maxHeight="240px"
                                error={transitionErrors[fc.field_name]}
                              />
                            )}
                            {fc.field_name === "title" && (
                              <>
                                <input
                                  type="text"
                                  value={
                                    transitionFieldValues[fc.field_name] || ""
                                  }
                                  onChange={(e) => {
                                    setTransitionFieldValues((prev) => ({
                                      ...prev,
                                      [fc.field_name]: e.target.value,
                                    }));
                                    if (transitionErrors[fc.field_name])
                                      setTransitionErrors((prev) => ({
                                        ...prev,
                                        [fc.field_name]: "",
                                      }));
                                  }}
                                  placeholder={t("incidents.enterTitle")}
                                  className={`w-full px-3 py-2 text-sm bg-[hsl(var(--background))] border rounded-lg text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] ${transitionErrors[fc.field_name] ? "border-red-500" : "border-[hsl(var(--border))]"}`}
                                />
                                {transitionErrors[fc.field_name] && (
                                  <p className="text-xs text-red-500 mt-1">
                                    {transitionErrors[fc.field_name]}
                                  </p>
                                )}
                              </>
                            )}
                            {fc.field_name === "description" && (
                              <>
                                <textarea
                                  value={
                                    transitionFieldValues[fc.field_name] || ""
                                  }
                                  onChange={(e) => {
                                    setTransitionFieldValues((prev) => ({
                                      ...prev,
                                      [fc.field_name]: e.target.value,
                                    }));
                                    if (transitionErrors[fc.field_name])
                                      setTransitionErrors((prev) => ({
                                        ...prev,
                                        [fc.field_name]: "",
                                      }));
                                  }}
                                  placeholder={t("incidents.enterDescription")}
                                  rows={3}
                                  className={`w-full px-3 py-2 text-sm bg-[hsl(var(--background))] border rounded-lg text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none ${transitionErrors[fc.field_name] ? "border-red-500" : "border-[hsl(var(--border))]"}`}
                                />
                                {transitionErrors[fc.field_name] && (
                                  <p className="text-xs text-red-500 mt-1">
                                    {transitionErrors[fc.field_name]}
                                  </p>
                                )}
                              </>
                            )}
                            {fc.field_name.startsWith("lookup:") &&
                              (() => {
                                const code = fc.field_name.replace(
                                  "lookup:",
                                  "",
                                );
                                const cat = lookupCategories.find(
                                  (c) => c.code === code,
                                );
                                const fieldType = cat?.field_type || "text";
                                const baseClass = `w-full px-3 py-2 text-sm bg-[hsl(var(--background))] border rounded-lg text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] ${transitionErrors[fc.field_name] ? "border-red-500" : "border-[hsl(var(--border))]"}`;
                                const handleChange = (val: string) => {
                                  setTransitionFieldValues((prev) => ({
                                    ...prev,
                                    [fc.field_name]: val,
                                  }));
                                  if (transitionErrors[fc.field_name])
                                    setTransitionErrors((prev) => ({
                                      ...prev,
                                      [fc.field_name]: "",
                                    }));
                                };
                                return (
                                  <>
                                    {fieldType === "textarea" ? (
                                      <IncidentMentionTextarea
                                        value={
                                          transitionFieldValues[
                                            fc.field_name
                                          ] || ""
                                        }
                                        onChange={(e) =>
                                          handleChange(e.target.value)
                                        }
                                        rows={3}
                                        className={`${baseClass} resize-none`}
                                        filters={{
                                          classification_ids: incident
                                            .classification?.id
                                            ? [incident.classification?.id]
                                            : [],
                                          location_ids: incident.location?.id
                                            ? [incident.location?.id]
                                            : [],
                                          currentIncident_ids: [incident.id],
                                        }}
                                      />
                                    ) : (fieldType === "select" ||
                                        fieldType === "multiselect") &&
                                      cat?.values?.length ? (
                                      <Select
                                        invalid={
                                          !!transitionErrors[fc.field_name]
                                        }
                                        value={
                                          transitionFieldValues[
                                            fc.field_name
                                          ] || ""
                                        }
                                        onChange={(v) => handleChange(v)}
                                        options={[
                                          {
                                            value: "",
                                            label: t("common.select"),
                                          },
                                          ...cat.values
                                            .filter((v) => v.is_active)
                                            .sort(
                                              (a, b) =>
                                                a.sort_order - b.sort_order,
                                            )
                                            .map((v) => ({
                                              value: v.code,
                                              label: v.name,
                                            })),
                                        ]}
                                      />
                                    ) : (
                                      <input
                                        type="text"
                                        value={
                                          transitionFieldValues[
                                            fc.field_name
                                          ] || ""
                                        }
                                        onChange={(e) =>
                                          handleChange(e.target.value)
                                        }
                                        className={baseClass}
                                      />
                                    )}
                                    {transitionErrors[fc.field_name] && (
                                      <p className="text-xs text-red-500 mt-1">
                                        {transitionErrors[fc.field_name]}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Closing Duration Picker (Partial Close) */}
                  {currentStepKey === "duration" && (
                    <div>
                      <p className="text-xs text-[hsl(var(--muted-foreground))] mb-2">
                        {t(
                          "incidents.closingDurationHint",
                          "The incident will automatically revert if not closed within the selected period.",
                        )}
                      </p>
                      <Select
                        invalid={!!transitionErrors.duration}
                        value={readyToCloseDuration}
                        onChange={(v) => {
                          setReadyToCloseDuration(v);
                          if (transitionErrors.duration)
                            setTransitionErrors((prev) => ({
                              ...prev,
                              duration: "",
                            }));
                        }}
                        options={[
                          { value: "", label: t("incidents.selectDuration") },
                          ...readyToCloseDurationOptions.map((opt) => ({
                            value: opt,
                            label: localizeDurationLabel(opt, t),
                          })),
                        ]}
                      />
                      {transitionErrors.duration && (
                        <p className="text-xs text-red-500 mt-1">
                          {transitionErrors.duration}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Comment */}
                  {currentStepKey === "comment" && (
                    <>
                      {!!commentTemplates?.length && (
                        <div className="mb-3">
                          <Select
                            value={transitionComment}
                            onChange={(v) => {
                              setTransitionComment(v);
                              if (transitionErrors.comment)
                                setTransitionErrors((prev) => ({
                                  ...prev,
                                  comment: "",
                                }));
                            }}
                            options={[
                              { value: "", label: t("common.selectComment") },
                              ...commentTemplates.map((tpl: any) => ({
                                value: tpl.comment_text,
                                label: tpl.comment_text,
                              })),
                            ]}
                          />
                        </div>
                      )}

                      <textarea
                        value={transitionComment}
                        onChange={(e) => {
                          setTransitionComment(e.target.value);
                          if (transitionErrors.comment)
                            setTransitionErrors((prev) => ({
                              ...prev,
                              comment: "",
                            }));
                        }}
                        placeholder={t("incidents.addCommentForTransition")}
                        rows={3}
                        className={`w-full px-4 py-3 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none ${
                          transitionErrors.comment
                            ? "border-red-500"
                            : "border-[hsl(var(--border))]"
                        }`}
                      />

                      {transitionErrors.comment && (
                        <p className="text-xs text-red-500">
                          {transitionErrors.comment}
                        </p>
                      )}
                    </>
                  )}
                </div>
                {/* Wizard footer */}
                <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
                  <Button
                    className="text-muted-foreground"
                    size="xl"
                    variant="ghost"
                    onClick={closeTransitionModal}
                  >
                    {t("incidents.cancel")}
                  </Button>
                  <div className="flex gap-2">
                    {transitionStep > 0 && (
                      <Button
                        size="xl"
                        variant="outline"
                        onClick={handleStepBack}
                      >
                        {t("common.back")}
                      </Button>
                    )}
                    <Button
                      size="xl"
                      onClick={handleStepNext}
                      disabled={
                        currentStepKey === "attachment" &&
                        (validatingTransitionAttachments ||
                          transitionAttachment.some(
                            isTransitionAttachmentOversized,
                          ))
                      }
                      loading={
                        isLastStep &&
                        (transitionMutation.isPending || transitionUploading)
                      }
                      icon={
                        isLastStep &&
                        !(
                          transitionMutation.isPending || transitionUploading
                        ) ? (
                          <Play className="w-4 h-4" />
                        ) : undefined
                      }
                    >
                      {isLastStep
                        ? transitionUploading
                          ? t("incidents.uploading")
                          : t("incidents.execute")
                        : t("common.next")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Assign Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {t("incidents.assignIncident")}
              </h3>
              <button
                onClick={() => {
                  setAssignModalOpen(false);
                  setSelectedAssignee("");
                }}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                {t("incidents.selectAssignee")}
              </label>
              <Select
                value={selectedAssignee}
                onChange={(v) => setSelectedAssignee(v)}
                options={[
                  { value: "", label: t("incidents.selectUser") },
                  ...(usersData?.data ?? []).map((user: UserType) => ({
                    value: String(user.id),
                    label: withCallStatusDot(
                      `${
                        user.first_name
                          ? `${user.first_name} ${user.last_name || ""}`
                          : user.username
                      } (${user.email})`,
                      user.call_status,
                    ),
                  })),
                ]}
              />
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
              <Button
                className="text-muted-foreground"
                size="xl"
                variant="ghost"
                onClick={() => {
                  setAssignModalOpen(false);
                  setSelectedAssignee("");
                }}
              >
                {t("incidents.cancel")}
              </Button>
              <Button
                size="xl"
                onClick={() => assignMutation.mutate(selectedAssignee)}
                disabled={!selectedAssignee}
                loading={assignMutation.isPending}
                icon={
                  !assignMutation.isPending ? (
                    <User className="w-4 h-4" />
                  ) : undefined
                }
              >
                {t("incidents.assign")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxOpen && lightboxImage && (
        <div
          ref={lightboxFullscreen.containerRef}
          className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center"
          onClick={() => setLightboxOpen(false)}
        >
          {/* Close Button */}
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]"
            aria-label={t("common.close", "Close")}
            title={t("common.close", "Close")}
          >
            <X className="w-6 h-6" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              lightboxFullscreen.toggleFullscreen();
            }}
            className="absolute top-4 right-16 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]"
            aria-label={
              lightboxFullscreen.isFullscreen
                ? t("common.exitFullScreen", "Exit Full Screen")
                : t("common.fullScreen", "Full Screen")
            }
            title={
              lightboxFullscreen.isFullscreen
                ? t("common.exitFullScreen", "Exit Full Screen")
                : t("common.fullScreen", "Full Screen")
            }
          >
            {lightboxFullscreen.isFullscreen ? (
              <Minimize2 className="w-5 h-5" />
            ) : (
              <Maximize2 className="w-5 h-5" />
            )}
          </button>

          {/* Image Name + Position */}
          <div className="absolute top-4 left-4 z-[110] flex items-center gap-2 text-white text-sm bg-black/50 px-3 py-1.5 rounded-lg max-w-[60vw]">
            <span className="truncate">{lightboxImage.name}</span>
            {imageAttachments.length > 1 && (
              <span className="shrink-0 text-white/70">
                ({lightboxIndex + 1} {t("common.of", "of")}{" "}
                {imageAttachments.length})
              </span>
            )}
          </div>

          {/* Previous / Next Navigation */}
          {imageAttachments.length > 1 && (
            <>
              {lightboxIndex > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    goToPreviousAttachment();
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]"
                  aria-label={t("common.previous", "Previous")}
                  title={t("common.previous", "Previous")}
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}
              {lightboxIndex < imageAttachments.length - 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    goToNextAttachment();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]"
                  aria-label={t("common.next", "Next")}
                  title={t("common.next", "Next")}
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </>
          )}

          {/* Download Button */}
          <a
            href={lightboxImage.url}
            download={lightboxImage.name}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-4 right-4 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-[110]"
            aria-label={t("common.download", "Download")}
            title={t("common.download", "Download")}
          >
            <Download className="w-6 h-6" />
          </a>
          <div className="relative max-w-[90vw] max-h-[90vh] flex items-center justify-center">
            {/* Image */}
            <ZoomableImage src={lightboxImage.url} alt={lightboxImage.name} />
          </div>
        </div>
      )}

      {/* Image Comparison Modal */}
      {compareModalOpen && selectedForCompare.length === 2 && (
        <div
          ref={compareFullscreen.containerRef}
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col"
          onClick={() => setCompareModalOpen(false)}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-semibold">
                {t("incidents.imageComparison")}
              </h3>
              <span className="text-sm text-gray-400">
                {t("incidents.dragSliderToCompare")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  compareFullscreen.toggleFullscreen();
                }}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                aria-label={
                  compareFullscreen.isFullscreen
                    ? t("common.exitFullScreen", "Exit Full Screen")
                    : t("common.fullScreen", "Full Screen")
                }
                title={
                  compareFullscreen.isFullscreen
                    ? t("common.exitFullScreen", "Exit Full Screen")
                    : t("common.fullScreen", "Full Screen")
                }
              >
                {compareFullscreen.isFullscreen ? (
                  <Minimize2 className="w-6 h-6" />
                ) : (
                  <Maximize2 className="w-6 h-6" />
                )}
              </button>
              <button
                onClick={() => setCompareModalOpen(false)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
                aria-label={t("common.close", "Close")}
                title={t("common.close", "Close")}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Comparison Container */}
          <div
            className="flex-1 flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={cn(
                "relative w-full overflow-hidden rounded-lg",
                compareFullscreen.isFullscreen
                  ? "h-full max-w-none"
                  : "max-w-5xl h-[70vh]",
              )}
            >
              {/* Image 2 (Right/Bottom layer) */}
              <img
                src={getAttachmentPreviewUrl(selectedForCompare[1].id)}
                alt={selectedForCompare[1].file_name}
                className="absolute inset-0 w-full h-full object-contain"
              />

              {/* Image 1 (Left/Top layer with clip) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{
                  clipPath: `inset(0 ${100 - compareSliderPosition}% 0 0)`,
                }}
              >
                <img
                  src={getAttachmentPreviewUrl(selectedForCompare[0].id)}
                  alt={selectedForCompare[0].file_name}
                  className="absolute inset-0 w-full h-full object-contain"
                />
              </div>

              {/* Slider Line */}
              <div
                className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize z-10"
                style={{
                  left: `${compareSliderPosition}%`,
                  transform: "translateX(-50%)",
                }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  const container = e.currentTarget.parentElement;
                  if (!container) return;

                  const handleMouseMove = (moveEvent: MouseEvent) => {
                    const rect = container.getBoundingClientRect();
                    const x = moveEvent.clientX - rect.left;
                    const percentage = Math.max(
                      0,
                      Math.min(100, (x / rect.width) * 100),
                    );
                    setCompareSliderPosition(percentage);
                  };

                  const handleMouseUp = () => {
                    document.removeEventListener("mousemove", handleMouseMove);
                    document.removeEventListener("mouseup", handleMouseUp);
                  };

                  document.addEventListener("mousemove", handleMouseMove);
                  document.addEventListener("mouseup", handleMouseUp);
                }}
              >
                {/* Slider Handle */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white rounded-full shadow-lg flex items-center justify-center">
                  <div className="flex items-center gap-0.5">
                    <ChevronRight className="w-4 h-4 text-gray-600 rotate-180" />
                    <ChevronRight className="w-4 h-4 text-gray-600" />
                  </div>
                </div>
              </div>

              {/* Image Labels */}
              <div className="absolute top-4 left-4 px-3 py-1.5 bg-black/70 text-white text-sm rounded-lg">
                {selectedForCompare[0].file_name}
              </div>
              <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/70 text-white text-sm rounded-lg">
                {selectedForCompare[1].file_name}
              </div>
            </div>
          </div>

          {/* Footer - View Mode Toggle */}
          <div
            className="flex items-center justify-center gap-4 p-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm text-gray-400">
              {t("incidents.sliderPosition")}
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={compareSliderPosition}
              onChange={(e) => setCompareSliderPosition(Number(e.target.value))}
              className="w-48 accent-white"
            />
            <span className="text-sm w-12">
              {Math.round(compareSliderPosition)}%
            </span>
          </div>
        </div>
      )}

      {/* Convert to Request Modal */}
      {incident && (
        <ConvertToRequestModal
          incident={incident}
          isOpen={convertModalOpen}
          onClose={() => setConvertModalOpen(false)}
          onSuccess={(requestId, requestNumber, isLinked) => {
            setConvertModalOpen(false);
            // Refreshes the incident and its transitions, history and activity
            queryClient.invalidateQueries({ queryKey: ["incident", id] });
            toast.success(
              isLinked
                ? requestNumber
                  ? t("requests.linkedSuccessfullyWithNumber", {
                      requestNumber,
                    })
                  : t("requests.linkedSuccessfully")
                : requestId && requestNumber
                  ? t("requests.createdSuccessfullyWithNumber", {
                      requestNumber,
                    })
                  : t("requests.createdSuccessfully"),
            );
          }}
        />
      )}

      {/* Unmerge Incident Modal */}
      {incident && (
        <UnmergeIncidentsModal
          isOpen={unmergeModalOpen}
          onClose={() => setUnmergeModalOpen(false)}
          incident={incident}
          onUnmergeSuccess={() => {
            toast.success(t("incidents.merge.unmergeSuccess"));
            refetch();
            refetchMergedIncidents();
          }}
        />
      )}

      {/* Bulk Unmerge Modal */}
      <BulkUnmergeModal
        isOpen={bulkUnmergeModalOpen}
        onClose={() => setBulkUnmergeModalOpen(false)}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        incidents={mergedIncidents.filter((m: any) =>
          selectedForUnmerge.has(m.id),
        )}
        onUnmergeSuccess={() => {
          toast.success(t("incidents.merge.unmergeSuccess"));
          setSelectedForUnmerge(new Set());
          refetch();
          refetchMergedIncidents();
        }}
      />

      {canShareIncident && (
        <ShareIncidentsReportModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          incidents={[incident]}
        />
      )}

      {canViewReports && isEPM940 && (
        <Modal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          size="sm"
        >
          <ModalHeader>
            <ModalTitle>
              {t("incidents.downloadReport", "Download Report")}
            </ModalTitle>
          </ModalHeader>
          <ModalBody>
            {canIncludeReportLogs && (
              <label className="flex items-center gap-3 text-sm text-[hsl(var(--foreground))] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeReportLogs}
                  onChange={(event) =>
                    setIncludeReportLogs(event.target.checked)
                  }
                  disabled={generatingReport}
                  className="rounded border-[hsl(var(--border))]"
                />
                {t("incidents.includeLogs", "Include logs")}
              </label>
            )}
          </ModalBody>
          <ModalFooter>
            <Button
              className="text-muted-foreground"
              size="xl"
              variant="ghost"
              onClick={() => setReportModalOpen(false)}
              disabled={generatingReport}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button
              size="xl"
              onClick={handleDownloadReport}
              loading={generatingReport}
              icon={
                generatingReport ? undefined : <Download className="w-4 h-4" />
              }
            >
              {generatingReport
                ? t("incidents.generating", "Generating...")
                : t("incidents.downloadReport", "Download Report")}
            </Button>
          </ModalFooter>
        </Modal>
      )}

      {incident.latitude !== undefined && incident.longitude !== undefined && (
        <Modal
          isOpen={locationMapModalOpen}
          onClose={() => setLocationMapModalOpen(false)}
          size="full"
          className="max-h-[92vh]"
        >
          <ModalHeader>
            <ModalTitle>{t("incidents.geolocation")}</ModalTitle>
          </ModalHeader>
          <ModalBody className="overflow-y-auto">
            <div className="space-y-4">
              <div className="h-[65vh] min-h-[420px] rounded-lg overflow-hidden border border-[hsl(var(--border))]">
                <SingleLocationMap
                  latitude={incident.latitude}
                  longitude={incident.longitude}
                  scrollWheelZoom
                  showMapControls
                />
              </div>

              <div className="rounded-lg bg-[hsl(var(--muted)/0.35)] border border-[hsl(var(--border))] p-4 text-sm">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-[hsl(var(--foreground))]">
                      {incident.latitude.toFixed(6)},{" "}
                      {incident.longitude.toFixed(6)}
                    </p>
                    {incident.address && (
                      <p className="mt-1 text-[hsl(var(--muted-foreground))] break-words">
                        {incident.address}
                      </p>
                    )}
                    {(incident.city ||
                      incident.state ||
                      incident.country ||
                      incident.postal_code) && (
                      <p className="mt-1 text-[hsl(var(--muted-foreground))]">
                        {[
                          incident.city,
                          incident.state,
                          incident.country,
                          incident.postal_code,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </ModalBody>
        </Modal>
      )}

      {/* Image Editor Modal — mounted only while open so fabric loads on demand. */}
      {openImageEditor ? (
        <Suspense fallback={null}>
          <ImageEditor
            isOpen
            onClose={() => setOpenImageEditor(false)}
            imageUrl={getAttachmentUrl(selectedImage?.id ?? "")}
            showReplaceButton={evaluateReplaceButton()}
            showSaveAsCopyButton={evaluateSaveAsCopyButton()}
            onSave={replaceImage}
            onSaveAsCopy={saveAsCopy}
          />
        </Suspense>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// AI Quality Report sub-component
// ---------------------------------------------------------------------------
function AIQualityReport({ feedback }: { feedback: AIQualityFeedback }) {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const isResolved = feedback.resolution_status?.toLowerCase() === "resolved";
  const changeSummary = getChangeSummary(feedback);
  const resolutionStatus = getLocalizedField(feedback, "resolution_status");

  console.log("[AIQuality] Rendering AIQualityReport with feedback:", feedback);

  return (
    <div className="space-y-4">
      {/* Header badge */}
      <div
        className={cn(
          "flex items-center gap-3 p-3 rounded-lg border",
          isResolved
            ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20"
            : "border-yellow-300 bg-yellow-50 dark:border-yellow-700 dark:bg-yellow-900/20",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-center w-9 h-9 rounded-full",
            isResolved
              ? "bg-emerald-100 dark:bg-emerald-800/40"
              : "bg-yellow-100 dark:bg-yellow-800/40",
          )}
        >
          <Bot
            className={cn(
              "w-5 h-5",
              isResolved
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-yellow-800 dark:text-yellow-400",
            )}
          />
        </div>
        <div>
          <p
            className={cn(
              "text-sm font-semibold",
              isResolved
                ? "text-emerald-800 dark:text-emerald-300"
                : "text-yellow-800 dark:text-yellow-300",
            )}
          >
            {t("incidents.aiQualityAssessment")}
          </p>
          <p
            className={cn(
              "text-xs",
              isResolved
                ? "text-emerald-600 dark:text-emerald-500"
                : "text-yellow-700 dark:text-yellow-500",
            )}
          >
            {t("incidents.processedOn")}{" "}
            {showDate(
              new Date(feedback.created_at).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
                calendar: "gregory",
              }),
              feedback.created_at,
              true,
            )}
          </p>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Resolution status */}
        <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 space-y-1">
          <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
            {t("incidents.resolutionStatus")}
          </p>
          <div className="flex items-center gap-2">
            <ShieldCheck
              className={cn(
                "w-4 h-4 flex-shrink-0",
                isResolved
                  ? "text-emerald-500"
                  : "text-yellow-800 dark:text-yellow-600",
              )}
            />
            <span
              className={cn(
                "text-sm font-semibold capitalize",
                isResolved
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-yellow-800 dark:text-yellow-600",
              )}
            >
              {resolutionStatus ? resolutionStatus.replace(/_/g, " ") : "—"}
            </span>
          </div>
        </div>

        {/* Distance */}
        <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 space-y-1">
          <p className="text-xs font-medium text-[hsl(var(--muted-foreground))]">
            {t("incidents.coordinateDrift")}
          </p>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
            <span className="text-sm font-semibold text-[hsl(var(--foreground))]">
              {feedback.distance_meters != null
                ? `${Number(feedback.distance_meters).toFixed(1)} m`
                : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Change summary */}
      {changeSummary && (
        <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 space-y-2">
          <p className="text-xs font-medium text-[hsl(var(--muted-foreground))] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            {t("incidents.changeSummary")}
          </p>
          <p className="text-sm text-[hsl(var(--foreground))] leading-relaxed">
            {changeSummary} | {feedback.raw_response?.coordinates_check?.note}
          </p>
        </div>
      )}
    </div>
  );
}
