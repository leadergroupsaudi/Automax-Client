// Nazaha create and edit form. Fields follow the selected workflow's form config
// (hidden, optional or required). The workflow field "reporter_phone" is the
// caller number here; the reporter's mobile is "reporter_mobile".
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  Info,
  Loader2,
  Save,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  Modal,
  ModalBody,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  MultiSelect,
  PhoneNumberInput,
  TreeSelect,
} from "../../components/ui";
import { Button } from "@/ui/button";
import { LocationPicker } from "../../components/ui/LocationPicker";
import { LocationPickerModal } from "../../components/ui/LocationPickerModal";
import type { LocationData, TreeSelectNode } from "../../components/ui";
import { DynamicLookupField } from "../../components/common/DynamicLookupField";
import { AttachmentPreview } from "@/components/common/AttachmentPreview";
import {
  AttachmentDropzone,
  AttachmentFileRow,
  RejectedFileRows,
} from "@/components/attachments/AttachmentUpload";
import {
  classificationApi,
  departmentApi,
  incidentApi,
  locationApi,
  lookupApi,
  userApi,
  workflowApi,
} from "../../api/admin";
import { nazahaApi } from "../../api/nazaha";
import type {
  Classification,
  IncidentAttachment,
  IncidentCreateRequest,
  IncidentUpdateRequest,
  Location,
  User,
  Workflow,
} from "../../types";
import { usePermissions } from "../../hooks/usePermissions";
import {
  Select as AppSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/select";
import { Avatar, AvatarBadge, AvatarFallback } from "@/ui/avatar";
import { VirtualizedList } from "@/components/ui/virtualized-list";
import { getAvatarName } from "@/lib/utils";
import { PERMISSIONS } from "../../constants/permissions";
import { useAuthStore } from "../../stores/authStore";
import { useSoftphoneStore } from "@/stores/softphoneStore";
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
import { useImageValidation } from "@/hooks/useImageValidation";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import { cn } from "@/lib/utils";
import {
  getPhoneCountryName,
  getPhoneNumberCountryIssue,
  normalizePhoneNumber,
} from "@/utils/phoneCountries";
import {
  INCIDENT_CALLER_NUMBER_EDITABLE,
  INCIDENT_CONTENT_MAX_LENGTH,
  NAZAHA_GENDERS,
  CONCERNED_AUTHORITY_CATEGORY,
  NATIONALITY_CATEGORY,
  NAZAHA_LOOKUP_CATEGORIES,
} from "@/utils/nazaha";
import { Input, Select, Textarea } from "@/components/form";
import { useCalendarDate } from "@/hooks/useCalendarDate";

type TreeNode = { id: string; children?: TreeNode[] };

// Keeps only the branches with one of the user's assigned nodes (all when none).
function filterTreeByAccess<T extends TreeNode>(
  nodes: T[],
  allowedIds: Set<string>,
): T[] {
  if (allowedIds.size === 0) return nodes;
  const hasAccess = (node: TreeNode): boolean =>
    allowedIds.has(node.id) || (node.children ?? []).some(hasAccess);
  return nodes.filter(hasAccess).map((node) => ({
    ...node,
    children: node.children?.length
      ? filterTreeByAccess(node.children as T[], allowedIds)
      : undefined,
  }));
}

// Returns the node and its ancestors, root first.
function findPath<T extends TreeNode>(nodes: T[], id: string): T[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    const sub = findPath((node.children ?? []) as T[], id);
    if (sub.length) return [node, ...sub];
  }
  return [];
}

// The processing branch list: top-level locations and locations with children.
function parentLocations(nodes: Location[], isRoot = true): Location[] {
  return nodes
    .filter((n) => isRoot || (n.children?.length ?? 0) > 0)
    .map((n) => ({ ...n, children: parentLocations(n.children ?? [], false) }));
}

// Flattens a location tree into a list of all nodes.
function flattenLocations(nodes: Location[]): Location[] {
  return nodes.flatMap((n) => [n, ...flattenLocations(n.children ?? [])]);
}

// Looks up a place name on OpenStreetMap, for locations without coordinates.
async function geocodeByName(
  name: string,
): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&format=json&limit=1`,
    );
    const data = await res.json();
    return data.length
      ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
      : null;
  } catch {
    return null;
  }
}

const DEFAULT_LOCATION_NAME = "Default";

// Style for read-only inputs.
const READ_ONLY_INPUT_CLASS =
  "bg-[hsl(var(--muted))] cursor-default hover:border-[hsl(var(--border))] focus:border-[hsl(var(--border))] focus:ring-0";

// Assignee picker helpers (same as the generic edit page).
const statusBadgeColor: Record<string, string> = {
  online: "bg-green-500",
  connected: "bg-blue-500",
  offline: "bg-gray-400",
  disconnected: "bg-red-500",
};
const statusOrder: Record<string, number> = {
  online: 0,
  connected: 1,
  offline: 2,
  disconnected: 3,
};
const getUserLabel = (user: Partial<User>) =>
  [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
  user?.username ||
  user?.email ||
  "";

// Reporter form values from the contact (edit), skipping generated values.
function reporterFromContact(contact?: User) {
  return {
    reporter_name: [
      contact?.first_name,
      contact?.middle_name,
      contact?.last_name,
    ]
      .filter(Boolean)
      .join(" "),
    reporter_phone: contact?.phone || "",
    reporter_email:
      contact?.email && !contact.email.toLowerCase().endsWith("@automax.com")
        ? contact.email
        : "",
    reporter_national_id: /^[12]\d{9}$/.test(contact?.national_id || "")
      ? contact!.national_id!
      : "",
    reporter_nationality: contact?.nationality_id || "",
    reporter_gender: contact?.gender || "",
    reporter_address: contact?.address || "",
    reporter_work_address: contact?.work_address || "",
    reporter_home_phone: contact?.home_phone || "",
  };
}

// ISO date → local "YYYY-MM-DDTHH:mm" for datetime-local inputs.
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const NATIONAL_ID_PATTERN = /^[12]\d{9}$/;
// Caller number: digits only, with an optional leading "+".
const CALLER_NUMBER_PATTERN = /^\+?\d{3,20}$/;
const HOME_PHONE_PATTERN = /^\+?\d{7,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormState {
  workflow_id: string;
  source: string;
  call_uuid: string;
  caller_number: string;
  previous_report_ids: string[];
  linked_incident_number: string;
  classification_id: string;
  // The branch, or the city of an older report.
  location_id: string;
  concerned_authority_id: string;
  cooperation_status: "" | "cooperative" | "uncooperative";
  reporter_name: string;
  reporter_nationality: string;
  reporter_national_id: string;
  reporter_phone: string;
  reporter_address: string;
  reporter_work_address: string;
  reporter_home_phone: string;
  reporter_email: string;
  reporter_gender: string;
  content: string;
  notes: string;
  street: string;
  additional_location_details: string;
  report_region: string;
  report_city: string;
  report_address: string;
  latitude?: number;
  longitude?: number;
  description: string;
  comment: string;
  caller_identity_text: string;
  assignee_id: string;
  department_id: string;
  due_date: string;
}

function NazahaIncidentForm({
  incidentId,
  draftId,
}: {
  incidentId?: string;
  // A saved draft opened from My Drafts ("Continue"); it is a create, not an edit.
  draftId?: string;
}) {
  const isEdit = Boolean(incidentId);
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const routerLocation = useLocation();
  const user = useAuthStore((state) => state.user);
  const softphone = useSoftphoneStore();
  // Call prefill applies to a new report only.
  const incomingCallNumber = isEdit ? "" : softphone.incomingCallNumber;
  const incomingCallName = isEdit ? "" : softphone.incomingCallName;

  // Opened from a call: the caller number comes from the call.
  const ctiPrefill = isEdit
    ? undefined
    : (routerLocation.state as any)?.ctiPrefill;
  const callNumber: string =
    ctiPrefill?.reporter_phone || incomingCallNumber || "";

  const mapPrefill = isEdit
    ? undefined
    : (routerLocation.state as any)?.mapPrefill;
  const [form, setForm] = useState<FormState>(() => ({
    latitude: Number.isFinite(mapPrefill?.latitude)
      ? mapPrefill.latitude
      : undefined,
    longitude: Number.isFinite(mapPrefill?.longitude)
      ? mapPrefill.longitude
      : undefined,
    workflow_id: "",
    source: ctiPrefill?.source || "web",
    call_uuid: ctiPrefill?.call_uuid || "",
    caller_number: callNumber,
    previous_report_ids: [],
    linked_incident_number: "",
    classification_id: "",
    location_id: "",
    concerned_authority_id: "",
    cooperation_status: "",
    reporter_name: ctiPrefill?.reporter_name || incomingCallName || "",
    reporter_nationality: "",
    reporter_national_id: "",
    reporter_phone: "",
    reporter_address: "",
    reporter_work_address: "",
    reporter_home_phone: "",
    reporter_email: "",
    reporter_gender: "",
    content: "",
    notes: "",
    street: "",
    additional_location_details: "",
    report_region: "",
    report_city: "",
    report_address: "",
    description: "",
    comment: "",
    caller_identity_text: "",
    assignee_id: "",
    department_id: "",
    due_date: "",
  }));

  // A call that arrives while the form is open fills the caller number.
  useEffect(() => {
    if (!incomingCallNumber) return;
    setForm((prev) => ({
      ...prev,
      caller_number: incomingCallNumber,
      reporter_name: incomingCallName || prev.reporter_name,
    }));
  }, [incomingCallNumber, incomingCallName]);
  const [lookupValues, setLookupValues] = useState<Record<string, any>>({});
  const [attachments, setAttachments] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [isAutoMatched, setIsAutoMatched] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [coordinateError, setCoordinateError] = useState<string | undefined>();
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [reportTime] = useState(() => new Date());

  const attachmentPolicy = useAttachmentPolicy("internal");
  const imageValidation = useImageValidation();

  const setField = <K extends keyof FormState>(
    field: K,
    value: FormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: workflowsData } = useQuery({
    queryKey: ["admin", "workflows", "active"],
    queryFn: () => workflowApi.list(true),
  });
  const { data: classificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree", "incident"],
    queryFn: async () => {
      const [incidentRes, allRes] = await Promise.all([
        classificationApi.getTree("incident"),
        classificationApi.getTree("all"),
      ]);
      const combined = [...(incidentRes.data || []), ...(allRes.data || [])];
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((c) => c.id === item.id),
      );
      return { success: true, data: unique };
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
  const { data: authoritiesData } = useQuery({
    queryKey: ["lookups", CONCERNED_AUTHORITY_CATEGORY],
    queryFn: () => lookupApi.getValuesByCode(CONCERNED_AUTHORITY_CATEGORY),
  });
  const { data: nationalitiesData } = useQuery({
    queryKey: ["lookups", NATIONALITY_CATEGORY],
    queryFn: () => lookupApi.getValuesByCode(NATIONALITY_CATEGORY),
  });

  // ── Edit mode ─────────────────────────────────────────────────────────────
  const { data: incidentData } = useQuery({
    queryKey: ["incident", incidentId],
    queryFn: () => incidentApi.getById(incidentId!),
    enabled: isEdit,
  });
  const incident = incidentData?.data;
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canReveal =
    isSuperAdmin || hasPermission(PERMISSIONS.INCIDENTS_REVEAL_REPORTER);
  // A hidden reporter can be edited only after a reveal.
  const [reporterUnlocked, setReporterUnlocked] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const reporterLocked =
    isEdit && !!incident?.reporter_hidden && !reporterUnlocked;
  const [existingAttachments, setExistingAttachments] = useState<
    IncidentAttachment[]
  >([]);
  const [deletedAttachmentIds, setDeletedAttachmentIds] = useState<string[]>(
    [],
  );
  // Values as loaded, to send only what the user changed.
  const initialReporterRef = useRef<Record<string, string>>({});
  const initialPreviousRef = useRef<string[]>([]);
  const loadedRef = useRef(false);

  const workflows: Workflow[] = useMemo(
    () =>
      (workflowsData?.data || []).filter(
        (w) =>
          w.is_active &&
          (w.record_type === "incident" ||
            w.record_type === "both" ||
            w.record_type === "all"),
      ),
    [workflowsData?.data],
  );
  const classifications = useMemo(
    () =>
      user?.is_super_admin
        ? classificationsData?.data || []
        : filterTreeByAccess<Classification>(
            classificationsData?.data || [],
            new Set((user?.classifications || []).map((c) => c.id)),
          ),
    [classificationsData?.data, user],
  );
  const locations = useMemo(
    () =>
      user?.is_super_admin
        ? locationsData?.data || []
        : filterTreeByAccess<Location>(
            locationsData?.data || [],
            new Set((user?.locations || []).map((l) => l.id)),
          ),
    [locationsData?.data, user],
  );

  // ── Workflow form config ──────────────────────────────────────────────────
  const selectedWorkflow = workflows.find((w) => w.id === form.workflow_id);
  const requiredFields = (selectedWorkflow?.required_fields || []) as string[];
  const optionalFields = (selectedWorkflow?.optional_fields || []) as string[];
  const isRequired = (field: string) => requiredFields.includes(field);
  const isShown = (field: string) =>
    requiredFields.includes(field) || optionalFields.includes(field);
  // A report opened from a call always shows the caller number.
  const callOriginated = Boolean(ctiPrefill) || Boolean(incomingCallNumber);
  const showCallerNumber = isShown("reporter_phone") || callOriginated;
  const showReporterName = isShown("reporter_name");
  const showReporterPhone = isShown("reporter_mobile");
  const reporterFields = [
    "reporter_name",
    "reporter_nationality",
    "reporter_national_id",
    "reporter_mobile",
    "reporter_address",
    "reporter_work_address",
    "reporter_home_phone",
    "reporter_email",
    "reporter_gender",
  ];

  const lookupCategories = useMemo(
    () =>
      (lookupCategoriesData?.data || []).filter(
        (cat) =>
          cat.add_to_incident_form &&
          !NAZAHA_LOOKUP_CATEGORIES.includes(cat.code) &&
          isShown(`lookup:${cat.code}`),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lookupCategoriesData?.data, selectedWorkflow],
  );
  // Priority is shown in the Processing section, the other lookups at the bottom.
  const priorityLookup = lookupCategories.find((c) => c.code === "PRIORITY");
  const otherLookupCategories = lookupCategories.filter(
    (c) => c.code !== "PRIORITY",
  );

  // Workflows that fit the selected classification and location (all when none fit).
  const filteredWorkflows = useMemo(() => {
    if (!form.classification_id && !form.location_id) return workflows;
    const locationMatters =
      (window.APP_CONFIG?.DISABLE_AUTO_LOCATION_RETRIEVAL ??
        import.meta.env.VITE_DISABLE_AUTO_LOCATION_RETRIEVAL) !== "false";
    const matching = workflows.filter((w) => {
      const classificationMatch =
        !w.classifications?.length ||
        (!!form.classification_id &&
          w.classifications.some((c) => c.id === form.classification_id));
      const locationMatch =
        !w.locations?.length ||
        (!!form.location_id &&
          w.locations.some((l) => l.id === form.location_id));
      return classificationMatch && (!locationMatters || locationMatch);
    });
    return matching.length ? matching : workflows;
  }, [workflows, form.classification_id, form.location_id]);

  // Replace a selected workflow that no longer fits.
  useEffect(() => {
    if (isEdit || !form.workflow_id || !filteredWorkflows.length) return;
    if (!filteredWorkflows.some((w) => w.id === form.workflow_id)) {
      const replacement =
        filteredWorkflows.find((w) => w.is_default) || filteredWorkflows[0];
      setForm((prev) => ({ ...prev, workflow_id: replacement.id }));
      setIsAutoMatched(true);
    }
  }, [isEdit, filteredWorkflows, form.workflow_id]);

  // The selected priority is also used for matching.
  const priorityCategory = (lookupCategoriesData?.data || []).find(
    (c) => c.code === "PRIORITY",
  );
  const priorityValue = priorityCategory
    ? priorityCategory.values?.find(
        (v) => v.id === lookupValues[priorityCategory.id],
      )
    : undefined;

  // Auto-select the matched workflow, else the default, else the only one.
  useEffect(() => {
    if (isEdit || !workflows.length) return; // the workflow is fixed once created
    let cancelled = false;
    const pickFallback = () => {
      if (form.workflow_id && !isAutoMatched) return;
      const fallback =
        filteredWorkflows.find((w) => w.is_default) ||
        (filteredWorkflows.length === 1 ? filteredWorkflows[0] : undefined);
      if (fallback && fallback.id !== form.workflow_id) {
        setForm((prev) => ({ ...prev, workflow_id: fallback.id }));
        setIsAutoMatched(true);
      }
    };
    workflowApi
      .matchWorkflow({
        classification_id: form.classification_id || undefined,
        location_id: form.location_id || undefined,
        source: form.source || undefined,
        priority: priorityValue?.sort_order,
        record_type: "incident",
      })
      .then((res) => {
        if (cancelled) return;
        const matched = workflows.find((w) => w.id === res.data?.workflow_id);
        if (matched && (!form.workflow_id || isAutoMatched)) {
          setForm((prev) => ({ ...prev, workflow_id: matched.id }));
          setIsAutoMatched(true);
        } else if (!matched) {
          pickFallback();
        }
      })
      .catch(() => !cancelled && pickFallback());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflows, form.classification_id, form.location_id, priorityValue?.id]);

  // ── Assignment ────────────────────────────────────────────────────────────
  const { data: initialStateData } = useQuery({
    queryKey: ["admin", "workflows", form.workflow_id, "initial-state"],
    queryFn: () => workflowApi.getInitialState(form.workflow_id),
    enabled: !!form.workflow_id,
  });
  const initialState = initialStateData?.data;
  const assignmentMode: "none" | "auto" | "manual" | "specific" = isEdit
    ? "none"
    : initialState?.assign_user_id
      ? "specific"
      : initialState?.auto_match_user
        ? "auto"
        : initialState?.manual_select_user
          ? "manual"
          : "none";
  const { data: matchingUsersData } = useQuery({
    queryKey: [
      "admin",
      "workflows",
      form.workflow_id,
      "initial-state",
      "matching-users",
      form.classification_id,
      form.location_id,
      form.department_id,
    ],
    queryFn: () =>
      workflowApi.getInitialStateMatchingUsers(form.workflow_id, {
        classification_id: form.classification_id || undefined,
        location_id: form.location_id || undefined,
        department_id: form.department_id || undefined,
      }),
    enabled: !!form.workflow_id && assignmentMode === "manual",
  });
  const showAssigneeFallback =
    !isEdit && assignmentMode === "none" && isShown("assignee_id");
  const { data: usersData } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => userApi.list(1, 100),
    enabled: showAssigneeFallback,
  });
  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "all", "", ""],
    queryFn: () => departmentApi.list(),
    enabled: isEdit || isShown("department_id"),
  });

  // Edit: assignee options work like the generic edit page.
  const isAssigneeLocked =
    isEdit && !!incident?.current_state?.lock_assignee && !!incident?.assignee;
  const { data: editUsersData } = useQuery({
    queryKey: ["admin", "users", "assignment", incidentId],
    queryFn: () =>
      userApi.list(
        1,
        100,
        "",
        incident?.current_state?.assignment_roles?.map((r) => r.id) || [],
        [],
        incident?.location?.id ? [incident.location.id] : [],
        incident?.classification?.id ? [incident.classification.id] : [],
      ),
    enabled: isEdit && !!incident,
  });
  const assigneeOptions = useMemo(() => {
    const users: User[] = [...(editUsersData?.data || [])];
    // Keep the current assignee even if the filter does not return them.
    if (
      incident?.assignee &&
      !users.some((u) => u.id === incident.assignee!.id)
    ) {
      users.push(incident.assignee);
    }
    const options = users
      .map((u) => {
        const status = (u.call_status || "").toLowerCase();
        return {
          value: u.id,
          label: getUserLabel(u),
          status,
          order: statusOrder[status] ?? 99,
          avatar: getAvatarName(getUserLabel(u)),
        };
      })
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    return [
      {
        value: "",
        label: t("incidents.unassigned"),
        status: "offline",
        order: -1,
        avatar: getAvatarName(t("incidents.unassigned")),
      },
      ...options,
    ];
  }, [editUsersData?.data, incident?.assignee, t]);

  // ── Link to previous report ───────────────────────────────────────────────
  // The number is checked (debounced): it must exist and not be this report.
  const linkedNumber = form.linked_incident_number.trim();
  const [debouncedLinked, setDebouncedLinked] = useState(linkedNumber);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedLinked(linkedNumber), 500);
    return () => clearTimeout(timer);
  }, [linkedNumber]);
  const {
    data: linkedData,
    error: linkedLookupError,
    isFetching: linkedFetching,
  } = useQuery({
    queryKey: ["incident-by-number", debouncedLinked],
    queryFn: () => incidentApi.getById(encodeURIComponent(debouncedLinked)),
    enabled: !!debouncedLinked && isShown("linked_incident_number"),
    retry: false,
    staleTime: 60_000,
  });
  const checkingLinked =
    !!linkedNumber && (linkedNumber !== debouncedLinked || linkedFetching);
  const linkedStatus = (linkedLookupError as any)?.response?.status;
  const linkedReport = linkedData?.data;
  let linkedIssue: string | undefined;
  if (linkedNumber && !checkingLinked) {
    if (linkedStatus === 404) linkedIssue = t("nazaha.linkedReportNotFound");
    else if (
      linkedReport &&
      isEdit &&
      (linkedReport.id === incidentId ||
        linkedReport.incident_number === incident?.incident_number)
    )
      linkedIssue = t("nazaha.linkedReportSelf");
  }
  // A 403 means the report exists; other errors are left to the backend.

  // ── Previous reports of the caller ────────────────────────────────────────
  const [debouncedCaller, setDebouncedCaller] = useState(form.caller_number);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedCaller(form.caller_number), 400);
    return () => clearTimeout(timer);
  }, [form.caller_number]);
  const callerNumberValid = CALLER_NUMBER_PATTERN.test(debouncedCaller);
  const normalizedCaller = debouncedCaller;
  const { data: previousData, isFetching: loadingPrevious } = useQuery({
    queryKey: ["nazaha", "previous-reports", normalizedCaller],
    queryFn: () => nazahaApi.listPreviousReports(normalizedCaller),
    enabled: callerNumberValid,
  });
  const previousReports = useMemo(
    () =>
      callerNumberValid
        ? (previousData?.data || []).filter((r) => r.id !== incidentId)
        : [],
    [callerNumberValid, previousData?.data, incidentId],
  );
  // Drop selections that aren't the caller's (reports already linked are kept).
  useEffect(() => {
    if (callerNumberValid && !previousData) return;
    setForm((prev) => {
      const kept = prev.previous_report_ids.filter(
        (id) =>
          initialPreviousRef.current.includes(id) ||
          previousReports.some((r) => r.id === id),
      );
      return kept.length === prev.previous_report_ids.length
        ? prev
        : { ...prev, previous_report_ids: kept };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previousReports]);

  // ── Location and city ─────────────────────────────────────────────────────
  const locationPath = useMemo(
    () =>
      form.location_id ? findPath<Location>(locations, form.location_id) : [],
    [locations, form.location_id],
  );
  const selectedLocation = locationPath[locationPath.length - 1];
  const branchOptions = useMemo(() => parentLocations(locations), [locations]);
  // The branch a location belongs to: itself when it is listed, else its parent.
  const branchOf = (id: string) => {
    const path = findPath<Location>(locations, id);
    const node = path[path.length - 1];
    if (!node || path.length === 1 || node.children?.length) return id;
    return path[path.length - 2].id;
  };
  const branchId = form.location_id ? branchOf(form.location_id) : "";
  // Older reports may be saved on a city under the branch.
  const cityNode =
    form.location_id && form.location_id !== branchId
      ? selectedLocation
      : undefined;

  const selectedClassification = useMemo(
    () =>
      form.classification_id
        ? findPath<Classification>(
            classifications,
            form.classification_id,
          ).pop()
        : undefined,
    [classifications, form.classification_id],
  );
  const generatedTitle = generateRecordTitle({
    classification: selectedClassification,
    location: selectedLocation,
    city: cityNode?.name,
  });

  // ── Attachments ───────────────────────────────────────────────────────────
  const maxSizeMB = attachmentPolicy.maxSizeMB;
  const isOversized = (file: File) => file.size > maxSizeMB * 1024 * 1024;
  const addAttachments = async (files: File[]) => {
    // Count files already saved on the draft toward the limit.
    const accepted = await attachmentPolicy.filterFiles(
      files,
      attachments.length + draftAttachmentCountRef.current,
    );
    attachmentPolicy.logRejectedAttachments(files, accepted, incidentId);
    const { valid } = await imageValidation.validate(accepted);
    setAttachments((prev) => [...prev, ...valid]);
    setIsDirty(true);
    setErrors((prev) => ({ ...prev, attachments: "" }));
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const requiredMsg = (label: string) => t("nazaha.required", { field: label });

  const phoneError = (value: string) => {
    const issue = getPhoneNumberCountryIssue(value);
    if (!issue) return "";
    if (issue.type === "unsupportedCode") {
      return t(
        "incidents.phoneUnsupportedCountryCode",
        "This country code is not supported. Select a country from the list",
      );
    }
    return t("incidents.phoneInvalidForCountry", {
      defaultValue:
        "Enter a valid {{country}} number, e.g. +{{dialCode}} {{example}}",
      country: getPhoneCountryName(issue.country, i18n.language),
      dialCode: issue.country.dialCode,
      example: issue.country.example,
    });
  };

  // Stored draft attachments; a ref because the draft hook is created later.
  const draftAttachmentCountRef = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  // Runs every check; `checks` lets a draft separate missing values (allowed)
  // from format errors (not allowed) and count "x of y".
  const collectValidation = () => {
    const e: Record<string, string> = {};
    const checks: RequiredCheck[] = [];
    // Records a required rule and sets its error when unmet.
    const requireField = (
      key: string,
      label: string,
      filled: boolean,
      message = requiredMsg(label),
      counted = true,
    ) => {
      checks.push({ key, label, filled, counted });
      if (!filled) e[key] = message;
    };
    const need = (key: keyof FormState, label: string) => {
      const value = form[key];
      requireField(
        key,
        label,
        typeof value === "string" ? !!value.trim() : !!value,
      );
    };

    requireField(
      "workflow_id",
      t("incidents.workflow", "Workflow"),
      !!form.workflow_id,
      t("incidents.workflowRequired"),
    );
    requireField(
      "title",
      t("incidents.incidentTitle"),
      !!generatedTitle.trim(),
      t("incidents.titleRequired"),
      false,
    );

    // Always required
    need("classification_id", t("nazaha.classification"));
    need("location_id", t("nazaha.processingBranch"));
    // Nazaha fields the workflow can require: [form field, label, workflow field]
    const nazahaRequired: [keyof FormState, string, string?][] = [
      ["caller_number", t("nazaha.callerNumber"), "reporter_phone"],
      ["previous_report_ids", t("nazaha.previousReports")],
      ["linked_incident_number", t("nazaha.linkedReport")],
      ["concerned_authority_id", t("nazaha.concernedAuthority")],
      ["reporter_nationality", t("nazaha.nationality")],
      ["reporter_national_id", t("nazaha.nationalId")],
      ["reporter_address", t("nazaha.reporterAddress")],
      ["reporter_work_address", t("nazaha.workAddress")],
      ["reporter_home_phone", t("nazaha.homePhone")],
      ["reporter_gender", t("nazaha.gender")],
      ["content", t("nazaha.content")],
      ["notes", t("nazaha.notes")],
      ["street", t("nazaha.street")],
      ["additional_location_details", t("nazaha.additionalLocationDetails")],
      ["report_region", t("nazaha.reportRegion")],
      ["report_city", t("nazaha.reportCity")],
      ["report_address", t("nazaha.reportAddress")],
    ];
    for (const [field, label, workflowField = field] of nazahaRequired) {
      if (reporterLocked && field.startsWith("reporter_")) continue;
      const value = form[field];
      const empty = Array.isArray(value)
        ? value.length === 0
        : !String(value ?? "").trim();
      if (isRequired(workflowField)) requireField(field, label, !empty);
    }

    // Workflow-configured
    if (isRequired("reporter_name") && !reporterLocked)
      need("reporter_name", t("nazaha.reporterName"));
    if (isRequired("reporter_mobile") && !reporterLocked)
      need("reporter_phone", t("nazaha.mobile"));
    if (isRequired("reporter_email") && !reporterLocked)
      need("reporter_email", t("nazaha.email"));
    if (isRequired("cooperation_status"))
      need("cooperation_status", t("nazaha.cooperation"));
    if (isRequired("caller_identity_text"))
      need(
        "caller_identity_text",
        t("incidents.callerIdentity", "Caller Identity"),
      );
    if (isRequired("description"))
      need("description", t("incidents.description"));
    // The comment is a creation comment, so edit has none (as in the generic edit page).
    if (!isEdit && isRequired("comment"))
      need("comment", t("incidents.comment"));
    if (isRequired("department_id"))
      need("department_id", t("incidents.department"));
    if (isRequired("due_date")) need("due_date", t("incidents.dueDate"));
    if (isRequired("geolocation"))
      requireField(
        "geolocation",
        t("nazaha.map"),
        form.latitude !== undefined && form.longitude !== undefined,
      );
    if (isRequired("attachments"))
      requireField(
        "attachments",
        t("nazaha.attachments"),
        attachments.length +
          existingAttachments.length +
          draftAttachmentCountRef.current >
          0,
      );
    if (
      assignmentMode === "manual" ||
      (showAssigneeFallback && isRequired("assignee_id"))
    )
      requireField("assignee_id", t("incidents.assignee"), !!form.assignee_id);
    for (const category of lookupCategories) {
      const key = `lookup:${category.code}`;
      const value = lookupValues[category.id];
      const empty = !value || (Array.isArray(value) && value.length === 0);
      if (isRequired(key))
        requireField(
          key,
          (i18n.language === "ar" && category.name_ar) || category.name,
          !empty,
        );
    }

    // Formats
    if (form.caller_number && !CALLER_NUMBER_PATTERN.test(form.caller_number))
      e.caller_number = t("nazaha.callerNumberInvalid");
    if (
      form.reporter_home_phone &&
      !HOME_PHONE_PATTERN.test(form.reporter_home_phone)
    )
      e.reporter_home_phone = t("nazaha.homePhoneInvalid");
    if (
      form.reporter_national_id &&
      !NATIONAL_ID_PATTERN.test(form.reporter_national_id)
    )
      e.reporter_national_id = t("nazaha.nationalIdInvalid");
    if (form.reporter_phone && phoneError(form.reporter_phone))
      e.reporter_phone = phoneError(form.reporter_phone);
    if (isShown("linked_incident_number") && linkedNumber) {
      if (checkingLinked)
        e.linked_incident_number = t("nazaha.checkingLinkedReport");
      else if (linkedIssue) e.linked_incident_number = linkedIssue;
    }
    if (form.reporter_email && !EMAIL_PATTERN.test(form.reporter_email))
      e.reporter_email = t("nazaha.emailInvalid");
    if (form.content.length > INCIDENT_CONTENT_MAX_LENGTH)
      e.content = t("nazaha.contentTooLong", {
        max: INCIDENT_CONTENT_MAX_LENGTH,
      });
    if (
      ENABLE_GIS === "true" &&
      form.latitude !== undefined &&
      !gisData?.isInsideBoundary
    )
      e.geolocation = t("incidents.gisError");
    if (coordinateError) e.geolocation = coordinateError;
    if (attachments.some(isOversized))
      e.attachments = t("incidents.attachmentTooLarge", {
        name: attachments.find(isOversized)?.name,
        max: maxSizeMB,
      });

    return { errors: e, checks };
  };

  const validate = (): boolean => {
    const { errors: e } = collectValidation();
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: async (data: IncidentCreateRequest) => {
      const response = await incidentApi.create(data);
      if (response.data && attachments.length > 0) {
        await Promise.all(
          attachments.map((file) =>
            incidentApi.uploadAttachment(response.data!.id, file),
          ),
        );
      }
      return response;
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      if (response.data) {
        toast.success(
          t("nazaha.createdWithNumber", {
            number: response.data.incident_number,
          }),
        );
        draftCtl.afterCreate(`/incidents/${response.data.id}`);
      } else {
        draftCtl.afterCreate("/incidents");
      }
    },
    onError: (error: any) => showSaveError(error),
  });

  const updateMutation = useMutation({
    mutationFn: async (data: IncidentUpdateRequest) => {
      const response = await incidentApi.update(incidentId!, data);
      await Promise.all(
        deletedAttachmentIds.map((attId) =>
          incidentApi.deleteAttachment(incidentId!, attId),
        ),
      );
      await Promise.all(
        attachments.map((file) =>
          incidentApi.uploadAttachment(incidentId!, file),
        ),
      );
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      queryClient.invalidateQueries({ queryKey: ["incident", incidentId] });
      toast.success(
        t("nazaha.updatedWithNumber", { number: incident?.incident_number }),
      );
      navigate(`/incidents/${incidentId}`);
    },
    onError: (error: any) => showSaveError(error),
  });

  // Map backend field errors (e.g. ReporterNationalID) to form fields.
  function showSaveError(error: any) {
    {
      const fieldErrors: Record<string, string> = {};
      const backendErrors = error.response?.data?.errors;
      if (backendErrors && typeof backendErrors === "object") {
        for (const [key, msg] of Object.entries(backendErrors)) {
          const field = key
            .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
            .toLowerCase();
          // The nationality input is "reporter_nationality" in the form.
          fieldErrors[
            field === "reporter_nationality_id" ? "reporter_nationality" : field
          ] = String(msg);
        }
      }
      const message =
        error.response?.data?.message ||
        error.response?.data?.error ||
        (Object.keys(fieldErrors).length
          ? t("nazaha.fixErrors")
          : error.message);
      setErrors((prev) => ({ ...prev, ...fieldErrors, submit: message }));
    }
  }

  // Lookup values as the request sends them.
  const buildLookupPayload = () => {
    // Edit sends all the incident's lookup values, since the backend replaces the set.
    const lookupIds: string[] = [];
    const customLookupFields: Record<string, any> = {};
    const lookupCategoriesToSend = isEdit
      ? (lookupCategoriesData?.data || []).filter(
          (cat) =>
            cat.add_to_incident_form &&
            !NAZAHA_LOOKUP_CATEGORIES.includes(cat.code),
        )
      : lookupCategories;
    for (const category of lookupCategoriesToSend) {
      const value = lookupValues[category.id];
      if (!value) continue;
      const fieldType = category.field_type || "select";
      if (fieldType === "select" || fieldType === "multiselect") {
        lookupIds.push(
          ...(Array.isArray(value) ? value.filter(Boolean) : [value]),
        );
      } else {
        customLookupFields[`lookup:${category.code}`] = {
          value,
          field_type: fieldType,
          category_id: category.id,
        };
      }
    }

    return { lookupIds, customLookupFields };
  };

  // The create request; also what a draft stores.
  const buildCreateData = (): IncidentCreateRequest => {
    const { lookupIds, customLookupFields } = buildLookupPayload();
    const opt = (value: string) => value.trim() || undefined;
    return {
      title: generatedTitle,
      workflow_id: form.workflow_id,
      source: form.source,
      caller_number: opt(form.caller_number),
      call_uuid: opt(form.call_uuid),
      previous_report_ids: form.previous_report_ids,
      linked_incident_number: opt(form.linked_incident_number),
      classification_id: form.classification_id,
      location_id: form.location_id,
      concerned_authority_id: opt(form.concerned_authority_id),
      cooperation_status: form.cooperation_status || undefined,
      reporter_name: opt(form.reporter_name),
      reporter_nationality_id: opt(form.reporter_nationality),
      reporter_national_id: form.reporter_national_id.trim(),
      reporter_phone: opt(normalizePhoneNumber(form.reporter_phone)),
      reporter_address: form.reporter_address.trim(),
      reporter_work_address: opt(form.reporter_work_address),
      reporter_home_phone: opt(form.reporter_home_phone),
      reporter_email: opt(form.reporter_email),
      reporter_gender: form.reporter_gender,
      content: form.content.trim(),
      notes: opt(form.notes),
      city: cityNode?.name,
      latitude: form.latitude,
      longitude: form.longitude,
      street: opt(form.street),
      additional_location_details: opt(form.additional_location_details),
      report_region: opt(form.report_region),
      report_city: opt(form.report_city),
      report_address: opt(form.report_address),
      description: opt(form.description),
      comment: opt(form.comment),
      caller_identity_text: opt(form.caller_identity_text),
      assignee_id: opt(form.assignee_id),
      department_id: opt(form.department_id),
      due_date: form.due_date
        ? new Date(form.due_date).toISOString()
        : undefined,
      lookup_value_ids: lookupIds.length ? lookupIds : undefined,
      custom_lookup_fields: Object.keys(customLookupFields).length
        ? customLookupFields
        : undefined,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      const { errors: allErrors, checks } = collectValidation();
      const { missing } = draftValidation(allErrors, checks).completion;
      toast.error(
        draftCtl.isDraft && missing.length
          ? missingFieldsMessage(t, missing)
          : t("nazaha.fixErrors"),
      );
      return;
    }

    if (isEdit && incident) {
      const { lookupIds, customLookupFields } = buildLookupPayload();
      // Send only the fields this workflow shows.
      const shown = <T,>(field: string, value: T) =>
        isShown(field) ? value : undefined;
      const data: IncidentUpdateRequest = {
        version: incident.version,
        title: generatedTitle,
        classification_id: form.classification_id,
        location_id: form.location_id,
        latitude: form.latitude,
        longitude: form.longitude,
        city: cityNode?.name,
        description: shown("description", form.description.trim()),
        caller_identity_text: shown(
          "caller_identity_text",
          form.caller_identity_text.trim(),
        ),
        cooperation_status: shown(
          "cooperation_status",
          form.cooperation_status,
        ),
        // Empty assignment means "not changed".
        assignee_id: isAssigneeLocked
          ? undefined
          : form.assignee_id || undefined,
        department_id: form.department_id || undefined,
        due_date: form.due_date
          ? new Date(form.due_date).toISOString()
          : undefined,
        lookup_value_ids: lookupIds.length ? lookupIds : undefined,
        custom_lookup_fields: Object.keys(customLookupFields).length
          ? customLookupFields
          : undefined,
        caller_number: shown("reporter_phone", form.caller_number.trim()),
        linked_incident_number: shown(
          "linked_incident_number",
          form.linked_incident_number.trim(),
        ),
        concerned_authority_id: shown(
          "concerned_authority_id",
          form.concerned_authority_id,
        ),
        content: shown("content", form.content.trim()),
        notes: shown("notes", form.notes.trim()),
        street: shown("street", form.street.trim()),
        additional_location_details: shown(
          "additional_location_details",
          form.additional_location_details.trim(),
        ),
        report_region: shown("report_region", form.report_region.trim()),
        report_city: shown("report_city", form.report_city.trim()),
        report_address: shown("report_address", form.report_address.trim()),
      };
      const previousChanged =
        [...form.previous_report_ids].sort().join() !==
        [...initialPreviousRef.current].sort().join();
      if (isShown("previous_report_ids") && previousChanged) {
        data.previous_report_ids = form.previous_report_ids;
      }
      // Reporter fields: only when visible and changed.
      if (!reporterLocked) {
        const reporterValues: Record<string, string> = {
          reporter_name: form.reporter_name.trim(),
          reporter_phone: normalizePhoneNumber(form.reporter_phone),
          reporter_email: form.reporter_email.trim(),
          reporter_national_id: form.reporter_national_id.trim(),
          reporter_nationality: form.reporter_nationality,
          reporter_gender: form.reporter_gender,
          reporter_address: form.reporter_address.trim(),
          reporter_work_address: form.reporter_work_address.trim(),
          reporter_home_phone: form.reporter_home_phone.trim(),
        };
        for (const [field, value] of Object.entries(reporterValues)) {
          // The mobile's workflow field is "reporter_mobile".
          const workflowField =
            field === "reporter_phone" ? "reporter_mobile" : field;
          if (
            isShown(workflowField) &&
            value &&
            value !== initialReporterRef.current[field]
          ) {
            // Nationality is sent as the lookup value id.
            const requestField =
              field === "reporter_nationality"
                ? "reporter_nationality_id"
                : field;
            (data as any)[requestField] = value;
          }
        }
      }
      updateMutation.mutate(data);
      return;
    }

    const data = buildCreateData();
    // Publishing a draft: same create, plus the draft id.
    if (draftCtl.draft) data.draft_id = draftCtl.draft.id;
    createMutation.mutate(data);
  };

  // ── Options ───────────────────────────────────────────────────────────────
  const isArabic = i18n.language === "ar";
  // Keep the contact's saved nationality even if it was removed from the list.
  const savedNationality = incident?.reporter?.nationality;
  const nationalityOptions = [
    ...(nationalitiesData?.data || []),
    ...(savedNationality &&
    !nationalitiesData?.data?.some((v) => v.id === savedNationality.id)
      ? [savedNationality]
      : []),
  ].map((v) => ({ value: v.id, label: (isArabic && v.name_ar) || v.name }));
  const workflowOptions = [
    { value: "", label: t("incidents.selectWorkflow") },
    // Edit keeps the incident's own workflow in the (disabled) list.
    ...(isEdit ? workflows : filteredWorkflows).map((w) => {
      const name = (isArabic && w.name_ar) || w.name;
      return {
        value: w.id,
        label: w.is_default
          ? `${name} (${t("common.default", "Default")})`
          : name,
      };
    }),
  ];
  const reportedAt = incident ? new Date(incident.created_at) : reportTime;
  const previousReportOptions = [
    ...previousReports.map((r) => ({
      value: r.id,
      label: [
        r.incident_number,
        showDate(
          new Date(r.created_at).toLocaleDateString(undefined, {
            calendar: "gregory",
          }),
          r.created_at,
        ),
        (isArabic && r.classification_name_ar) || r.classification_name,
        (isArabic && r.status_name_ar) || r.status_name,
      ]
        .filter(Boolean)
        .join(" · "),
    })),
    // Edit: keep reports already linked selectable.
    ...(incident?.previous_reports || [])
      .filter((ref) => !previousReports.some((r) => r.id === ref.id))
      .map((ref) => ({ value: ref.id, label: ref.incident_number })),
  ];
  const previousReportsHint = !callerNumberValid
    ? t("nazaha.previousReportsEnterCaller")
    : loadingPrevious
      ? t("nazaha.loadingPreviousReports")
      : previousReportOptions.length === 0
        ? t("nazaha.noPreviousReports")
        : undefined;
  const mapValue: LocationData | undefined =
    form.latitude !== undefined && form.longitude !== undefined
      ? { latitude: form.latitude, longitude: form.longitude }
      : undefined;

  // ── Location ⇄ map ────────────────────────────────────────────────────────
  // A map point selects the matching location; a selected location moves the map.
  // The last handled point is remembered so the two don't loop.
  const lastGeoKeyRef = useRef<string | null>(null);
  const selectingLocationRef = useRef<string | null>(null);
  const flatLocations = useMemo(() => flattenLocations(locations), [locations]);
  const [isMatchingLocation, setIsMatchingLocation] = useState(false);
  const [gisData, setGisData] = useState<any>(null);
  const ENABLE_GIS =
    window.APP_CONFIG?.ENABLE_GIS ?? import.meta.env.VITE_ENABLE_GIS;
  const autoMatchFromMap =
    (window.APP_CONFIG?.DISABLE_AUTO_LOCATION_RETRIEVAL ??
      import.meta.env.VITE_DISABLE_AUTO_LOCATION_RETRIEVAL) !== "true";

  // Picking a branch replaces any city of an older report.
  const onBranchSelect = (id: string) => {
    setForm((prev) => ({ ...prev, location_id: id }));
    setIsDirty(true);
    if (errors.location_id) setErrors((prev) => ({ ...prev, location_id: "" }));
    void moveMapToLocation(id);
  };

  const moveMapToLocation = async (id: string) => {
    selectingLocationRef.current = id;
    const node = flatLocations.find((l) => l.id === id);
    if (!node) return;
    // Use saved coordinates, else look up the full path, then the name.
    let point =
      node.latitude != null && node.longitude != null
        ? { lat: Number(node.latitude), lng: Number(node.longitude) }
        : null;
    if (!point) {
      const path = findPath<Location>(locations, id)
        .map((l) => l.name)
        .filter((name) => name && name !== DEFAULT_LOCATION_NAME)
        .reverse()
        .join(", ");
      point =
        (path && path !== node.name ? await geocodeByName(path) : null) ??
        (await geocodeByName(node.name));
    }
    // Ignore a slow lookup if another location was picked meanwhile.
    if (!point || selectingLocationRef.current !== id) return;
    lastGeoKeyRef.current = `${point.lat},${point.lng}`;
    setForm((prev) => ({ ...prev, latitude: point.lat, longitude: point.lng }));
  };

  // Finds the location for a map point, else "Default" (created when missing).
  const matchLocation = async (
    location: LocationData,
  ): Promise<string | undefined> => {
    const gisName =
      ENABLE_GIS === "true"
        ? location.gis?.street_fullname || location.gis?.municipality_name
        : location.city || location.address;
    const searchName = (gisName || "").toLowerCase().trim();
    const city = location.city?.toLowerCase().trim();
    const matched = searchName
      ? flatLocations.find((loc) => {
          if (loc.children?.length) return false;
          const name = loc.name.toLowerCase().trim();
          return (
            name === searchName ||
            loc.address?.toLowerCase().trim() === searchName ||
            (ENABLE_GIS !== "true" && !!city && name === city)
          );
        })
      : undefined;
    if (matched) {
      toast.info(
        t("incidents.locationAutoMatched", {
          name: matched.name,
          defaultValue: `Location "${matched.name}" auto-selected from master`,
        }),
      );
      return matched.id;
    }

    const existingDefault = flatLocations.find(
      (loc) =>
        !loc.parent_id &&
        loc.name.toLowerCase().trim() === DEFAULT_LOCATION_NAME.toLowerCase(),
    );
    if (existingDefault) {
      toast.info(
        t("incidents.locationDefaultMapped", {
          defaultValue:
            'No matching location found. Mapped to "Default" location.',
        }),
      );
      return existingDefault.id;
    }
    const res = await locationApi.create({
      name: DEFAULT_LOCATION_NAME,
      type: "default",
    });
    if (!res.data) return undefined;
    queryClient.invalidateQueries({ queryKey: ["admin", "locations", "tree"] });
    toast.info(
      t("incidents.locationDefaultCreated", {
        defaultValue:
          'No matching location found. Created and mapped to "Default" location.',
      }),
    );
    return res.data.id;
  };

  const onMapChange = async (location: LocationData | undefined) => {
    setIsDirty(true);
    if (errors.geolocation) setErrors((prev) => ({ ...prev, geolocation: "" }));
    if (!location) {
      lastGeoKeyRef.current = null;
      setForm((prev) => ({
        ...prev,
        latitude: undefined,
        longitude: undefined,
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      latitude: location.latitude,
      longitude: location.longitude,
    }));
    if (location.gis) setGisData(location.gis);

    const geoKey = `${location.latitude},${location.longitude}`;
    if (lastGeoKeyRef.current === geoKey) return; // echo of a point already handled
    lastGeoKeyRef.current = geoKey;
    if (!autoMatchFromMap) return;

    setIsMatchingLocation(true);
    try {
      const id = await matchLocation(location);
      if (id) {
        selectingLocationRef.current = id;
        setForm((prev) => ({ ...prev, location_id: branchOf(id) }));
        setErrors((prev) => ({ ...prev, location_id: "" }));
      }
    } catch {
      toast.error(
        t(
          "incidents.locationMatchError",
          "Failed to match or create location. Please select manually.",
        ),
      );
    } finally {
      setIsMatchingLocation(false);
    }
  };

  // Edit: fill the form once the incident has loaded.
  useEffect(() => {
    if (!isEdit || !incident || !lookupCategoriesData || loadedRef.current)
      return;
    loadedRef.current = true;
    // Older reports link the operator instead of a contact.
    const contact =
      !incident.reporter_hidden &&
      incident.reporter &&
      incident.reporter.id !== incident.created_by_id
        ? incident.reporter
        : undefined;
    const reporter = reporterFromContact(contact);
    initialReporterRef.current = reporter;
    initialPreviousRef.current = (incident.previous_reports || []).map(
      (r) => r.id,
    );
    setForm((prev) => ({
      ...prev,
      workflow_id: incident.workflow?.id || "",
      source: incident.source || "web",
      caller_number: incident.caller_number || "",
      previous_report_ids: initialPreviousRef.current,
      linked_incident_number: incident.linked_incident?.incident_number || "",
      classification_id: incident.classification?.id || "",
      location_id: incident.location?.id || "",
      concerned_authority_id: incident.concerned_authority?.id || "",
      cooperation_status: incident.cooperation_status || "",
      ...reporter,
      content: incident.content || "",
      notes: incident.notes || "",
      street: incident.street || "",
      additional_location_details: incident.additional_location_details || "",
      report_region: incident.report_region || "",
      report_city: incident.report_city || "",
      report_address: incident.report_address || "",
      latitude: incident.latitude ?? undefined,
      longitude: incident.longitude ?? undefined,
      description: incident.description || "",
      caller_identity_text: incident.caller_identity_text || "",
      assignee_id: incident.assignee?.id || "",
      department_id: incident.department?.id || "",
      due_date: incident.due_date ? toLocalInput(incident.due_date) : "",
    }));
    setDebouncedCaller(incident.caller_number || "");
    // Don't re-match the location from the loaded point.
    if (incident.latitude != null && incident.longitude != null) {
      lastGeoKeyRef.current = `${incident.latitude},${incident.longitude}`;
    }
    selectingLocationRef.current = incident.location?.id || null;
    setExistingAttachments(incident.attachments || []);
    const values: Record<string, any> = {};
    for (const v of incident.lookup_values || []) {
      if (!v.category_id) continue;
      const category = (lookupCategoriesData.data || []).find(
        (c) => c.id === v.category_id,
      );
      values[v.category_id] =
        category?.field_type === "multiselect"
          ? [...(values[v.category_id] || []), v.id]
          : v.id;
    }
    setLookupValues(values);
  }, [isEdit, incident, lookupCategoriesData]);

  // Edit: load a hidden reporter's details (logged).
  const revealReporter = async () => {
    setRevealing(true);
    try {
      const res = await nazahaApi.revealReporter(incidentId!);
      const d = res.data;
      if (d) {
        const reporter = {
          reporter_name: d.reporter_name || "",
          reporter_phone: d.reporter_phone || "",
          reporter_email: d.reporter_email || "",
          reporter_national_id: d.reporter_national_id || "",
          reporter_nationality: d.reporter_nationality?.id || "",
          reporter_gender: d.reporter_gender || "",
          reporter_address: d.reporter_address || "",
          reporter_work_address: d.reporter_work_address || "",
          reporter_home_phone: d.reporter_home_phone || "",
        };
        initialReporterRef.current = reporter;
        setForm((prev) => ({ ...prev, ...reporter }));
      }
      setReporterUnlocked(true);
    } catch {
      toast.error(t("nazaha.revealFailed"));
    } finally {
      setRevealing(false);
    }
  };

  // Drafts (create only)
  const [draftHydrated, setDraftHydrated] = useState(false);
  const draftCtl = useIncidentDraft({
    draftId,
    snapshot: () => {
      const { errors: allErrors, checks } = collectValidation();
      return {
        data: buildCreateData(),
        ...draftValidation(allErrors, checks),
      };
    },
    pendingFiles: attachments,
    onFilesUploaded: (uploaded) =>
      setAttachments((prev) => prev.filter((f) => !uploaded.includes(f))),
    // Edit never saves drafts; keep the hook idle there.
    ready:
      !isEdit &&
      !!workflowsData &&
      !!lookupCategoriesData &&
      (!draftId || draftHydrated),
    onSaveError: (error) => showSaveError(error),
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
    setForm((prev) => ({
      ...prev,
      workflow_id: data.workflow_id || "",
      source: data.source || "web",
      call_uuid: data.call_uuid || "",
      caller_number: data.caller_number || "",
      previous_report_ids: data.previous_report_ids || [],
      linked_incident_number: data.linked_incident_number || "",
      classification_id: data.classification_id || "",
      location_id: data.location_id || "",
      concerned_authority_id: data.concerned_authority_id || "",
      cooperation_status: data.cooperation_status || "",
      reporter_name: data.reporter_name || "",
      reporter_nationality: data.reporter_nationality_id || "",
      reporter_national_id: data.reporter_national_id || "",
      reporter_phone: data.reporter_phone || "",
      reporter_address: data.reporter_address || "",
      reporter_work_address: data.reporter_work_address || "",
      reporter_home_phone: data.reporter_home_phone || "",
      reporter_email: data.reporter_email || "",
      reporter_gender: data.reporter_gender || "",
      content: data.content || "",
      notes: data.notes || "",
      street: data.street || "",
      additional_location_details: data.additional_location_details || "",
      report_region: data.report_region || "",
      report_city: data.report_city || "",
      report_address: data.report_address || "",
      latitude: data.latitude ?? undefined,
      longitude: data.longitude ?? undefined,
      description: data.description || "",
      comment: data.comment || "",
      caller_identity_text: data.caller_identity_text || "",
      assignee_id: data.assignee_id || "",
      department_id: data.department_id || "",
      due_date: draftDueDateToInput(data.due_date),
    }));
    setDebouncedCaller(data.caller_number || "");
    // Keep the saved previous reports while the caller's list loads.
    initialPreviousRef.current = data.previous_report_ids || [];
    // Don't re-match the location from the saved point.
    if (data.latitude != null && data.longitude != null) {
      lastGeoKeyRef.current = `${data.latitude},${data.longitude}`;
    }
    selectingLocationRef.current = data.location_id || null;
    setLookupValues(
      lookupValuesFromDraft(
        lookupCategoriesData.data || [],
        data.lookup_value_ids,
        data.custom_lookup_fields,
      ),
    );
    setDraftHydrated(true);
  }, [draftId, draftHydrated, draftCtl.draft, lookupCategoriesData]);

  const handleSaveDraft = async () => {
    const saved = await draftCtl.saveDraft();
    if (!saved) return;
    setIsDirty(false);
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

  const leavePath = isEdit
    ? `/incidents/${incidentId}`
    : draftId
      ? MY_DRAFTS_PATH
      : "/incidents";
  const handleCancel = () => {
    // Create: offer Save as Draft. Edit: discard prompt.
    if (!isEdit) draftCtl.leaveTo(leavePath);
    else if (isDirty) setShowDiscard(true);
    else navigate(leavePath);
  };

  // Label with the required star, for controls without a `required` prop.
  const requiredLabel = (label: string, field: string) => (
    <>
      {label}
      {isRequired(field) && <span className="text-red-500 ms-1">*</span>}
    </>
  );

  const sectionTitle = (num: number, key: string) => (
    <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
      <span className="text-[hsl(var(--muted-foreground))]">{num}</span>
      {t(`nazaha.sections.${key}`)}
    </h2>
  );

  if (isEdit && !incident) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-[hsl(var(--muted-foreground))]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* A draft shows its banner instead of the page title. */}
      {!draftId && (
        <div className="flex items-center gap-4">
          <Button
            className="text-muted-foreground"
            variant="ghost"
            size="lg"
            onClick={handleCancel}
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {isEdit ? t("nazaha.editTitle") : t("nazaha.createTitle")}
            </h1>
            <p className="text-gray-600">
              {isEdit
                ? t("nazaha.editSubtitle", {
                    number: incident?.incident_number,
                  })
                : t("nazaha.createSubtitle")}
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
            {/* 1. Report Data */}
            <Card className="p-6">
              {sectionTitle(1, "reportData")}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {showCallerNumber && (
                  <Input
                    label={t("nazaha.callerNumber")}
                    required={isRequired("reporter_phone")}
                    value={form.caller_number}
                    onChange={(e) =>
                      setField(
                        "caller_number",
                        e.target.value.replace(/[^\d+]/g, ""),
                      )
                    }
                    placeholder={t("nazaha.callerNumberPlaceholder")}
                    inputMode="tel"
                    dir="ltr"
                    readOnly={!INCIDENT_CALLER_NUMBER_EDITABLE}
                    className={
                      INCIDENT_CALLER_NUMBER_EDITABLE
                        ? undefined
                        : READ_ONLY_INPUT_CLASS
                    }
                    hint={
                      !INCIDENT_CALLER_NUMBER_EDITABLE
                        ? t("nazaha.callerNumberFromCall")
                        : undefined
                    }
                    error={errors.caller_number}
                  />
                )}
                <Input
                  label={t("nazaha.reportDateTime")}
                  value={showDate(
                    reportedAt.toLocaleString(undefined, {
                      calendar: "gregory",
                    }),
                    reportedAt,
                    true,
                  ).replace("\n", " ")}
                  readOnly
                  className={READ_ONLY_INPUT_CLASS}
                  hint={t("nazaha.autoOnSave")}
                />
                {isShown("previous_report_ids") && (
                  <MultiSelect
                    label={requiredLabel(
                      t("nazaha.previousReports"),
                      "previous_report_ids",
                    )}
                    options={previousReportOptions}
                    value={form.previous_report_ids}
                    onChange={(ids) => setField("previous_report_ids", ids)}
                    placeholder={t("nazaha.previousReportsPlaceholder")}
                    disabled={previousReportOptions.length === 0}
                    helperText={previousReportsHint}
                    error={errors.previous_report_ids}
                    searchable
                  />
                )}
                {isShown("linked_incident_number") && (
                  <Input
                    label={t("nazaha.linkedReport")}
                    required={isRequired("linked_incident_number")}
                    value={form.linked_incident_number}
                    onChange={(e) =>
                      setField("linked_incident_number", e.target.value)
                    }
                    placeholder={t("nazaha.linkedReportPlaceholder")}
                    error={linkedIssue || errors.linked_incident_number}
                    hint={
                      checkingLinked
                        ? t("nazaha.checkingLinkedReport")
                        : linkedReport && !linkedIssue
                          ? t("nazaha.linkedReportFound")
                          : undefined
                    }
                  />
                )}
              </div>
            </Card>

            {/* 2. Processing */}
            <Card className="p-6">
              {sectionTitle(2, "processing")}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TreeSelect
                  label={t("nazaha.classification")}
                  data={classifications as unknown as TreeSelectNode[]}
                  value={form.classification_id}
                  onChange={(id) => setField("classification_id", id)}
                  placeholder={t("incidents.selectClassification")}
                  required
                  error={errors.classification_id}
                  leafOnly
                  emptyMessage={t("incidents.noClassifications")}
                />
                <TreeSelect
                  label={t("nazaha.processingBranch")}
                  data={branchOptions as unknown as TreeSelectNode[]}
                  value={branchId}
                  onChange={onBranchSelect}
                  placeholder={
                    isMatchingLocation
                      ? t("incidents.matchingLocation", "Matching location...")
                      : t("nazaha.selectProcessingBranch")
                  }
                  required
                  error={errors.location_id}
                  emptyMessage={t("incidents.noLocations")}
                />
                {isMatchingLocation && (
                  <div className="flex items-center gap-1.5 text-xs text-blue-600 md:col-start-2 -mt-2">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>
                      {t(
                        "incidents.matchingLocationHint",
                        "Matching geolocation to location master...",
                      )}
                    </span>
                  </div>
                )}
                {isShown("concerned_authority_id") && (
                  <Select
                    label={t("nazaha.concernedAuthority")}
                    required={isRequired("concerned_authority_id")}
                    value={form.concerned_authority_id}
                    onChange={(v) => setField("concerned_authority_id", v)}
                    options={[
                      {
                        value: "",
                        label: t("nazaha.selectConcernedAuthority"),
                      },
                      ...(authoritiesData?.data || []).map((v) => ({
                        value: v.id,
                        label: (isArabic && v.name_ar) || v.name,
                      })),
                    ]}
                    error={errors.concerned_authority_id}
                  />
                )}
                {priorityLookup && (
                  <DynamicLookupField
                    category={priorityLookup}
                    value={lookupValues[priorityLookup.id]}
                    onChange={(categoryId, value) => {
                      setLookupValues((prev) => ({
                        ...prev,
                        [categoryId]: value,
                      }));
                      setIsDirty(true);
                    }}
                    required={isRequired(`lookup:${priorityLookup.code}`)}
                    error={errors[`lookup:${priorityLookup.code}`]}
                  />
                )}
              </div>
              {isShown("attachments") && (
                <div className="mt-4 space-y-3">
                  <label className="block text-sm font-medium">
                    {t("nazaha.attachments")}
                    {isRequired("attachments") && (
                      <span className="text-red-500 ms-1">*</span>
                    )}
                  </label>
                  <AttachmentDropzone
                    policy={attachmentPolicy}
                    onFiles={(files) => void addAttachments(files)}
                    disabled={
                      !attachmentPolicy.enabled ||
                      attachments.length + draftCtl.draftAttachments.length >=
                        attachmentPolicy.maxFiles ||
                      imageValidation.isValidating
                    }
                    busyText={
                      imageValidation.isValidating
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
                  {existingAttachments.map((att) => (
                    <AttachmentFileRow
                      key={att.id}
                      name={att.file_name}
                      size={att.file_size}
                      status="ready"
                      onRemove={() => {
                        setExistingAttachments((prev) =>
                          prev.filter((a) => a.id !== att.id),
                        );
                        setDeletedAttachmentIds((prev) => [...prev, att.id]);
                        setIsDirty(true);
                      }}
                    />
                  ))}
                  {attachments.map((file, index) => (
                    <AttachmentFileRow
                      key={`${file.name}-${index}`}
                      name={file.name}
                      size={file.size}
                      status={isOversized(file) ? "rejected" : "ready"}
                      message={t("attachments.tooLarge", {
                        size: (file.size / (1024 * 1024)).toFixed(1),
                        max: maxSizeMB,
                        defaultValue:
                          "File is {{size}} MB, the limit is {{max}} MB.",
                      })}
                      onNameClick={() => setPreviewIndex(index)}
                      onRemove={() =>
                        setAttachments((prev) =>
                          prev.filter((_, i) => i !== index),
                        )
                      }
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
              )}
            </Card>

            {/* 3. Reporter Cooperation */}
            {isShown("cooperation_status") && (
              <Card className="p-6">
                {sectionTitle(3, "cooperation")}
                <Select
                  label={t("nazaha.cooperation")}
                  value={form.cooperation_status}
                  onChange={(v) =>
                    setField(
                      "cooperation_status",
                      v as FormState["cooperation_status"],
                    )
                  }
                  required={isRequired("cooperation_status")}
                  error={errors.cooperation_status}
                  options={[
                    { value: "", label: t("nazaha.selectCooperation") },
                    { value: "cooperative", label: t("nazaha.cooperative") },
                    {
                      value: "uncooperative",
                      label: t("nazaha.uncooperative"),
                    },
                  ]}
                />
                <p className="mt-2 flex items-start gap-1.5 text-xs text-blue-700">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  {t("nazaha.uncooperativeHint")}
                </p>
              </Card>
            )}

            {/* 4. Reporter Data */}
            {reporterFields.some(isShown) && (
              <Card className="p-6">
                {sectionTitle(4, "reporterData")}
                {reporterLocked ? (
                  <div className="flex items-start gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-sm">
                    <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="font-medium">
                        {t("nazaha.reporterHidden")}
                      </p>
                      <p className="text-xs">
                        {canReveal
                          ? t("nazaha.revealToEdit")
                          : t("nazaha.reporterHiddenHint")}
                      </p>
                    </div>
                    {canReveal && (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => void revealReporter()}
                        loading={revealing}
                        icon={<Eye className="w-4 h-4" />}
                      >
                        {t("nazaha.showReporter")}
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {showReporterName && (
                      <Input
                        label={t("nazaha.reporterName")}
                        value={form.reporter_name}
                        onChange={(e) =>
                          setField("reporter_name", e.target.value)
                        }
                        placeholder={t("nazaha.reporterNamePlaceholder")}
                        required={isRequired("reporter_name")}
                        error={errors.reporter_name}
                      />
                    )}
                    {isShown("reporter_nationality") && (
                      <Select
                        label={t("nazaha.nationality")}
                        value={form.reporter_nationality}
                        onChange={(v) => setField("reporter_nationality", v)}
                        options={[
                          { value: "", label: t("nazaha.selectNationality") },
                          ...nationalityOptions,
                        ]}
                        required={isRequired("reporter_nationality")}
                        error={errors.reporter_nationality}
                      />
                    )}
                    {isShown("reporter_national_id") && (
                      <Input
                        label={t("nazaha.nationalId")}
                        value={form.reporter_national_id}
                        onChange={(e) =>
                          setField(
                            "reporter_national_id",
                            e.target.value.replace(/\D/g, "").slice(0, 10),
                          )
                        }
                        placeholder={t("nazaha.nationalIdPlaceholder")}
                        inputMode="numeric"
                        required={isRequired("reporter_national_id")}
                        error={errors.reporter_national_id}
                      />
                    )}
                    {showReporterPhone && (
                      <PhoneNumberInput
                        label={t("nazaha.mobile")}
                        value={form.reporter_phone}
                        onChange={(value) => setField("reporter_phone", value)}
                        onBlur={() =>
                          setErrors((prev) => ({
                            ...prev,
                            reporter_phone: form.reporter_phone
                              ? phoneError(form.reporter_phone)
                              : "",
                          }))
                        }
                        required={isRequired("reporter_mobile")}
                        error={errors.reporter_phone}
                      />
                    )}
                    {isShown("reporter_address") && (
                      <Input
                        label={t("nazaha.reporterAddress")}
                        value={form.reporter_address}
                        onChange={(e) =>
                          setField("reporter_address", e.target.value)
                        }
                        placeholder={t("nazaha.reporterAddressPlaceholder")}
                        required={isRequired("reporter_address")}
                        error={errors.reporter_address}
                      />
                    )}
                    {isShown("reporter_work_address") && (
                      <Input
                        label={t("nazaha.workAddress")}
                        value={form.reporter_work_address}
                        onChange={(e) =>
                          setField("reporter_work_address", e.target.value)
                        }
                        placeholder={t("nazaha.workAddressPlaceholder")}
                        maxLength={500}
                        required={isRequired("reporter_work_address")}
                        error={errors.reporter_work_address}
                      />
                    )}
                    {isShown("reporter_home_phone") && (
                      <Input
                        label={t("nazaha.homePhone")}
                        value={form.reporter_home_phone}
                        onChange={(e) =>
                          setField(
                            "reporter_home_phone",
                            e.target.value.replace(/[^\d+]/g, ""),
                          )
                        }
                        placeholder={t("nazaha.homePhonePlaceholder")}
                        inputMode="tel"
                        dir="ltr"
                        maxLength={16}
                        required={isRequired("reporter_home_phone")}
                        error={errors.reporter_home_phone}
                      />
                    )}
                    {isShown("reporter_email") && (
                      <Input
                        label={t("nazaha.email")}
                        type="email"
                        value={form.reporter_email}
                        onChange={(e) =>
                          setField("reporter_email", e.target.value)
                        }
                        placeholder="name@example.com"
                        required={isRequired("reporter_email")}
                        error={errors.reporter_email}
                      />
                    )}
                    {isShown("reporter_gender") && (
                      <Select
                        label={t("nazaha.gender")}
                        value={form.reporter_gender}
                        onChange={(v) => setField("reporter_gender", v)}
                        options={[
                          { value: "", label: t("nazaha.selectGender") },
                          ...NAZAHA_GENDERS.map((g) => ({
                            value: g,
                            label: t(`nazaha.genders.${g}`),
                          })),
                        ]}
                        required={isRequired("reporter_gender")}
                        error={errors.reporter_gender}
                      />
                    )}
                  </div>
                )}
              </Card>
            )}

            {/* 5. Report Details */}
            {(isShown("content") || isShown("notes")) && (
              <Card className="p-6">
                {sectionTitle(5, "reportDetails")}
                <div className="space-y-4">
                  {isShown("content") && (
                    <div>
                      <Textarea
                        label={t("nazaha.content")}
                        value={form.content}
                        onChange={(e) => setField("content", e.target.value)}
                        placeholder={t("nazaha.contentPlaceholder")}
                        rows={5}
                        maxLength={INCIDENT_CONTENT_MAX_LENGTH}
                        required={isRequired("content")}
                        error={errors.content}
                      />
                      <div className="flex justify-end mt-1">
                        <span
                          className={cn(
                            "text-xs font-mono",
                            form.content.length >= INCIDENT_CONTENT_MAX_LENGTH
                              ? "text-[hsl(var(--destructive))] font-semibold"
                              : "text-[hsl(var(--muted-foreground))]",
                          )}
                        >
                          {form.content.length}/{INCIDENT_CONTENT_MAX_LENGTH}
                        </span>
                      </div>
                    </div>
                  )}
                  {isShown("notes") && (
                    <Textarea
                      label={t("nazaha.notes")}
                      required={isRequired("notes")}
                      value={form.notes}
                      onChange={(e) => setField("notes", e.target.value)}
                      placeholder={t("nazaha.notesPlaceholder")}
                      rows={3}
                      maxLength={2000}
                      error={errors.notes}
                    />
                  )}
                </div>
              </Card>
            )}

            {/* 6. Reporter Location */}
            <Card className="p-6">
              {sectionTitle(6, "reporterLocation")}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label={t("nazaha.city")} value="" disabled />
                {isShown("street") && (
                  <Input
                    label={t("nazaha.street")}
                    required={isRequired("street")}
                    value={form.street}
                    onChange={(e) => setField("street", e.target.value)}
                    placeholder={t("nazaha.streetPlaceholder")}
                    error={errors.street}
                  />
                )}
                {isShown("additional_location_details") && (
                  <div className="md:col-span-2">
                    <Textarea
                      label={t("nazaha.additionalLocationDetails")}
                      required={isRequired("additional_location_details")}
                      value={form.additional_location_details}
                      onChange={(e) =>
                        setField("additional_location_details", e.target.value)
                      }
                      placeholder={t(
                        "nazaha.additionalLocationDetailsPlaceholder",
                      )}
                      rows={3}
                      maxLength={2000}
                      error={errors.additional_location_details}
                    />
                  </div>
                )}
                {isShown("geolocation") && (
                  <div className="md:col-span-2">
                    <LocationPicker
                      label={t("nazaha.map")}
                      value={mapValue}
                      onChange={onMapChange}
                      required={isRequired("geolocation")}
                      error={errors.geolocation}
                      onToggleExpand={() => setShowMapModal(true)}
                      showCoordinateInputs
                      coordinatesReadOnly
                      onCoordinateErrorChange={setCoordinateError}
                    />
                    <LocationPickerModal
                      isOpen={showMapModal}
                      onClose={() => setShowMapModal(false)}
                      value={mapValue}
                      onChange={onMapChange}
                    />
                  </div>
                )}
              </div>
            </Card>

            {(isShown("report_region") ||
              isShown("report_city") ||
              isShown("report_address")) && (
              <Card className="p-6">
                {sectionTitle(7, "reportLocation")}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {isShown("report_region") && (
                    <Input
                      label={t("nazaha.reportRegion")}
                      required={isRequired("report_region")}
                      value={form.report_region}
                      onChange={(e) =>
                        setField("report_region", e.target.value)
                      }
                      placeholder={t("nazaha.reportRegionPlaceholder")}
                      maxLength={255}
                      error={errors.report_region}
                    />
                  )}
                  {isShown("report_city") && (
                    <Input
                      label={t("nazaha.reportCity")}
                      required={isRequired("report_city")}
                      value={form.report_city}
                      onChange={(e) => setField("report_city", e.target.value)}
                      placeholder={t("nazaha.reportCityPlaceholder")}
                      maxLength={100}
                      error={errors.report_city}
                    />
                  )}
                  {isShown("report_address") && (
                    <div className="md:col-span-2">
                      <Textarea
                        label={t("nazaha.reportAddress")}
                        required={isRequired("report_address")}
                        value={form.report_address}
                        onChange={(e) =>
                          setField("report_address", e.target.value)
                        }
                        placeholder={t("nazaha.reportAddressPlaceholder")}
                        rows={3}
                        maxLength={500}
                        error={errors.report_address}
                      />
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Other fields the workflow lists */}
            {(otherLookupCategories.length > 0 ||
              isShown("description") ||
              isShown("caller_identity_text") ||
              (!isEdit && isShown("comment"))) && (
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">
                  {t("incidents.additionalDetails")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {otherLookupCategories.map((category) => (
                    <DynamicLookupField
                      key={category.id}
                      category={category}
                      value={lookupValues[category.id]}
                      onChange={(categoryId, value) => {
                        setLookupValues((prev) => ({
                          ...prev,
                          [categoryId]: value,
                        }));
                        setIsDirty(true);
                      }}
                      required={isRequired(`lookup:${category.code}`)}
                      error={errors[`lookup:${category.code}`]}
                    />
                  ))}
                  {isShown("caller_identity_text") && (
                    <Input
                      label={t("incidents.callerIdentity", "Caller Identity")}
                      value={form.caller_identity_text}
                      onChange={(e) =>
                        setField("caller_identity_text", e.target.value)
                      }
                      maxLength={200}
                      required={isRequired("caller_identity_text")}
                      error={errors.caller_identity_text}
                    />
                  )}
                  {isShown("description") && (
                    <div className="md:col-span-2">
                      <Textarea
                        label={t("incidents.description")}
                        value={form.description}
                        onChange={(e) =>
                          setField("description", e.target.value)
                        }
                        rows={3}
                        maxLength={1000}
                        required={isRequired("description")}
                        error={errors.description}
                      />
                    </div>
                  )}
                  {!isEdit && isShown("comment") && (
                    <div className="md:col-span-2">
                      <Textarea
                        label={t("incidents.comment")}
                        value={form.comment}
                        onChange={(e) => setField("comment", e.target.value)}
                        placeholder={t("incidents.commentPlaceholder")}
                        rows={3}
                        required={isRequired("comment")}
                        error={errors.comment}
                      />
                    </div>
                  )}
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
                value={form.workflow_id}
                onChange={(v) => {
                  setField("workflow_id", v);
                  setIsAutoMatched(false);
                }}
                options={workflowOptions}
                required
                disabled={isEdit}
                error={errors.workflow_id}
              />
              {isEdit && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                  <Info className="w-3 h-3" />
                  <span>{t("incidents.workflowCannotChange")}</span>
                </p>
              )}
              {!isEdit && isAutoMatched && form.workflow_id && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-green-600">
                  <Info className="w-3 h-3" />
                  <span>{t("incidents.autoMatchedHint")}</span>
                </div>
              )}
              {errors.title && (
                <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                  {errors.title}
                </p>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">
                {t("incidents.assignment")}
              </h2>
              <div className="space-y-4">
                {isEdit && (
                  <>
                    <AppSelect
                      value={form.assignee_id}
                      onValueChange={(value) => setField("assignee_id", value)}
                      disabled={isAssigneeLocked}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={t("incidents.unassigned")}>
                          {assigneeOptions.find(
                            (o) => o.value === form.assignee_id,
                          )?.label || t("incidents.selectAssignee")}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <VirtualizedList
                          items={assigneeOptions}
                          height="h-72"
                          estimateSize={48}
                          getKey={(option) => option.value}
                          renderItem={(option) => (
                            <SelectItem value={option.value}>
                              <div className="flex items-center gap-3">
                                <Avatar className="h-7 w-7">
                                  <AvatarFallback className="text-xs">
                                    {option.avatar}
                                  </AvatarFallback>
                                  {option.value ? (
                                    <AvatarBadge
                                      className={
                                        statusBadgeColor[option.status] ??
                                        "bg-gray-400"
                                      }
                                    />
                                  ) : null}
                                </Avatar>
                                <span className="truncate">{option.label}</span>
                              </div>
                            </SelectItem>
                          )}
                        />
                      </SelectContent>
                    </AppSelect>
                    {isAssigneeLocked && (
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        {t(
                          "incidents.assigneeLocked",
                          "The assignee cannot be changed in the current state.",
                        )}
                      </p>
                    )}
                  </>
                )}
                {!isEdit &&
                  (assignmentMode === "auto" || assignmentMode === "none") && (
                    <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>{t("incidents.autoAssignedOnCreation")}</span>
                    </div>
                  )}
                {assignmentMode === "specific" && (
                  <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>{t("incidents.specificUserWillBeAssigned")}</span>
                  </div>
                )}
                {(assignmentMode === "manual" || showAssigneeFallback) && (
                  <Select
                    label={t("incidents.assignee")}
                    value={form.assignee_id}
                    onChange={(v) => setField("assignee_id", v)}
                    options={[
                      { value: "", label: t("incidents.selectAssignee") },
                      ...(assignmentMode === "manual"
                        ? matchingUsersData?.data || []
                        : usersData?.data || []
                      ).map((u) => ({
                        value: u.id,
                        label:
                          [u.first_name, u.last_name]
                            .filter(Boolean)
                            .join(" ") || u.username,
                      })),
                    ]}
                    required={
                      assignmentMode === "manual" || isRequired("assignee_id")
                    }
                    error={errors.assignee_id}
                  />
                )}
                {(isEdit || isShown("department_id")) && (
                  <Select
                    label={t("incidents.department")}
                    value={form.department_id}
                    onChange={(v) => setField("department_id", v)}
                    options={[
                      { value: "", label: t("incidents.noDepartment") },
                      ...(departmentsData?.data || []).map((d) => ({
                        value: d.id,
                        label: (isArabic && d.name_ar) || d.name,
                      })),
                    ]}
                    required={isRequired("department_id")}
                    error={errors.department_id}
                  />
                )}
                {(isEdit || isShown("due_date")) && (
                  <Input
                    label={t("incidents.dueDate")}
                    type="datetime-local"
                    value={form.due_date}
                    onChange={(e) => setField("due_date", e.target.value)}
                    required={isRequired("due_date")}
                    error={errors.due_date}
                  />
                )}
              </div>
            </Card>

            <Card className="p-6">
              {errors.submit && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm">{errors.submit}</span>
                </div>
              )}
              <div className="space-y-3">
                {isEdit ? (
                  <>
                    <Button
                      size="xl"
                      type="submit"
                      className="w-full"
                      icon={<Save className="w-4 h-4" />}
                      loading={updateMutation.isPending}
                      disabled={imageValidation.isValidating}
                    >
                      {t("nazaha.saveChanges")}
                    </Button>
                    <Button
                      size="xl"
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={handleCancel}
                    >
                      {t("common.cancel")}
                    </Button>
                  </>
                ) : (
                  <DraftFormActions
                    isDraft={draftCtl.isDraft && !!draftId}
                    createLabel={t("nazaha.createReport")}
                    isSubmitting={createMutation.isPending}
                    isSavingDraft={draftCtl.isSaving}
                    submitDisabled={
                      imageValidation.isValidating ||
                      (!!draftId && !draftHydrated)
                    }
                    onSaveDraft={() => void handleSaveDraft()}
                    onCancel={handleCancel}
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
                )}
              </div>
            </Card>
            {draftCtl.isDraft && !!draftId && <DraftWorkflowActions />}
          </div>
        </div>
      </form>

      <Modal isOpen={showDiscard} onClose={() => setShowDiscard(false)}>
        <ModalHeader>
          <ModalTitle>{t("nazaha.discardTitle")}</ModalTitle>
          <ModalDescription>{t("nazaha.discardMessage")}</ModalDescription>
        </ModalHeader>
        <ModalBody>{null}</ModalBody>
        <ModalFooter>
          <Button
            size="xl"
            variant="outline"
            onClick={() => setShowDiscard(false)}
          >
            {t("nazaha.keepEditing")}
          </Button>
          <Button
            size="xl"
            variant="destructive"
            onClick={() => navigate(leavePath)}
          >
            {t("nazaha.discard")}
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

export function NazahaIncidentCreatePage() {
  return <NazahaIncidentForm />;
}

// A saved draft opened from My Drafts, in the same Create form.
export function NazahaIncidentDraftPage() {
  const { draftId } = useParams<{ draftId: string }>();
  return <NazahaIncidentForm key={draftId} draftId={draftId} />;
}

export function NazahaIncidentEditPage() {
  const { id } = useParams<{ id: string }>();
  return <NazahaIncidentForm key={id} incidentId={id} />;
}
