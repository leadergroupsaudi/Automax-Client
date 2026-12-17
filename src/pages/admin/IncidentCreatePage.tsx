import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  AlertTriangle,
  AlertCircle,
  Info,
  Zap,
  Loader2,
} from "lucide-react";
import {
  Button,
  Card,
  Input,
  PhoneNumberInput,
  Select,
  Textarea,
  TreeSelect,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalBody,
  ModalFooter,
} from "../../components/ui";
import { LocationPicker } from "../../components/ui/LocationPicker";
import { LocationPickerModal } from "../../components/ui/LocationPickerModal";
import type { TreeSelectNode, LocationData } from "../../components/ui";
import { withCallStatusDot } from "../../utils/callStatus";
import { isGisEnabled } from "../../api/mapConfig";
import { cn } from "@/lib/utils";
import {
  workflowApi,
  classificationApi,
  incidentApi,
  lookupApi,
} from "../../api/admin";
import { userApi, departmentApi, locationApi } from "../../api/admin";
import { API_URL } from "../../api/client";
import type {
  IncidentCreateRequest,
  User,
  Department,
  Location,
  Workflow,
  Classification,
  LookupValue,
  iLocationOption,
} from "../../types";
import { DynamicLookupField } from "../../components/common/DynamicLookupField";
import { useAuthStore } from "../../stores/authStore";
import { Modal } from "../../components/ui";
import { AttachmentPreview } from "@/components/common/AttachmentPreview";
import { toast } from "sonner";
import { useSoftphoneStore } from "@/stores/softphoneStore";
import {
  Select as AppSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/select";
import { Avatar, AvatarBadge, AvatarFallback } from "@/ui/avatar";
import { getAvatarName } from "@/lib/utils";
import { VirtualizedList } from "@/components/ui/virtualized-list";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import { useImageValidation } from "@/hooks/useImageValidation";
import { useAttachmentPolicy } from "@/hooks/useAttachmentPolicy";
import { useIncidentDraft, MY_DRAFTS_PATH } from "@/hooks/useIncidentDraft";
import {
  DraftBanner,
  DraftLeaveDialog,
  DeleteDraftDialog,
  DraftFormActions,
  DraftWorkflowActions,
  draftValidation,
  missingFieldsMessage,
  draftDueDateToInput,
  lookupValuesFromDraft,
  openDraftAttachment,
  type RequiredCheck,
} from "@/components/incidents/drafts";
import {
  AttachmentDropzone,
  AttachmentFileRow,
  RejectedFileRows,
} from "@/components/attachments/AttachmentUpload";
import {
  getPhoneCountryName,
  getPhoneNumberCountryIssue,
  normalizePhoneNumber,
} from "@/utils/phoneCountries";
import { isZkffClient } from "@/utils/zkff";
import { usePermissions } from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/constants/permissions";

const statusBadgeColor: any = {
  online: "bg-green-500",
  connected: "bg-blue-500",
  offline: "bg-gray-400",
  disconnected: "bg-red-500",
};

const getUserLabel = (user: any) =>
  [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
  user?.username ||
  user?.email ||
  "";

const normalizeStatus = (status?: string) => status?.toLowerCase() ?? "";

const splitCallerName = (value: string) => {
  const normalized = value.trim().replace(/\s+/g, " ");
  const parts = normalized.split(" ").filter(Boolean);

  if (parts.length === 0) return { first: "", middle: "", last: "" };
  if (parts.length === 1) return { first: parts[0], middle: "", last: "" };
  if (parts.length === 2)
    return { first: parts[0], middle: "", last: parts[1] };

  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(" "),
    last: parts[parts.length - 1],
  };
};

const statusOrder: Record<string, number> = {
  online: 0,
  connected: 1,
  offline: 2,
  disconnected: 3,
};

export function IncidentCreatePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  // draftId: a saved draft opened from My Drafts ("Continue").
  const { id, draftId } = useParams<{ id: string; draftId: string }>();
  // Named `routerLocation` (not `location`) to avoid shadowing the geolocation
  // `location` param used by handleLocationChange/LocationPicker further below.
  const routerLocation = useLocation();

  const [formData, setFormData] = useState<
    Omit<IncidentCreateRequest, "lookup_value_ids" | "custom_lookup_fields">
  >({
    title: "",
    description: "",
    workflow_id: "",
    classification_id: "",
    source: "web",
    assignee_id: "",
    department_id: "",
    location_id: "",
    latitude: undefined,
    longitude: undefined,
    address: undefined,
    city: undefined,
    state: undefined,
    country: undefined,
    postal_code: undefined,
    due_date: "",
    reporter_name: "",
    reporter_email: "",
    reporter_phone: "",
    caller_identity_text: "",
    cooperation_status: "",
    alternate_mobile: "",
    call_uuid: "",
  });

  const [comment, setComment] = useState("");
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [lookupValues, setLookupValues] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [callerIdentityOverflow, setCallerIdentityOverflow] = useState(false);
  const [autoMatchedWorkflow, setAutoMatchedWorkflow] =
    useState<Workflow | null>(null);
  const [isAutoMatched, setIsAutoMatched] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const imageValidation = useImageValidation();
  const validatingAttachments = imageValidation.isValidating;
  const [callerNameParts, setCallerNameParts] = useState({
    first: "",
    middle: "",
    last: "",
  });
  const [locationOptions, setLocationOptions] = useState<iLocationOption[]>([]);
  const [showLocationOption, setShowLocationOption] = useState<boolean>(false);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [isMatchingLocation, setIsMatchingLocation] = useState<boolean>(false);
  const [pendingNewLocation, setPendingNewLocation] = useState<{
    levels: { name: string; type: string }[];
    virtualId: string;
    name: string;
    parent_id?: string;
  } | null>(null);
  // Guard against duplicate calls triggered by LocationPicker's internal lat/lng useEffect
  const lastProcessedGeoRef = useRef<string | null>(null);
  const [gisData, setGISData] = useState<any>(null);
  const [coordinateInputError, setCoordinateInputError] = useState<
    string | undefined
  >();
  const { incomingCallNumber, incomingCallName } = useSoftphoneStore();

  const isEPM940 =
    window.APP_CONFIG?.CLIENT === "EPM940" ||
    import.meta.env.VITE_CLIENT === "EPM940";
  const isNazahaClient =
    window.APP_CONFIG?.CLIENT === "NAZAHA" ||
    import.meta.env.VITE_CLIENT === "NAZAHA";

  useEffect(() => {
    if (incomingCallNumber) {
      const nextName = incomingCallName || "";
      const nextParts = isEPM940 ? splitCallerName(nextName) : null;
      if (nextParts) setCallerNameParts(nextParts);
      const reporterName = nextParts
        ? [nextParts.first, nextParts.middle, nextParts.last]
            .filter(Boolean)
            .join(" ")
        : nextName;
      setFormData((prev) => ({
        ...prev,
        reporter_name: reporterName,
        reporter_phone: incomingCallNumber,
      }));
    }
  }, [incomingCallNumber, incomingCallName, isEPM940]);

  // Fetch data
  const { data: workflowsData } = useQuery({
    queryKey: ["admin", "workflows", "active"],
    queryFn: () => workflowApi.list(true),
  });

  const { data: classificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree", "incident"],
    queryFn: async () => {
      // Get both 'incident' and 'all' types for incident creation
      const [incidentRes, allRes] = await Promise.all([
        classificationApi.getTree("incident"),
        classificationApi.getTree("all"),
      ]);
      const combined = [...(incidentRes.data || []), ...(allRes.data || [])];
      // Deduplicate by ID
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
  });

  const { data: usersData } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => userApi.list(1, 100),
  });

  const isEpmclClient =
    (
      window.APP_CONFIG?.CLIENT ??
      import.meta.env.VITE_CLIENT ??
      ""
    ).toUpperCase() === "EPMCL";

  const ENABLE_GIS = isGisEnabled();

  const shouldFilterDepartments =
    isEpmclClient &&
    Boolean(formData.location_id && formData.classification_id);

  const { data: departmentsData } = useQuery({
    queryKey: [
      "admin",
      "departments",
      shouldFilterDepartments ? "filtered" : "all",
      formData.location_id || "",
      formData.classification_id || "",
    ],
    enabled: !isEpmclClient || shouldFilterDepartments,
    queryFn: () => {
      if (isEpmclClient) {
        return departmentApi.list({
          location: formData.location_id!,
          classification: formData.classification_id!,
        });
      }

      return departmentApi.list();
    },
  });

  const { data: locationsData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });

  const { data: lookupCategoriesData } = useQuery({
    queryKey: ["admin", "lookups", "categories"],
    queryFn: () => lookupApi.listCategories(),
  });

  const envConfigCategory = useMemo(
    () =>
      (lookupCategoriesData?.data || []).find(
        (cat) => cat.code === "ENV_CONFIGURATION",
      ),
    [lookupCategoriesData],
  );

  const attachmentPolicy = useAttachmentPolicy("internal");
  const MAX_ATTACHMENTS = attachmentPolicy.maxFiles;
  const MAX_ATTACHMENT_SIZE_MB = attachmentPolicy.maxSizeMB;

  const MAX_DESCRIPTION_LENGTH = Number(
    envConfigCategory?.values?.find((v) => v.code === "MAX_DESCRIPTION_LENGTH")
      ?.name ?? "300",
  );

  const isAttachmentOversized = (file: File) =>
    file.size > MAX_ATTACHMENT_SIZE_MB * 1024 * 1024;

  const attachmentLimitReached =
    !attachmentPolicy.enabled || attachments.length >= MAX_ATTACHMENTS;

  const validateAttachments = (files: File[]): string => {
    // The limit covers files already saved on the draft too.
    if (files.length + draftAttachmentCountRef.current > MAX_ATTACHMENTS) {
      return t("incidents.attachmentLimitExceeded", {
        max: MAX_ATTACHMENTS,
        defaultValue: `Maximum ${MAX_ATTACHMENTS} attachments allowed`,
      });
    }
    const oversized = files.find(isAttachmentOversized);
    if (oversized) {
      return t("incidents.attachmentTooLarge", {
        name: oversized.name,
        max: MAX_ATTACHMENT_SIZE_MB,
        defaultValue: `${oversized.name} exceeds the maximum size of ${MAX_ATTACHMENT_SIZE_MB}MB`,
      });
    }
    return "";
  };

  const addAttachmentFiles = async (newFiles: File[]) => {
    const accepted = await attachmentPolicy.filterFiles(
      newFiles,
      attachments.length + draftAttachmentCountRef.current,
    );
    attachmentPolicy.logRejectedAttachments(newFiles, accepted);
    const { valid } = await imageValidation.validate(accepted);
    const next = [...attachments, ...valid];
    setAttachments(next);
    setErrors((prev) => ({ ...prev, attachments: validateAttachments(next) }));
  };

  const sourceOptions = useMemo(() => {
    if (!lookupCategoriesData?.data?.length) return [];
    return (lookupCategoriesData?.data || [])
      .filter((cat) => cat.code === "SOURCE")
      .flatMap((cat) =>
        (cat.values || []).map((value) => ({
          value: value.code.toLowerCase(),
          label:
            i18n.language === "ar" && value.name_ar
              ? value.name_ar
              : value.name,
        })),
      );
  }, [lookupCategoriesData, i18n.language]);

  // Fetch initial state of the selected workflow to detect creation-time assignment config
  const { data: initialStateData } = useQuery({
    queryKey: ["admin", "workflows", formData.workflow_id, "initial-state"],
    queryFn: () => workflowApi.getInitialState(formData.workflow_id!),
    enabled: !!formData.workflow_id,
  });
  const initialState = initialStateData?.data;
  const initialStateAssignmentMode: "none" | "auto" | "manual" | "specific" =
    initialState?.assign_user_id
      ? "specific"
      : initialState?.auto_match_user
        ? "auto"
        : initialState?.manual_select_user
          ? "manual"
          : "none";

  // Fetch matching users for manual-select mode — re-fetches when filter values change
  const { data: matchingUsersData } = useQuery({
    queryKey: [
      "admin",
      "workflows",
      formData.workflow_id,
      "initial-state",
      "matching-users",
      formData.classification_id,
      formData.location_id,
      formData.department_id,
    ],
    queryFn: () =>
      workflowApi.getInitialStateMatchingUsers(formData.workflow_id!, {
        classification_id: formData.classification_id || undefined,
        location_id: formData.location_id || undefined,
        department_id: formData.department_id || undefined,
      }),
    enabled: !!formData.workflow_id && initialStateAssignmentMode === "manual",
  });
  const matchingUsers: User[] = matchingUsersData?.data || [];

  const workflows: Workflow[] = useMemo(
    () => workflowsData?.data || [],
    [workflowsData?.data],
  );
  const rawClassifications: Classification[] = useMemo(
    () => classificationsData?.data || [],
    [classificationsData?.data],
  );
  const users: User[] = usersData?.data || [];
  const departments: Department[] = departmentsData?.data || [];
  const rawLocations: Location[] = useMemo(
    () => locationsData?.data || [],
    [locationsData?.data],
  );

  // Filter classifications based on user's assignments (unless super admin)
  const classifications = useMemo(() => {
    if (!user || user.is_super_admin) return rawClassifications;
    if (!user.classifications || user.classifications.length === 0)
      return rawClassifications;

    const userClassificationIds = new Set(
      user.classifications.map((c) => c.id),
    );

    // Helper to check if node or any descendant is assigned to user
    const hasUserAccess = (node: Classification): boolean => {
      if (userClassificationIds.has(node.id)) return true;
      if (node.children && node.children.length > 0) {
        return node.children.some((child) => hasUserAccess(child));
      }
      return false;
    };

    // Filter tree to only include nodes with user access
    const filterByUserAccess = (nodes: Classification[]): Classification[] => {
      return nodes
        .map((node) => {
          if (!hasUserAccess(node)) return null;

          const filteredNode: Classification = {
            ...node,
            children:
              node.children && node.children.length > 0
                ? filterByUserAccess(node.children)
                : undefined,
          };

          return filteredNode;
        })
        .filter(Boolean) as Classification[];
    };

    return filterByUserAccess(rawClassifications);
  }, [rawClassifications, user]);

  // Filter locations based on user's assignments (unless super admin)
  const locations = useMemo(() => {
    if (!user || user.is_super_admin) return rawLocations;
    if (!user.locations || user.locations.length === 0) return rawLocations;

    const userLocationIds = new Set(user.locations.map((l) => l.id));

    // Helper to check if node or any descendant is assigned to user
    const hasUserAccess = (node: Location): boolean => {
      if (userLocationIds.has(node.id)) return true;
      if (node.children && node.children.length > 0) {
        return node.children.some((child) => hasUserAccess(child));
      }
      return false;
    };

    // Filter tree to only include nodes with user access
    const filterByUserAccess = (nodes: Location[]): Location[] => {
      return nodes
        .map((node) => {
          if (!hasUserAccess(node)) return null;

          const filteredNode: Location = {
            ...node,
            children:
              node.children && node.children.length > 0
                ? filterByUserAccess(node.children)
                : undefined,
          };

          return filteredNode;
        })
        .filter(Boolean) as Location[];
    };

    return filterByUserAccess(rawLocations);
  }, [rawLocations, user]);

  const incidentLookupCategories = useMemo(
    () =>
      (lookupCategoriesData?.data || []).filter(
        (cat) => cat.add_to_incident_form,
      ),
    [lookupCategoriesData?.data],
  );

  useEffect(() => {
    if (!formData.department_id && departments.length === 1) {
      setFormData((prev) => ({ ...prev, department_id: departments[0].id }));
    }
  }, [departments, formData.department_id]);

  const fetchIncidentById = useCallback(
    async (id: string) => {
      const d = await incidentApi.getById(id);
      if (d && d.data) {
        setFormData({
          title: d.data.title,
          description: d.data.description,
          workflow_id: d.data.workflow?.id,
          classification_id: d.data.classification?.id,
          source: d.data.source,
          assignee_id: d.data.assignee?.id,
          department_id: d.data.department?.id,
          location_id: d.data.location?.id,
          latitude: d.data.latitude,
          longitude: d.data.longitude,
          address: d.data.address,
          city: d.data.city,
          state: d.data.state,
          country: d.data.country,
          postal_code: d.data.postal_code,
          due_date: d.data.due_date,
          reporter_name: d.data.reporter_name || "",
          reporter_email: d.data.reporter_email || "",
          reporter_phone: d.data.reporter_phone || "",
          caller_identity_text: d.data.caller_identity_text || "",
          cooperation_status:
            (d.data.cooperation_status as
              | ""
              | "cooperative"
              | "uncooperative") || "",
          alternate_mobile: d.data.reporter?.alternate_mobile || "",
        });

        // Clone lookup values
        if (d.data.lookup_values) {
          const values: Record<string, any> = {};
          d.data.lookup_values.forEach((v) => {
            if (v.category_id) {
              const category = incidentLookupCategories.find(
                (c) => c.id === v.category_id,
              );
              if (category?.field_type === "multiselect") {
                if (!values[v.category_id]) values[v.category_id] = [];
                values[v.category_id].push(v.id);
              } else {
                values[v.category_id] = v.id;
              }
            }
          });
          setLookupValues(values);
        }

        // Clone custom fields if they exist
        if (d.data.custom_fields) {
          try {
            const customFields = JSON.parse(d.data.custom_fields);
            Object.entries(customFields).forEach(([key, value]) => {
              const category = incidentLookupCategories.find(
                (c) => c.id === key || c.code === key,
              );
              if (category) {
                setLookupValues((prev) => ({ ...prev, [category.id]: value }));
              }
            });
          } catch (e) {
            // eslint-disable-next-line no-console
            console.error("Failed to parse custom fields:", e);
          }
        }
      }
    },
    [incidentLookupCategories],
  );

  const fetchOriginalAttachments = useCallback(async (incidentId: string) => {
    try {
      const response = await incidentApi.listAttachments(incidentId);
      if (response.data && response.data.length > 0) {
        const token = localStorage.getItem("token");
        const filePromises = response.data.map(async (attachment) => {
          const url = `${API_URL}/attachments/${attachment.id}/preview?token=${token}`;
          const res = await fetch(url);
          const blob = await res.blob();
          return new File([blob], attachment.file_name, {
            type: attachment.mime_type,
          });
        });
        const files = await Promise.all(filePromises);
        // Overwrite attachments instead of appending to avoid duplicates on re-runs
        setAttachments(files);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to fetch original attachments:", error);
    }
  }, []);

  const getLookupValueFromState = useCallback(
    (categoryCode: string): LookupValue | undefined => {
      const category = incidentLookupCategories.find(
        (c) => c.code === categoryCode,
      );
      if (!category || !lookupValues[category.id]) return undefined;
      return category.values?.find((v) => v.id === lookupValues[category.id]);
    },
    [incidentLookupCategories, lookupValues],
  );

  // Filter workflows based on selected classification and location
  const filteredWorkflows = useMemo(() => {
    // Only filter for incident type workflows
    const incidentWorkflows = workflows.filter(
      (w) =>
        w.is_active &&
        (w.record_type === "incident" ||
          w.record_type === "both" ||
          w.record_type === "all"),
    );

    if (!formData.classification_id && !formData.location_id) {
      // No filters yet, show all active incident workflows
      return incidentWorkflows;
    }

    // Filter workflows that match the selected criteria
    const matching = incidentWorkflows.filter((w) => {
      // Check if workflow has no restrictions (matches all)
      const hasNoClassificationRestriction =
        !w.classifications || w.classifications.length === 0;
      const hasNoLocationRestriction = !w.locations || w.locations.length === 0;

      // Check classification match
      let classificationMatch = hasNoClassificationRestriction;
      if (formData.classification_id && w.classifications?.length) {
        classificationMatch = w.classifications.some(
          (c) => c.id === formData.classification_id,
        );
      }

      // Check location match
      let locationMatch = hasNoLocationRestriction;
      if (formData.location_id && w.locations?.length) {
        locationMatch = w.locations.some((l) => l.id === formData.location_id);
      }

      if (
        (window.APP_CONFIG?.DISABLE_AUTO_LOCATION_RETRIEVAL ??
          import.meta.env.VITE_DISABLE_AUTO_LOCATION_RETRIEVAL) === "false"
      ) {
        return classificationMatch;
      }
      return classificationMatch && locationMatch;
    });

    // If no matching workflows, return all active ones with default marked
    if (matching.length === 0) {
      return incidentWorkflows;
    }

    return matching;
  }, [workflows, formData.classification_id, formData.location_id]);

  // Auto-select workflow if only one matches, or clear if current selection is not in filtered list
  useEffect(() => {
    // If current workflow is not in filtered list, clear it
    if (formData.workflow_id && filteredWorkflows.length > 0) {
      const isCurrentValid = filteredWorkflows.some(
        (w) => w.id === formData.workflow_id,
      );
      if (!isCurrentValid) {
        // Current workflow no longer matches, select the first available or default
        const defaultWorkflow =
          filteredWorkflows.find((w) => w.is_default) || filteredWorkflows[0];
        setFormData((prev) => ({ ...prev, workflow_id: defaultWorkflow.id }));
        setIsAutoMatched(true);
      }
    }
    // If only one workflow matches and nothing is selected, auto-select it
    else if (filteredWorkflows.length === 1 && !formData.workflow_id) {
      setFormData((prev) => ({
        ...prev,
        workflow_id: filteredWorkflows[0].id,
      }));
      setIsAutoMatched(true);
    }
    // If multiple workflows and nothing selected, select the default one
    else if (filteredWorkflows.length > 1 && !formData.workflow_id) {
      const defaultWorkflow = filteredWorkflows.find((w) => w.is_default);
      if (defaultWorkflow) {
        setFormData((prev) => ({ ...prev, workflow_id: defaultWorkflow.id }));
        setIsAutoMatched(true);
      }
    }
  }, [filteredWorkflows, formData.workflow_id]);

  const matchWorkflow = useCallback(async () => {
    const priorityValue = getLookupValueFromState("PRIORITY");

    const criteria = {
      classification_id: formData.classification_id || undefined,
      location_id: formData.location_id || undefined,
      source: formData.source || undefined,
      priority: priorityValue ? priorityValue.sort_order : undefined,
      record_type: "incident",
    };

    try {
      const result = await workflowApi.matchWorkflow(criteria);
      if (result.data?.workflow_id) {
        const matched =
          workflows.find((w) => w.id === result.data!.workflow_id) || null;
        if (matched) {
          setAutoMatchedWorkflow(matched);
          if (!formData.workflow_id || isAutoMatched) {
            if (matched.id !== formData.workflow_id) {
              setFormData((prev) => ({ ...prev, workflow_id: matched.id }));
            }
            setIsAutoMatched(true);
          }
        }
      }
    } catch {
      // Silently fail - let user manually select workflow
    }
  }, [
    workflows,
    formData.classification_id,
    formData.location_id,
    formData.source,
    getLookupValueFromState,
    isAutoMatched,
    formData.workflow_id,
  ]);

  useEffect(() => {
    matchWorkflow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    formData.classification_id,
    formData.location_id,
    formData.source,
    getLookupValueFromState,
  ]);

  useEffect(() => {
    if (id) {
      fetchIncidentById(id);
      fetchOriginalAttachments(id);
    }
  }, [id, fetchIncidentById, fetchOriginalAttachments]);

  useEffect(() => {
    if (!id) {
      setFormData({
        title: "",
        description: "",
        workflow_id: "",
        classification_id: "",
        assignee_id: "",
        department_id: "",
        location_id: "",
        address: "",
        city: "",
        state: "",
        country: "",
        postal_code: "",
        due_date: "",
        source: "web",
        reporter_name: "",
        reporter_email: "",
        reporter_phone: "",
        caller_identity_text: "",
        cooperation_status: "",
        alternate_mobile: "",
        call_uuid: "",
      });
      setLookupValues({});
      setAttachments([]);
      imageValidation.clearRejected();
      setCallerIdentityOverflow(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // CTI prefill: navigated here from the Cintrix call widget ("Create incident").
  // Must stay declared after the `!id` reset effect above — both flush on mount
  // in declaration order, and the reset uses a non-functional setFormData that
  // would clobber this prefill if it ran later.
  useEffect(() => {
    const p = (routerLocation.state as any)?.ctiPrefill;
    if (!p) return;
    setFormData((prev) => ({
      ...prev,
      reporter_phone: p.reporter_phone || prev.reporter_phone,
      reporter_name: p.reporter_name || prev.reporter_name,
      source: p.source || prev.source,
      // Keep the CTI call id so the backend links the call to this incident.
      call_uuid: p.call_uuid || prev.call_uuid,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Map prefill: navigated here from the dispatcher map ("Create incident from
  // map"). Declared after the reset effect above for the same reason.
  useEffect(() => {
    const p = (routerLocation.state as any)?.mapPrefill;
    if (!p || !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude))
      return;
    setFormData((prev) => ({
      ...prev,
      latitude: p.latitude,
      longitude: p.longitude,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const findClassificationById = useCallback(
    (nodes: Classification[], id: string): Classification | undefined => {
      for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children) {
          const found = findClassificationById(node.children, id);
          if (found) return found;
        }
      }
      return undefined;
    },
    [],
  );
  const findLocationById = useCallback(
    (nodes: Location[], id: string): Location | undefined => {
      for (const node of nodes) {
        if (node.id === id) return node;

        if (node.children) {
          const found = findLocationById(node.children, id);
          if (found) return found;
        }
      }

      return undefined;
    },
    [],
  );

  const selectedClassification = useMemo(
    () =>
      formData.classification_id
        ? findClassificationById(classifications, formData.classification_id)
        : undefined,
    [classifications, formData.classification_id, findClassificationById],
  );
  const selectedLocation = useMemo(
    () =>
      formData.location_id
        ? findLocationById(locations, formData.location_id)
        : undefined,
    [locations, formData.location_id, findLocationById],
  );

  //auto generate localized tittle based on location and classification selected
  const generatedTitle = useMemo(() => {
    return generateRecordTitle({
      classification: selectedClassification,
      location: selectedLocation,
      city: formData.city,
      address: formData.address,
    });
  }, [
    selectedClassification,
    selectedLocation,
    formData.city,
    formData.address,
  ]);

  // ZKFF returns to Dispatch and Registry after creating, if the user can open it
  const { hasPermission } = usePermissions();
  const returnToDispatcher =
    isZkffClient && hasPermission(PERMISSIONS.DISPATCHER_VIEW);

  const createMutation = useMutation({
    mutationFn: async ({
      data,
      files,
    }: {
      data: IncidentCreateRequest;
      files: File[];
    }) => {
      console.log("Creating incident with data:", data);
      const response = await incidentApi.create(data);
      console.log("Incident created:", response);
      // Upload attachments after incident is created
      if (response.data && files.length > 0) {
        console.log("Uploading attachments:", files.length);
        await Promise.all(
          files.map((file) =>
            incidentApi.uploadAttachment(response.data!.id, file),
          ),
        );
        console.log("Attachments uploaded successfully");
      }
      return response;
    },
    onSuccess: (response) => {
      console.log("Mutation success, navigating...");
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      if (response.data) {
        toast.success(t("incidents.createdSuccess"));
      }
      // Always leave through afterCreate: it clears the draft state
      draftCtl.afterCreate(
        returnToDispatcher
          ? "/dispatcher"
          : response.data
            ? `/incidents/${response.data.id}`
            : "/incidents",
      );
    },
    onError: (error: any) => {
      console.error("Mutation error:", error);
      applyBackendErrors(error);
    },
  });

  // Map backend PascalCase field errors to our snake_case form fields.
  function applyBackendErrors(error: any) {
    {
      const fieldErrors: Record<string, string> = {};
      const backendErrors = error.response?.data?.errors;
      if (backendErrors && typeof backendErrors === "object") {
        for (const [key, msg] of Object.entries(backendErrors)) {
          const field = key
            .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
            .toLowerCase();
          fieldErrors[field] = String(msg);
        }
      }
      const message =
        error.response?.data?.message ||
        error.response?.data?.error ||
        (Object.keys(fieldErrors).length > 0
          ? t(
              "incidents.fixErrorsBeforeSubmit",
              "Please fix the errors before submitting",
            )
          : error.message) ||
        "Failed to create incident";
      setErrors((prev) => ({ ...prev, ...fieldErrors, submit: message }));
    }
  }

  const fetchLocationCoords = async (name: string) => {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&format=json`,
    );

    const data = await response.json();

    if (data.length > 0) {
      if (data.length === 1) {
        const { lat, lon } = data[0];
        setFormData((prev) => ({
          ...prev,
          latitude: parseFloat(lat),
          longitude: parseFloat(lon),
        }));
      } else {
        setLocationOptions(
          data.map((item: any) => ({
            name: item.display_name,
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
            type: item.type,
          })),
        );
        setShowLocationOption(true);
      }
    } else {
      setFormData((prev) => ({
        ...prev,
        latitude: undefined,
        longitude: undefined,
      }));
    }
  };

  const updateNode = (
    nodes: any[],
    id: string,
    callback: (node: any) => void,
  ) => {
    for (const node of nodes) {
      if (node.id === id) {
        callback(node);
        return true;
      }
      if (node.children && node.children.length) {
        const found = updateNode(node.children, id, callback);
        if (found) return true;
      }
    }
    return false;
  };

  const handleChange = (
    field: keyof typeof formData,
    value: string | undefined,
  ) => {
    if (field === "workflow_id" && value) {
      setIsAutoMatched(false);
    }
    if (field === "location_id" && value) {
      updateNode(locations, value, (node) => {
        fetchLocationCoords(node.name);
      });
      if (pendingNewLocation && value !== pendingNewLocation.virtualId) {
        setPendingNewLocation(null);
      }
    }

    if (field === "caller_identity_text") {
      const raw = value ?? "";
      const overLimit = raw.length > 200;
      setFormData((prev) => ({ ...prev, caller_identity_text: raw }));
      setCallerIdentityOverflow(overLimit);
      if (overLimit) {
        setErrors((prev) => ({
          ...prev,
          caller_identity_text: t("incidents.callerIdentityTooLong", {
            max: 200,
            defaultValue:
              "Caller Identity exceeds 200 characters. Please shorten it before saving.",
          }),
        }));
      } else if (raw.length === 200) {
        setErrors((prev) => ({
          ...prev,
          caller_identity_text: t("incidents.callerIdentityMaxReached", {
            max: 200,
            defaultValue: "Maximum 200 characters reached",
          }),
        }));
      } else {
        setErrors((prev) => ({ ...prev, caller_identity_text: "" }));
      }
      return;
    }

    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
    // Re-check the alternate number live whenever either phone field changes,
    // so the message appears/disappears under the field as the user types
    if (field === "reporter_phone" || field === "alternate_mobile") {
      const phone =
        field === "reporter_phone" ? value : formData.reporter_phone;
      const alternate =
        field === "alternate_mobile" ? value : formData.alternate_mobile;
      setErrors((prev) => ({
        ...prev,
        // Format is checked on blur/submit, not per keystroke
        alternate_mobile: getAlternateMobileError(alternate, phone, false),
      }));
    }
  };

  const getCountryPhoneError = (value?: string) => {
    const issue = getPhoneNumberCountryIssue(value);
    if (!issue) return "";
    if (issue.type === "unsupportedCode") {
      return t(
        "incidents.phoneUnsupportedCountryCode",
        "This country code is not supported. Select a country from the list",
      );
    }
    const { country } = issue;
    return t("incidents.phoneInvalidForCountry", {
      defaultValue:
        "Enter a valid {{country}} number, e.g. +{{dialCode}} {{example}}",
      country: getPhoneCountryName(country, i18n.language),
      dialCode: country.dialCode,
      example: country.example,
    });
  };

  const getAlternateMobileError = (
    alternate?: string,
    phone?: string,
    checkFormat = true,
  ) => {
    if (!alternate?.trim()) return "";
    const countryError = checkFormat ? getCountryPhoneError(alternate) : "";
    if (countryError) return countryError;
    // Compare canonical forms so "0501234567" equals "+966501234567"
    if (
      phone?.trim() &&
      normalizePhoneNumber(alternate) === normalizePhoneNumber(phone)
    ) {
      return t(
        "incidents.alternatePhoneSameAsPhone",
        "Alternative number must be different from the caller phone number",
      );
    }
    return "";
  };

  const handleLookupChange = (categoryId: string, value: any) => {
    setLookupValues((prev) => ({ ...prev, [categoryId]: value }));
  };

  // Flatten a location tree into an array of all nodes
  const flattenLocations = useCallback((nodes: Location[]): Location[] => {
    const result: Location[] = [];
    const traverse = (list: Location[]) => {
      for (const node of list) {
        result.push(node);
        if (node.children && node.children.length > 0) {
          traverse(node.children);
        }
      }
    };
    traverse(nodes);
    return result;
  }, []);

  const handleLocationChange = useCallback(
    async (location: LocationData | undefined) => {
      if (!location) {
        setFormData((prev) => ({
          ...prev,
          latitude: undefined,
          longitude: undefined,
          address: undefined,
          city: undefined,
          state: undefined,
          country: undefined,
          postal_code: undefined,
        }));
        lastProcessedGeoRef.current = null;
        return;
      }

      // Set geolocation fields immediately
      setFormData((prev) => ({
        ...prev,
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address,
        city: location.city,
        state: location.state,
        country: location.country,
        postal_code: location.postal_code,
      }));

      if (errors.geolocation) {
        setErrors((prev) => ({ ...prev, geolocation: "" }));
      }

      // Deduplicate: LocationPicker's internal useEffect re-fires onChange whenever
      // lat/lng values change (for reverse geocoding). Skip match/create if we already
      // processed this exact coordinate pair.
      const geoKey = `${location.latitude},${location.longitude}`;
      if (lastProcessedGeoRef.current === geoKey) {
        return;
      }
      lastProcessedGeoRef.current = geoKey;
      setGISData(location?.gis);

      if (
        (window.APP_CONFIG?.DISABLE_AUTO_LOCATION_RETRIEVAL ??
          import.meta.env.VITE_DISABLE_AUTO_LOCATION_RETRIEVAL) === "true"
      ) {
        return;
      }

      // Try to match against Location master
      setIsMatchingLocation(true);
      try {
        const allLocations = flattenLocations(locations);

        let matched = undefined;

        if (!ENABLE_GIS) {
          const searchName = (location.city || location.address || "")
            .toLowerCase()
            .trim();
          matched = searchName
            ? allLocations.find(
                (loc) =>
                  (!loc.children || loc.children.length === 0) &&
                  (loc.name.toLowerCase().trim() === searchName ||
                    loc.address?.toLowerCase().trim() === searchName ||
                    (location.city &&
                      loc.name.toLowerCase().trim() ===
                        location.city.toLowerCase().trim())),
              )
            : undefined;
        } else {
          const searchName = (
            location.gis?.street_fullname ||
            location.gis?.municipality_name ||
            ""
          )
            .toLowerCase()
            .trim();
          matched = searchName
            ? allLocations.find(
                (loc) =>
                  (!loc.children || loc.children.length === 0) &&
                  (loc.name.toLowerCase().trim() === searchName ||
                    loc.address?.toLowerCase().trim() === searchName ||
                    (location.gis?.street_fullname &&
                      loc.name.toLowerCase().trim() ===
                        location.gis.street_fullname.toLowerCase().trim())),
              )
            : undefined;
        }

        if (matched) {
          // Auto-select the matched location
          setFormData((prev) => ({ ...prev, location_id: matched.id }));
          if (errors.location_id) {
            setErrors((prev) => ({ ...prev, location_id: "" }));
          }
          setPendingNewLocation(null);
          toast.info(
            t("incidents.locationAutoMatched", {
              name: matched.name,
              defaultValue: `Location "${matched.name}" auto-selected from master`,
            }),
          );
        } else {
          // No match found — map to the root-level "Default" location.
          // If it doesn't exist yet, create it first.
          const DEFAULT_LOCATION_NAME = "Default";
          const existingDefault = allLocations.find(
            (loc) =>
              loc.name.toLowerCase().trim() ===
                DEFAULT_LOCATION_NAME.toLowerCase() && !loc.parent_id,
          );

          if (existingDefault) {
            setPendingNewLocation(null);
            setFormData((prev) => ({
              ...prev,
              location_id: existingDefault.id,
            }));
            if (errors.location_id) {
              setErrors((prev) => ({ ...prev, location_id: "" }));
            }
            toast.info(
              t("incidents.locationDefaultMapped", {
                defaultValue:
                  'No matching location found. Mapped to "Default" location.',
              }),
            );
          } else {
            // "Default" doesn't exist yet — create it at the root on the fly
            try {
              const res = await locationApi.create({
                name: DEFAULT_LOCATION_NAME,
                type: "default",
              });
              if (res.data) {
                setPendingNewLocation(null);
                setFormData((prev) => ({
                  ...prev,
                  location_id: res.data!.id,
                }));
                if (errors.location_id) {
                  setErrors((prev) => ({ ...prev, location_id: "" }));
                }
                // Refresh the locations tree so TreeSelect reflects the new entry
                queryClient.invalidateQueries({
                  queryKey: ["admin", "locations", "tree"],
                });
                toast.info(
                  t("incidents.locationDefaultCreated", {
                    defaultValue:
                      'No matching location found. Created and mapped to "Default" location.',
                  }),
                );
              } else {
                toast.error(
                  t(
                    "incidents.locationMatchError",
                    "Failed to create Default location. Please select manually.",
                  ),
                );
              }
            } catch (createErr) {
              // eslint-disable-next-line no-console
              console.error(
                "[handleLocationChange] Failed to create Default location:",
                createErr,
              );
              toast.error(
                t(
                  "incidents.locationMatchError",
                  "Failed to create Default location. Please select manually.",
                ),
              );
            }
          }
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Location match/create error:", err);
        toast.error(
          t(
            "incidents.locationMatchError",
            "Failed to match or create location. Please select manually.",
          ),
        );
      } finally {
        setIsMatchingLocation(false);
      }
    },
    [rawLocations, flattenLocations, errors, t, queryClient, ENABLE_GIS],
  );

  const selectedWorkflow = workflows.find((w) => w.id === formData.workflow_id);
  const workflowRequiredFields = selectedWorkflow?.required_fields || [];
  const workflowOptionalFields = selectedWorkflow?.optional_fields || [];
  // Call-originated incident (agent hit "Create incident" on the Cintrix widget,
  // or there's a live/last call in the softphone store): the reporter IS the
  // caller, so always show the prefilled Caller Name/Phone fields even when the
  // selected workflow doesn't list them — otherwise the prefilled values sit
  // invisibly in state and the agent can't see/edit them.
  const callOriginated =
    Boolean((routerLocation.state as any)?.ctiPrefill) ||
    Boolean(incomingCallNumber) ||
    Boolean(formData.reporter_phone) ||
    Boolean(formData.reporter_name);

  // List of valid form data fields for validation
  const validFormFields = [
    "description",
    "classification_id",
    "source",
    "assignee_id",
    "department_id",
    "location_id",
    "geolocation",
    "due_date",
    "reporter_name",
    "reporter_email",
    "reporter_phone",
    "caller_identity_text",
    "cooperation_status",
  ];

  const updateCallerName = (
    field: "first" | "middle" | "last",
    value: string,
  ) => {
    const nextPartValues = {
      ...callerNameParts,
      [field]: value,
    };
    setCallerNameParts(nextPartValues);
    setFormData((prev) => ({
      ...prev,
      reporter_name: [
        nextPartValues.first,
        nextPartValues.middle,
        nextPartValues.last,
      ]
        .filter(Boolean)
        .join(" "),
    }));
  };

  // Stored draft attachments; a ref because the draft hook is created later.
  const draftAttachmentCountRef = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  // Runs every check; `checks` lets a draft separate missing values (allowed)
  // from format errors (not allowed) and count "x of y".
  const collectValidation = () => {
    const newErrors: Record<string, string> = {};
    const checks: RequiredCheck[] = [];
    const need = (
      key: string,
      label: string,
      filled: boolean,
      message: string,
      counted = true,
    ) => {
      checks.push({ key, label, filled, counted });
      if (!filled) newErrors[key] = message;
    };
    const fieldRequired = (label?: string) =>
      t("incidents.fieldRequired", { field: label });

    if (ENABLE_GIS && !gisData?.isInsideBoundary) {
      // Outside the boundary is a format error; no point yet is a missing value.
      if (formData.latitude !== undefined && formData.longitude !== undefined)
        newErrors.geolocation = t("incidents.gisError");
      else
        need(
          "geolocation",
          t("incidents.geolocation", "Geolocation"),
          false,
          t("incidents.gisError"),
          false,
        );
    }
    need(
      "title",
      t("incidents.incidentTitle"),
      !!generatedTitle.trim(),
      t("incidents.titleRequired"),
      false,
    );
    need(
      "workflow_id",
      t("incidents.workflow", "Workflow"),
      !!formData.workflow_id,
      t("incidents.workflowRequired"),
    );
    if (workflowRequiredFields.includes("description"))
      need(
        "description",
        t("incidents.description"),
        !!formData.description?.trim(),
        t("incidents.descriptionRequired"),
      );
    if (
      isEPM940 &&
      (formData.description?.length || 0) > MAX_DESCRIPTION_LENGTH
    )
      newErrors.description = t("incidents.descriptionTooLong", {
        max: MAX_DESCRIPTION_LENGTH,
      });
    if (workflowRequiredFields.includes("comment"))
      need(
        "comment",
        t("incidents.comment", "Comment"),
        !!comment.trim(),
        fieldRequired(t("incidents.comment", "Comment")),
      );
    if (callerIdentityOverflow) {
      newErrors.caller_identity_text = t("incidents.callerIdentityTooLong", {
        max: 200,
        defaultValue:
          "Caller Identity exceeds 200 characters. Please shorten it before saving.",
      });
    } else if (workflowRequiredFields.includes("caller_identity_text")) {
      need(
        "caller_identity_text",
        t("incidents.callerIdentity", "Caller Identity"),
        !!formData.caller_identity_text?.trim(),
        fieldRequired(t("incidents.callerIdentity", "Caller Identity")),
      );
    }
    if (workflowRequiredFields.includes("cooperation_status"))
      need(
        "cooperation_status",
        t("incidents.cooperationStatus", "Cooperation Status"),
        !!formData.cooperation_status,
        fieldRequired(t("incidents.cooperationStatus", "Cooperation Status")),
      );

    if (isEPM940) {
      const first = callerNameParts.first.trim();
      const middle = callerNameParts.middle.trim();
      const last = callerNameParts.last.trim();
      need(
        "reporter_first_name",
        t("incidents.firstName", "First name"),
        !!first,
        t("incidents.firstNameRequired", {
          defaultValue: "First name is required",
        }),
      );
      need(
        "reporter_middle_name",
        t("incidents.middleName", "Middle name"),
        !!middle,
        t("incidents.middleNameRequired", {
          defaultValue: "Middle name is required",
        }),
      );
      need(
        "reporter_last_name",
        t("incidents.lastName", "Last name"),
        !!last,
        t("incidents.lastNameRequired", {
          defaultValue: "Last name is required",
        }),
      );
      need(
        "reporter_name",
        t("incidents.callerName", "Caller name"),
        !!(first || middle || last),
        t("incidents.reporterNameRequired", {
          defaultValue: "Caller name is required",
        }),
        false,
      );
    }

    const phoneError = getCountryPhoneError(formData.reporter_phone);
    if (phoneError) newErrors.reporter_phone = phoneError;

    // Always require classification, location, source on web client
    need(
      "classification_id",
      t("incidents.classification"),
      !!formData.classification_id?.trim(),
      t("incidents.classificationRequired"),
    );
    need(
      "location_id",
      t("incidents.location"),
      !!formData.location_id?.trim(),
      fieldRequired(t("incidents.location")),
    );
    need(
      "source",
      t("incidents.source"),
      !!formData.source?.trim(),
      fieldRequired(t("incidents.source")),
    );

    // Always require priority (lookup:PRIORITY)
    const priorityCategory = incidentLookupCategories.find(
      (c) => c.code === "PRIORITY",
    );
    const priorityCategoryName =
      i18n.language === "ar"
        ? priorityCategory?.name_ar || priorityCategory?.name
        : priorityCategory?.name;
    if (priorityCategory) {
      need(
        "lookup:PRIORITY",
        priorityCategoryName || "Priority",
        !!lookupValues[priorityCategory.id],
        fieldRequired(priorityCategoryName),
      );
    }

    for (const field of workflowRequiredFields) {
      // Skip classification, location, source, and priority since we already validated them above
      if (
        field === "classification_id" ||
        field === "location_id" ||
        field === "source" ||
        field === "lookup:PRIORITY"
      ) {
        continue;
      }

      // Check for lookup field requirements (format: lookup:CATEGORY_CODE)
      if (field.startsWith("lookup:")) {
        const categoryCode = field.replace("lookup:", "");
        const category = incidentLookupCategories.find(
          (c) => c.code === categoryCode,
        );
        const categoryName =
          i18n.language === "ar"
            ? category?.name_ar || category?.name
            : category?.name;

        if (category) {
          const value = lookupValues[category.id];
          // For multiselect, check if array is empty
          const filled =
            category.field_type === "multiselect"
              ? Array.isArray(value)
                ? value.length > 0
                : !!value
              : !!value;
          need(
            field,
            categoryName || categoryCode,
            filled,
            fieldRequired(categoryName),
          );
        }
      } else if (field === "attachments") {
        // Local files plus files already stored on the draft.
        need(
          "attachments",
          t("incidents.attachments", "Attachments"),
          attachments.length + draftAttachmentCountRef.current > 0,
          fieldRequired(t("incidents.attachments", "Attachments")),
        );
      } else if (field === "geolocation") {
        // Check geolocation - both latitude and longitude must be set
        need(
          "geolocation",
          t("incidents.geolocation", "Geolocation"),
          formData.latitude !== undefined && formData.longitude !== undefined,
          fieldRequired(t("incidents.geolocation", "Geolocation")),
        );
      } else if (validFormFields.includes(field)) {
        // Standard field validation - only check fields that exist in formData
        const value = formData[field as keyof typeof formData];
        need(
          field,
          t(`incidents.${field}`, field),
          !(!value || (typeof value === "string" && !value.trim())),
          fieldRequired(t(`incidents.${field}`, field)),
        );
      }
    }

    const alternateMobileError = getAlternateMobileError(
      formData.alternate_mobile,
      formData.reporter_phone,
    );
    if (alternateMobileError) {
      newErrors.alternate_mobile = alternateMobileError;
    }

    if (attachments.length > 0) {
      const attachmentError = validateAttachments(attachments);
      if (attachmentError) newErrors.attachments = attachmentError;
    }

    // An incomplete or out-of-range manual latitude/longitude blocks creation.
    if (coordinateInputError) {
      newErrors.geolocation = coordinateInputError;
    }

    return { errors: newErrors, checks };
  };

  const validate = (): boolean => {
    const { errors: newErrors } = collectValidation();
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // The request the form sends to POST /incidents; also what a draft stores.
  const buildSubmitData = (): IncidentCreateRequest => {
    // Default location is now resolved eagerly in handleLocationChange;
    // use formData.location_id directly.
    const finalLocationId = formData.location_id;

    const submitData: IncidentCreateRequest = {
      ...formData,
      title: generatedTitle,
      location_id: finalLocationId,
      comment: comment.trim() || undefined,
    };

    // EPM940 collects the caller name as First/Middle/Last; persist the
    // combined value as reporter_name so the edit page can split it back.
    if (isEPM940) {
      const combinedName = [
        callerNameParts.first.trim(),
        callerNameParts.middle.trim(),
        callerNameParts.last.trim(),
      ]
        .filter(Boolean)
        .join(" ");
      if (combinedName) submitData.reporter_name = combinedName;
    }

    // Prefilled caller IDs may still be local ("0501234567"); send the
    // country-coded form the agent saw in the phone fields
    submitData.reporter_phone = normalizePhoneNumber(formData.reporter_phone);
    submitData.alternate_mobile = normalizePhoneNumber(
      formData.alternate_mobile,
    );

    // Ensure empty strings are not sent for optional UUID fields
    if (submitData.assignee_id === "") {
      submitData.assignee_id = undefined;
    }
    if (submitData.department_id === "") submitData.department_id = undefined;
    if (submitData.location_id === "") submitData.location_id = undefined;
    if (submitData.classification_id === "")
      submitData.classification_id = undefined;
    if (!submitData.call_uuid) submitData.call_uuid = undefined;

    // Separate lookup values by field type
    const selectLookupIds: string[] = [];
    const customLookupFields: Record<string, any> = {};

    for (const [categoryId, value] of Object.entries(lookupValues)) {
      const category = incidentLookupCategories.find(
        (c) => c.id === categoryId,
      );
      if (!category) continue;

      const fieldType = category.field_type || "select";

      if (fieldType === "select" || fieldType === "multiselect") {
        // Add to lookup_value_ids array
        if (Array.isArray(value)) {
          selectLookupIds.push(...value.filter(Boolean));
        } else if (value) {
          selectLookupIds.push(value);
        }
      } else {
        // Add to custom_lookup_fields with metadata
        customLookupFields[`lookup:${category.code}`] = {
          value: value,
          field_type: fieldType,
          category_id: categoryId,
        };
      }
    }

    if (selectLookupIds.length > 0) {
      submitData.lookup_value_ids = selectLookupIds;
    }

    if (Object.keys(customLookupFields).length > 0) {
      submitData.custom_lookup_fields = customLookupFields;
    }

    if (formData.due_date) {
      submitData.due_date = new Date(formData.due_date).toISOString();
    } else {
      submitData.due_date = undefined;
    }

    return submitData;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Form submitted, validating...");
    if (!validate()) {
      console.log("Validation failed");
      const { errors: allErrors, checks } = collectValidation();
      const { missing } = draftValidation(allErrors, checks).completion;
      toast.error(
        draftCtl.isDraft && missing.length
          ? missingFieldsMessage(t, missing)
          : t(
              "incidents.fixErrorsBeforeSubmit",
              "Please fix the errors before submitting",
            ),
      );
      return;
    }
    console.log("Validation passed, creating incident...");
    const submitData = buildSubmitData();
    // Publishing a draft: same create, plus the draft id.
    if (draftCtl.draft) submitData.draft_id = draftCtl.draft.id;
    createMutation.mutate({ data: submitData, files: attachments });
  };

  // Drafts
  const draftCtl = useIncidentDraft({
    draftId,
    snapshot: () => {
      const { errors: allErrors, checks } = collectValidation();
      return { data: buildSubmitData(), ...draftValidation(allErrors, checks) };
    },
    pendingFiles: attachments,
    onFilesUploaded: (uploaded) =>
      setAttachments((prev) => prev.filter((f) => !uploaded.includes(f))),
    // Clone (/incidents/:id/clone) has no drafts; keep the hook idle there.
    ready:
      !id &&
      !!workflowsData &&
      !!lookupCategoriesData &&
      (!draftId || draftHydrated),
    // Department is picked automatically when only one is available.
    autoFilled: ["title", "workflow_id", "department_id"],
    onSaveError: (error) => applyBackendErrors(error),
    onFormatErrors: (formatErrors) =>
      setErrors((prev) => ({ ...prev, ...formatErrors })),
    formRef,
    paused: createMutation.isPending,
  });

  draftAttachmentCountRef.current = draftCtl.draftAttachments.length;
  const [showDeleteDraft, setShowDeleteDraft] = useState(false);
  const [deletingDraft, setDeletingDraft] = useState(false);

  // Continue: fill the form from the draft once the lookups are known.
  useEffect(() => {
    const d = draftCtl.draft;
    if (!draftId || draftHydrated || !d || !lookupCategoriesData) return;
    const data = d.data;
    setFormData((prev) => ({
      ...prev,
      title: data.title || "",
      description: data.description || "",
      workflow_id: data.workflow_id || "",
      classification_id: data.classification_id || "",
      source: data.source || "web",
      assignee_id: data.assignee_id || "",
      department_id: data.department_id || "",
      location_id: data.location_id || "",
      latitude: data.latitude ?? undefined,
      longitude: data.longitude ?? undefined,
      address: data.address || "",
      city: data.city || "",
      state: data.state || "",
      country: data.country || "",
      postal_code: data.postal_code || "",
      due_date: draftDueDateToInput(data.due_date),
      reporter_name: data.reporter_name || "",
      reporter_email: data.reporter_email || "",
      reporter_phone: data.reporter_phone || "",
      caller_identity_text: data.caller_identity_text || "",
      cooperation_status: data.cooperation_status || "",
      alternate_mobile: data.alternate_mobile || "",
      call_uuid: data.call_uuid || "",
    }));
    setComment(data.comment || "");
    setLookupValues(
      lookupValuesFromDraft(
        lookupCategoriesData.data || [],
        data.lookup_value_ids,
        data.custom_lookup_fields,
      ),
    );
    if (isEPM940) setCallerNameParts(splitCallerName(data.reporter_name || ""));
    setCallerIdentityOverflow((data.caller_identity_text?.length || 0) > 200);
    setDraftHydrated(true);
  }, [draftId, draftHydrated, draftCtl.draft, lookupCategoriesData, isEPM940]);

  const handleSaveDraft = async () => {
    const saved = await draftCtl.saveDraft();
    if (!saved) return;
    // On failed uploads the hook already showed a warning; skip the success toast.
    const ok = !saved.failedUploads.length;
    if (draftId) {
      if (ok) toast.success(t("drafts.saved", "Draft saved"));
    } else {
      // First save from Create Incident: go to My Drafts.
      if (ok)
        toast.success(t("drafts.savedSuccess", "Draft saved successfully"));
      navigate(MY_DRAFTS_PATH);
    }
  };

  const handleDeleteDraft = async () => {
    setDeletingDraft(true);
    const ok = await draftCtl.deleteDraft();
    setDeletingDraft(false);
    if (ok) {
      setShowDeleteDraft(false);
      navigate(MY_DRAFTS_PATH);
    }
  };

  const leavePath = draftId ? MY_DRAFTS_PATH : "/incidents";

  const workflowOptions = [
    { value: "", label: t("incidents.selectWorkflow") },
    ...filteredWorkflows.map((wf) => {
      const workflowName =
        i18n.language === "ar" && wf.name_ar ? wf.name_ar : wf.name;
      return {
        value: wf.id,
        label: wf.is_default
          ? `${workflowName} (${t("common.default", "Default")})`
          : workflowName,
      };
    }),
  ];

  // Convert classifications to TreeSelectNode format
  const classificationTree = classifications as unknown as TreeSelectNode[];

  const userOptions = useMemo(() => {
    const options = users.map((user: any) => ({
      value: user.id,
      label: getUserLabel(user),
      status: normalizeStatus(user.call_status),
      statusOrder: statusOrder[normalizeStatus(user.call_status)] ?? 99,
      avatar: getAvatarName(getUserLabel(user)),
    }));

    options.sort((a, b) => {
      if (a.statusOrder !== b.statusOrder) {
        return a.statusOrder - b.statusOrder;
      }

      return a.label.localeCompare(b.label);
    });

    return [
      {
        value: "",
        label: t("incidents.unassigned"),
        status: "offline",
        avatar: getAvatarName(t("incidents.unassigned")),
      },
      ...options,
    ];
  }, [users, t]);

  const selectedAssignee = useMemo(
    () => userOptions.find((user) => user.value === formData.assignee_id),
    [userOptions, formData.assignee_id],
  );

  const departmentOptions = [
    { value: "", label: t("incidents.noDepartment") },
    ...departments.map((d) => ({ value: d.id, label: d.name })),
  ];

  // If we have a pending location, inject its virtual node so that TreeSelect displays its name correctly
  const locationsWithVirtual = useMemo(() => {
    if (pendingNewLocation) {
      const insertVirtualNode = (
        nodes: Location[],
        virtualNode: { id: string; name: string; parent_id?: string },
      ): Location[] => {
        if (!virtualNode.parent_id) {
          return [
            ...nodes,
            { id: virtualNode.id, name: virtualNode.name } as Location,
          ];
        }

        return nodes.map((node) => {
          if (node.id === virtualNode.parent_id) {
            return {
              ...node,
              children: [
                ...(node.children || []),
                { id: virtualNode.id, name: virtualNode.name } as Location,
              ],
            };
          }
          if (node.children && node.children.length > 0) {
            return {
              ...node,
              children: insertVirtualNode(node.children, virtualNode),
            };
          }
          return node;
        });
      };

      return insertVirtualNode(locations, {
        id: pendingNewLocation.virtualId,
        name: pendingNewLocation.name,
        parent_id: pendingNewLocation.parent_id,
      });
    }
    return locations;
  }, [locations, pendingNewLocation]);

  // Convert locations to TreeSelectNode format
  const locationTree = locationsWithVirtual as unknown as TreeSelectNode[];

  return (
    <div className="space-y-6">
      {/* A draft shows its banner instead of the page title. */}
      {!draftId && (
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => draftCtl.leaveTo(leavePath)}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {t("incidents.createIncident")}
            </h1>
            <p className="text-gray-600">
              {t("incidents.createIncidentSubtitle")}
            </p>
          </div>
        </div>
      )}

      {draftCtl.notFound && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">
            {t(
              "drafts.notFound",
              "This draft no longer exists. It may have been published, deleted or expired.",
            )}
          </span>
        </div>
      )}
      {draftCtl.draft && (
        <DraftBanner
          isSaving={draftCtl.isSaving}
          lastSavedAt={draftCtl.lastSavedAt}
          lastSaveWasAuto={draftCtl.lastSaveWasAuto}
          autoSaveFailed={draftCtl.autoSaveFailed}
          daysToExpiry={draftCtl.draft.days_to_expiry}
        />
      )}

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">
                {t("incidents.basicInformation")}
              </h2>
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-[hsl(var(--foreground))]">
                    {t("incidents.incidentTitle")}{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={generatedTitle}
                      readOnly
                      placeholder={t("incidents.autoGeneratedTitle")}
                      className={`w-full px-4 py-3 bg-[hsl(var(--muted)/0.3)] border-2 rounded-xl text-sm text-[hsl(var(--foreground))] cursor-not-allowed pr-12 transition-all duration-200 ${errors.title ? "border-[hsl(var(--destructive)/0.5)]" : "border-[hsl(var(--border))]"}`}
                    />
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                      {errors.title ? (
                        <AlertCircle className="w-5 h-5 text-[hsl(var(--destructive))]" />
                      ) : (
                        <svg
                          className="w-4 h-4 text-[hsl(var(--muted-foreground))]"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] italic mt-1">
                    {t("incidents.autoGeneratedTitleHint")}
                  </p>
                  {errors.title && (
                    <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                      {errors.title}
                    </p>
                  )}
                </div>
                {(workflowRequiredFields.includes("description") ||
                  workflowOptionalFields.includes("description")) && (
                  <Textarea
                    label={t("incidents.description")}
                    value={formData.description || ""}
                    onChange={(e) =>
                      handleChange("description", e.target.value)
                    }
                    placeholder={t("incidents.descriptionPlaceholder")}
                    rows={5}
                    required={workflowRequiredFields.includes("description")}
                    error={errors.description}
                    maxLength={isEPM940 ? MAX_DESCRIPTION_LENGTH : undefined}
                  />
                )}
                {(workflowRequiredFields.includes("description") ||
                  workflowOptionalFields.includes("description")) &&
                  isEPM940 && (
                    <div className="flex justify-end -mt-3">
                      <span
                        className={cn(
                          "text-xs font-mono",
                          (formData.description || "").length >=
                            MAX_DESCRIPTION_LENGTH
                            ? "text-[hsl(var(--destructive))] font-semibold"
                            : "text-[hsl(var(--muted-foreground))]",
                        )}
                      >
                        {(formData.description || "").length}/
                        {MAX_DESCRIPTION_LENGTH}
                      </span>
                    </div>
                  )}
                {!isEPM940 &&
                  (workflowRequiredFields.includes("reporter_name") ||
                    workflowOptionalFields.includes("reporter_name") ||
                    callOriginated) && (
                    <Input
                      label={t("incidents.reporterName", "Caller Name")}
                      value={formData.reporter_name || ""}
                      onChange={(e) =>
                        handleChange(
                          "reporter_name",
                          e.target.value.replace(/[^a-zA-ZÀ-ɏ؀-ۿ\s\-'.]/g, ""),
                        )
                      }
                      placeholder={t(
                        "incidents.reporterNamePlaceholder",
                        "Name of caller",
                      )}
                      required={workflowRequiredFields.includes(
                        "reporter_name",
                      )}
                      error={errors.reporter_name}
                    />
                  )}
                {!isEPM940 &&
                  (workflowRequiredFields.includes("reporter_email") ||
                    workflowOptionalFields.includes("reporter_email")) && (
                    <Input
                      label={t("incidents.reporterEmail", "Caller Email")}
                      type="email"
                      value={formData.reporter_email || ""}
                      onChange={(e) =>
                        handleChange("reporter_email", e.target.value)
                      }
                      placeholder={t(
                        "incidents.reporterEmailPlaceholder",
                        "caller@example.com",
                      )}
                      required={workflowRequiredFields.includes(
                        "reporter_email",
                      )}
                      error={errors.reporter_email}
                    />
                  )}
                {!isEPM940 &&
                  (workflowRequiredFields.includes("reporter_phone") ||
                    workflowOptionalFields.includes("reporter_phone") ||
                    callOriginated) && (
                    <PhoneNumberInput
                      label={t(
                        "incidents.reporterPhone",
                        "Caller Phone Number",
                      )}
                      value={formData.reporter_phone || ""}
                      onChange={(value) =>
                        handleChange("reporter_phone", value)
                      }
                      onBlur={() =>
                        setErrors((prev) => ({
                          ...prev,
                          reporter_phone: getCountryPhoneError(
                            formData.reporter_phone,
                          ),
                        }))
                      }
                      required={workflowRequiredFields.includes(
                        "reporter_phone",
                      )}
                      error={errors.reporter_phone}
                    />
                  )}
                {(workflowRequiredFields.includes("caller_identity_text") ||
                  workflowOptionalFields.includes("caller_identity_text")) && (
                  <Input
                    label={t("incidents.callerIdentity", "Caller Identity")}
                    value={formData.caller_identity_text || ""}
                    onChange={(e) =>
                      handleChange("caller_identity_text", e.target.value)
                    }
                    placeholder={t(
                      "incidents.callerIdentityPlaceholder",
                      "Enter caller identity",
                    )}
                    required={workflowRequiredFields.includes(
                      "caller_identity_text",
                    )}
                    error={errors.caller_identity_text}
                  />
                )}
                {(workflowRequiredFields.includes("cooperation_status") ||
                  workflowOptionalFields.includes("cooperation_status")) && (
                  <Select
                    label={t(
                      "incidents.cooperationStatus",
                      "Cooperation Status",
                    )}
                    value={formData.cooperation_status || ""}
                    onChange={(e) =>
                      handleChange(
                        "cooperation_status",
                        (e.target.value || "") as
                          | ""
                          | "cooperative"
                          | "uncooperative",
                      )
                    }
                    required={workflowRequiredFields.includes(
                      "cooperation_status",
                    )}
                    error={errors.cooperation_status}
                    options={[
                      {
                        value: "",
                        label: t(
                          "incidents.selectCooperationStatus",
                          "Select cooperation status",
                        ),
                      },
                      {
                        value: "cooperative",
                        label: t(
                          "incidents.cooperationStatusCooperative",
                          "Cooperative",
                        ),
                      },
                      {
                        value: "uncooperative",
                        label: t(
                          "incidents.cooperationStatusUncooperative",
                          "Uncooperative",
                        ),
                      },
                    ]}
                  />
                )}
              </div>
            </Card>

            {isEPM940 &&
              (workflowRequiredFields.includes("reporter_name") ||
                workflowOptionalFields.includes("reporter_name") ||
                workflowRequiredFields.includes("reporter_phone") ||
                workflowOptionalFields.includes("reporter_phone") ||
                workflowRequiredFields.includes("reporter_email") ||
                workflowOptionalFields.includes("reporter_email") ||
                callOriginated) && (
                <Card className="p-6">
                  <h2 className="text-lg font-semibold mb-4">
                    {t("incidents.callerInformation", "Caller Information")}
                  </h2>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <Input
                        label={t("incidents.firstName", "First name")}
                        value={callerNameParts.first}
                        onChange={(e) =>
                          updateCallerName(
                            "first",
                            e.target.value.replace(/[^a-zA-ZÀ-ɏ؀-ۿ]/g, ""),
                          )
                        }
                        placeholder={t(
                          "incidents.firstNamePlaceholder",
                          "First name",
                        )}
                        required
                        error={errors.reporter_first_name}
                      />
                      <Input
                        label={t("incidents.middleName", "Middle name")}
                        value={callerNameParts.middle}
                        onChange={(e) =>
                          updateCallerName(
                            "middle",
                            e.target.value.replace(/[^a-zA-ZÀ-ɏ؀-ۿ]/g, ""),
                          )
                        }
                        placeholder={t(
                          "incidents.middleNamePlaceholder",
                          "Middle name",
                        )}
                        required
                        error={errors.reporter_middle_name}
                      />
                      <Input
                        label={t("incidents.lastName", "Last name")}
                        value={callerNameParts.last}
                        onChange={(e) =>
                          updateCallerName(
                            "last",
                            e.target.value.replace(/[^a-zA-ZÀ-ɏ؀-ۿ]/g, ""),
                          )
                        }
                        placeholder={t(
                          "incidents.lastNamePlaceholder",
                          "Last name",
                        )}
                        required
                        error={errors.reporter_last_name}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <PhoneNumberInput
                        label={t(
                          "incidents.reporterPhone",
                          "Caller Phone Number",
                        )}
                        value={formData.reporter_phone || ""}
                        onChange={(value) =>
                          handleChange("reporter_phone", value)
                        }
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            reporter_phone: getCountryPhoneError(
                              formData.reporter_phone,
                            ),
                          }))
                        }
                        required={workflowRequiredFields.includes(
                          "reporter_phone",
                        )}
                        error={errors.reporter_phone}
                      />
                      <PhoneNumberInput
                        label={`${t(
                          "incidents.reporterAlternativePhone",
                          "Caller Alternative Number",
                        )} (${t("incidents.optional", "optional")})`}
                        value={formData.alternate_mobile || ""}
                        onChange={(value) =>
                          handleChange("alternate_mobile", value)
                        }
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            alternate_mobile: getAlternateMobileError(
                              formData.alternate_mobile,
                              formData.reporter_phone,
                            ),
                          }))
                        }
                        error={errors.alternate_mobile}
                      />
                    </div>
                    {(workflowRequiredFields.includes("reporter_email") ||
                      workflowOptionalFields.includes("reporter_email")) && (
                      <Input
                        label={t("incidents.reporterEmail", "Caller Email")}
                        type="email"
                        value={formData.reporter_email || ""}
                        onChange={(e) =>
                          handleChange("reporter_email", e.target.value)
                        }
                        placeholder={t(
                          "incidents.reporterEmailPlaceholder",
                          "caller@example.com",
                        )}
                        required={workflowRequiredFields.includes(
                          "reporter_email",
                        )}
                        error={errors.reporter_email}
                      />
                    )}
                    {(workflowRequiredFields.includes("caller_identity_text") ||
                      workflowOptionalFields.includes(
                        "caller_identity_text",
                      )) && (
                      <Input
                        label={t("incidents.callerIdentity", "Caller Identity")}
                        value={formData.caller_identity_text || ""}
                        onChange={(e) =>
                          handleChange("caller_identity_text", e.target.value)
                        }
                        placeholder={t(
                          "incidents.callerIdentityPlaceholder",
                          "Enter caller identity",
                        )}
                        required={workflowRequiredFields.includes(
                          "caller_identity_text",
                        )}
                        error={errors.caller_identity_text}
                      />
                    )}
                    {(workflowRequiredFields.includes("cooperation_status") ||
                      workflowOptionalFields.includes(
                        "cooperation_status",
                      )) && (
                      <Select
                        label={t(
                          "incidents.cooperationStatus",
                          "Cooperation Status",
                        )}
                        value={formData.cooperation_status || ""}
                        onChange={(e) =>
                          handleChange(
                            "cooperation_status",
                            (e.target.value || "") as
                              | ""
                              | "cooperative"
                              | "uncooperative",
                          )
                        }
                        required={workflowRequiredFields.includes(
                          "cooperation_status",
                        )}
                        error={errors.cooperation_status}
                        options={[
                          {
                            value: "",
                            label: t(
                              "incidents.selectCooperationStatus",
                              "Select cooperation status",
                            ),
                          },
                          {
                            value: "cooperative",
                            label: t(
                              "incidents.cooperationStatusCooperative",
                              "Cooperative",
                            ),
                          },
                          {
                            value: "uncooperative",
                            label: t(
                              "incidents.cooperationStatusUncooperative",
                              "Uncooperative",
                            ),
                          },
                        ]}
                      />
                    )}
                  </div>
                </Card>
              )}

            {/* Matching Criteria — drives workflow auto-selection */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">
                {t("incidents.matchingCriteria")}
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <TreeSelect
                  label={t("incidents.classification")}
                  data={classificationTree}
                  value={formData.classification_id || ""}
                  onChange={(id) => handleChange("classification_id", id)}
                  placeholder={t("incidents.selectClassification")}
                  required={true}
                  error={errors.classification_id}
                  leafOnly={true}
                  emptyMessage={t("incidents.noClassifications")}
                />
                <TreeSelect
                  label={t("incidents.location")}
                  data={locationTree}
                  value={formData.location_id || ""}
                  onChange={(id) => handleChange("location_id", id)}
                  placeholder={
                    isMatchingLocation
                      ? t("incidents.matchingLocation", "Matching location...")
                      : t("incidents.selectLocation")
                  }
                  required={true}
                  error={errors.location_id}
                  leafOnly={true}
                  emptyMessage={t("incidents.noLocations")}
                  disabled={
                    (window.APP_CONFIG?.DISABLE_AUTO_LOCATION_RETRIEVAL ??
                      import.meta.env.VITE_DISABLE_AUTO_LOCATION_RETRIEVAL) !==
                    "true"
                  }
                />
                {isMatchingLocation && (
                  <div className="col-span-1 flex items-center gap-1.5 text-xs text-blue-600 -mt-2">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>
                      {t(
                        "incidents.matchingLocationHint",
                        "Matching geolocation to location master...",
                      )}
                    </span>
                  </div>
                )}
                <Select
                  label={t("incidents.source")}
                  value={formData.source || ""}
                  onChange={(e) =>
                    handleChange(
                      "source",
                      (e.target.value as string) || undefined,
                    )
                  }
                  options={[
                    { value: "", label: t("incidents.selectSource") },
                    ...sourceOptions,
                  ]}
                  required={true}
                  error={errors.source}
                  disabled={isEPM940}
                />
                {incidentLookupCategories
                  .filter((category) => category.code === "PRIORITY")
                  .map((category) => (
                    <DynamicLookupField
                      key={category.id}
                      category={category}
                      value={lookupValues[category.id]}
                      onChange={handleLookupChange}
                      required={true}
                      error={errors[`lookup:${category.code}`]}
                    />
                  ))}
              </div>
            </Card>

            {/* Additional Details — other workflow-required or optional fields */}
            {(incidentLookupCategories.some(
              (cat) =>
                cat.code !== "PRIORITY" &&
                (workflowRequiredFields.includes(`lookup:${cat.code}` as any) ||
                  workflowOptionalFields.includes(`lookup:${cat.code}` as any)),
            ) ||
              workflowRequiredFields.includes("geolocation") ||
              workflowOptionalFields.includes("geolocation")) && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">
                  {t("incidents.additionalDetails")}
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  {incidentLookupCategories
                    .filter(
                      (category) =>
                        category.code !== "PRIORITY" &&
                        (workflowRequiredFields.includes(
                          `lookup:${category.code}` as any,
                        ) ||
                          workflowOptionalFields.includes(
                            `lookup:${category.code}` as any,
                          )),
                    )
                    .map((category) => {
                      const lookupFieldKey = `lookup:${category.code}`;
                      const isRequired = workflowRequiredFields.includes(
                        lookupFieldKey as any,
                      );
                      return (
                        <DynamicLookupField
                          key={category.id}
                          category={category}
                          value={lookupValues[category.id]}
                          onChange={handleLookupChange}
                          required={isRequired}
                          error={errors[lookupFieldKey]}
                        />
                      );
                    })}
                  {(workflowRequiredFields.includes("geolocation") ||
                    workflowOptionalFields.includes("geolocation")) && (
                    <div className="col-span-2">
                      <LocationPicker
                        label={t("incidents.geolocation")}
                        value={
                          formData.latitude !== undefined &&
                          formData.longitude !== undefined
                            ? {
                                latitude: formData.latitude,
                                longitude: formData.longitude,
                                address: formData.address,
                                city: formData.city,
                                state: formData.state,
                                country: formData.country,
                                postal_code: formData.postal_code,
                              }
                            : undefined
                        }
                        onChange={handleLocationChange}
                        required={workflowRequiredFields.includes(
                          "geolocation",
                        )}
                        error={errors.geolocation}
                        onToggleExpand={() => setShowLocationModal(true)}
                        showCoordinateInputs={isEPM940 || isNazahaClient}
                        onCoordinateErrorChange={setCoordinateInputError}
                      />

                      <LocationPickerModal
                        isOpen={showLocationModal}
                        onClose={() => setShowLocationModal(false)}
                        value={
                          formData.latitude !== undefined &&
                          formData.longitude !== undefined
                            ? {
                                latitude: formData.latitude,
                                longitude: formData.longitude,
                                address: formData.address,
                                city: formData.city,
                                state: formData.state,
                                country: formData.country,
                                postal_code: formData.postal_code,
                              }
                            : undefined
                        }
                        onChange={(location: LocationData | undefined) => {
                          handleLocationChange(location);
                        }}
                      />
                    </div>
                  )}
                </div>
              </Card>
            )}

            {(workflowRequiredFields.includes("comment") ||
              workflowOptionalFields.includes("comment")) && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">
                  {t("incidents.comment")}
                  {workflowRequiredFields.includes("comment") && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </h2>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t("incidents.commentPlaceholder")}
                  rows={3}
                  error={errors.comment}
                />
              </Card>
            )}

            {(workflowRequiredFields.includes("attachments") ||
              workflowOptionalFields.includes("attachments")) && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">
                  {t("incidents.attachments")}
                  {workflowRequiredFields.includes("attachments") && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </h2>
                <div className="space-y-3">
                  <AttachmentDropzone
                    policy={attachmentPolicy}
                    onFiles={(files) => void addAttachmentFiles(files)}
                    disabled={
                      attachmentLimitReached ||
                      attachments.length + draftCtl.draftAttachments.length >=
                        MAX_ATTACHMENTS ||
                      validatingAttachments
                    }
                    busyText={
                      validatingAttachments
                        ? t("incidents.validatingImages", "Checking photos...")
                        : undefined
                    }
                    hasError={!!errors.attachments}
                  />
                  {errors.attachments && (
                    <p className="text-sm text-[hsl(var(--destructive))]">
                      {errors.attachments}
                    </p>
                  )}
                  {draftCtl.draftAttachments.map((att) => (
                    <AttachmentFileRow
                      key={att.id}
                      name={att.file_name}
                      size={att.file_size}
                      status="uploaded"
                      onNameClick={() => void openDraftAttachment(att)}
                      onRemove={() =>
                        void draftCtl.removeDraftAttachment(att.id)
                      }
                    />
                  ))}
                  {attachments.map((file, index) => (
                    <AttachmentFileRow
                      key={`${file.name}-${index}`}
                      name={file.name}
                      size={file.size}
                      status={
                        isAttachmentOversized(file) ? "rejected" : "ready"
                      }
                      message={t("attachments.tooLarge", {
                        size: (file.size / (1024 * 1024)).toFixed(1),
                        max: MAX_ATTACHMENT_SIZE_MB,
                        defaultValue:
                          "File is {{size}} MB, the limit is {{max}} MB.",
                      })}
                      onNameClick={() => setPreviewIndex(index)}
                      onRemove={() => {
                        setAttachments((prev) => {
                          const next = prev.filter((_, i) => i !== index);
                          setErrors((errPrev) => ({
                            ...errPrev,
                            attachments: validateAttachments(next),
                          }));
                          return next;
                        });
                      }}
                    />
                  ))}
                  <RejectedFileRows
                    items={attachmentPolicy.rejected}
                    onDismiss={attachmentPolicy.dismissRejected}
                  />
                  <RejectedFileRows
                    items={imageValidation.rejected}
                    onDismiss={imageValidation.dismissRejected}
                  />
                </div>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Zap className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-semibold">
                  {t("incidents.workflow")}
                </h2>
              </div>
              <Select
                label={t("incidents.workflow")}
                value={formData.workflow_id || ""}
                onChange={(e) => handleChange("workflow_id", e.target.value)}
                error={errors.workflow_id}
                options={workflowOptions}
                required
                disabled={isEPM940}
              />
              {isAutoMatched && autoMatchedWorkflow && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-green-600">
                  <Info className="w-3 h-3" />
                  <span>{t("incidents.autoMatchedHint")}</span>
                </div>
              )}
            </Card>

            {(initialStateAssignmentMode === "manual" ||
              initialStateAssignmentMode === "auto" ||
              initialStateAssignmentMode === "specific" ||
              workflowRequiredFields.includes("assignee_id") ||
              workflowRequiredFields.includes("department_id") ||
              workflowRequiredFields.includes("due_date") ||
              workflowOptionalFields.includes("assignee_id") ||
              workflowOptionalFields.includes("department_id") ||
              workflowOptionalFields.includes("due_date")) && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">
                  {t("incidents.assignment")}
                </h2>
                <div className="space-y-4">
                  {/* Manual-select: operator must pick from role-matching users */}
                  {initialStateAssignmentMode === "manual" && (
                    <Select
                      label={t("incidents.assignee")}
                      value={formData.assignee_id || ""}
                      onChange={(e) =>
                        handleChange("assignee_id", e.target.value)
                      }
                      options={[
                        { value: "", label: t("incidents.selectAssignee") },
                        ...matchingUsers.map((u) => ({
                          value: u.id,
                          label: withCallStatusDot(
                            `${u.first_name} ${u.last_name}${u.email ? ` (${u.email})` : ""}`,
                            u.call_status,
                          ),
                        })),
                      ]}
                      required
                      error={errors.assignee_id}
                    />
                  )}
                  {/* Auto-match: backend handles — show info badge */}
                  {initialStateAssignmentMode === "auto" && (
                    <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>{t("incidents.autoAssignedOnCreation")}</span>
                    </div>
                  )}
                  {/* Specific user: backend handles — show info badge */}
                  {initialStateAssignmentMode === "specific" && (
                    <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>{t("incidents.specificUserWillBeAssigned")}</span>
                    </div>
                  )}
                  {/* Fallback: show assignee dropdown if workflow required_fields or optional_fields includes it and no assignment mode is configured */}
                  {initialStateAssignmentMode === "none" &&
                    (workflowRequiredFields.includes("assignee_id") ||
                      workflowOptionalFields.includes("assignee_id")) && (
                      <AppSelect
                        value={formData.assignee_id}
                        onValueChange={(value) =>
                          handleChange("assignee_id", value)
                        }
                      >
                        <SelectTrigger className="w-full" size="md">
                          <SelectValue placeholder={t("incidents.unassigned")}>
                            {selectedAssignee?.label ||
                              t("incidents.selectAssignee")}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent position="popper">
                          <VirtualizedList
                            items={userOptions}
                            height="h-72"
                            estimateSize={48}
                            getKey={(user) => user.value}
                            renderItem={(user: any) => (
                              <SelectItem value={user.value}>
                                <div className="flex items-center gap-3">
                                  <Avatar className="h-7 w-7">
                                    <AvatarFallback className="text-xs">
                                      {user?.avatar}
                                    </AvatarFallback>

                                    {user?.value ? (
                                      <AvatarBadge
                                        className={
                                          statusBadgeColor[user?.status] ??
                                          "bg-gray-400"
                                        }
                                      />
                                    ) : null}
                                  </Avatar>

                                  <span className="truncate">{user.label}</span>
                                </div>
                              </SelectItem>
                            )}
                          />
                        </SelectContent>
                      </AppSelect>
                    )}
                  {(workflowRequiredFields.includes("department_id") ||
                    workflowOptionalFields.includes("department_id")) && (
                    <Select
                      label={t("incidents.department")}
                      value={formData.department_id || ""}
                      onChange={(e) =>
                        handleChange("department_id", e.target.value)
                      }
                      options={departmentOptions}
                      required={workflowRequiredFields.includes(
                        "department_id",
                      )}
                      error={errors.department_id}
                    />
                  )}
                  {(workflowRequiredFields.includes("due_date") ||
                    workflowOptionalFields.includes("due_date")) && (
                    <Input
                      label={t("incidents.dueDate")}
                      type="datetime-local"
                      value={formData.due_date || ""}
                      onChange={(e) => handleChange("due_date", e.target.value)}
                      required={workflowRequiredFields.includes("due_date")}
                      error={errors.due_date}
                    />
                  )}
                </div>
              </Card>
            )}

            <Card className="p-6">
              {errors.submit && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm">{errors.submit}</span>
                </div>
              )}
              <div className="space-y-3">
                <DraftFormActions
                  isDraft={draftCtl.isDraft && !!draftId}
                  createLabel={t("incidents.createIncident")}
                  isSubmitting={createMutation.isPending}
                  isSavingDraft={draftCtl.isSaving}
                  submitDisabled={
                    validatingAttachments ||
                    attachments.some(isAttachmentOversized) ||
                    (!!draftId && !draftHydrated)
                  }
                  onSaveDraft={id ? undefined : () => void handleSaveDraft()}
                  onCancel={() => draftCtl.leaveTo(leavePath)}
                  onBackToDrafts={() => draftCtl.leaveTo(MY_DRAFTS_PATH)}
                  onDelete={() => setShowDeleteDraft(true)}
                  summary={
                    draftCtl.draft
                      ? {
                          draftNumber: draftCtl.draft.draft_number,
                          createdBy:
                            [user?.first_name, user?.last_name]
                              .filter(Boolean)
                              .join(" ") ||
                            user?.username ||
                            "",
                          completion: draftCtl.completion,
                        }
                      : undefined
                  }
                />
              </div>
            </Card>
            {draftCtl.isDraft && !!draftId && <DraftWorkflowActions />}
          </div>
        </div>
      </form>
      {/* if there is multiple location in fetchLocation show a modal to select the location */}
      <Modal
        isOpen={showLocationOption}
        showCloseButton={false}
        onClose={() => {}}
      >
        <ModalHeader>
          <ModalTitle>{t("incidents.selectLocationModal")}</ModalTitle>
          <ModalDescription>
            {t("incidents.selectLocationModalDesc")}
          </ModalDescription>
        </ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-2 overflow-y-auto max-h-[70vh]">
            {locationOptions.map((x) => (
              <div
                className="flex flex-col hover:bg-gray-100 cursor-pointer p-2 rounded-lg group"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    latitude: x.lat,
                    longitude: x.lon,
                  }));
                  setShowLocationOption(false);
                }}
              >
                <span className="group-hover:text-gray-700">{x.name}</span>
                <span className="text-gray-500">
                  Lat: {x.lat} Lon: {x.lon}
                </span>
                <span className="group-hover:text-gray-700">{x.type}</span>
              </div>
            ))}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            variant="outline"
            onClick={() => setShowLocationOption(false)}
          >
            {t("common.cancel")}
          </Button>
        </ModalFooter>
      </Modal>
      {previewIndex !== null && (
        <AttachmentPreview
          attachments={attachments}
          initialIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
        />
      )}
      <DraftLeaveDialog
        isOpen={draftCtl.leaveDialog.isOpen}
        isSaving={draftCtl.isSaving}
        onSave={() => void draftCtl.leaveDialog.saveAndLeave()}
        onDiscard={draftCtl.leaveDialog.discard}
        onStay={draftCtl.leaveDialog.stay}
      />
      <DeleteDraftDialog
        isOpen={showDeleteDraft}
        isDeleting={deletingDraft}
        draftNumber={draftCtl.draft?.draft_number}
        onConfirm={() => void handleDeleteDraft()}
        onClose={() => setShowDeleteDraft(false)}
      />
    </div>
  );
}
