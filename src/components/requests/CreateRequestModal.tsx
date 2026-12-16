import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Tags,
  Workflow,
  Building2,
  User,
  Search,
  FileText,
  Radio,
  Upload,
  Paperclip,
  MapPin,
  Calendar,
} from "lucide-react";
import { Button, TreeSelect } from "../ui";
import { LazyLocationPicker as LocationPicker } from "../ui/LazyLocationPicker";
import type { TreeSelectNode, LocationData } from "../ui";
import {
  requestApi,
  classificationApi,
  workflowApi,
  departmentApi,
  userApi,
  incidentApi,
  locationApi,
  lookupApi,
} from "../../api/admin";
import type {
  Classification,
  Department,
  Location,
  User as UserType,
  Incident,
  IncidentDetail,
  IncidentUpdateRequest,
  CreateRequestRequest,
} from "../../types";
import { cn, getLocalizedName } from "@/lib/utils";
import { useAttachmentPolicy } from "@/hooks/useAttachmentPolicy";
import { PolicyRejectedList } from "@/components/incidents/RejectedAttachmentsList";
import { useAuthStore } from "../../stores/authStore";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import { useDebounce } from "../../hooks/useDebounce";
import { SEARCH_DEBOUNCE_MS, SEARCH_MIN_CHARS } from "../../constants/search";

interface CreateRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (requestId: string) => void;
  initialRequest?: IncidentDetail;
}
const findClassificationById = (
  nodes: Classification[],
  id: string,
): Classification | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;

    if (node.children) {
      const found = findClassificationById(node.children, id);

      if (found) return found;
    }
  }

  return undefined;
};

const findLocationById = (
  nodes: Location[],
  id: string,
): Location | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;

    if (node.children) {
      const found = findLocationById(node.children, id);

      if (found) return found;
    }
  }

  return undefined;
};

export const CreateRequestModal: React.FC<CreateRequestModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialRequest,
}) => {
  "use no memo";
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const isEdit = Boolean(initialRequest);

  // Form state
  const [description, setDescription] = useState("");
  const [comment, setComment] = useState("");
  const [source, setSource] = useState<string | undefined>("web");
  const [channel, setChannel] = useState("");
  const [classificationId, setClassificationId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [workflowId, setWorkflowId] = useState("");
  const [selectedDepartment, setSelectedDepartment] =
    useState<Department | null>(null);
  const [selectedAssignee, setSelectedAssignee] = useState<UserType | null>(
    null,
  );
  const [sourceIncident, setSourceIncident] = useState<Incident | null>(null);
  const [incidentSearch, setIncidentSearch] = useState("");
  const [showIncidentSearch, setShowIncidentSearch] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const attachmentPolicy = useAttachmentPolicy("internal");
  const [lookupValues, setLookupValues] = useState<Record<string, string>>({});
  const [dueDate, setDueDate] = useState("");

  // Geolocation fields
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [address, setAddress] = useState<string | undefined>(undefined);
  const [city, setCity] = useState<string | undefined>(undefined);
  const [state, setState] = useState<string | undefined>(undefined);
  const [country, setCountry] = useState<string | undefined>(undefined);
  const [postalCode, setPostalCode] = useState<string | undefined>(undefined);

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Query for request classifications
  const { data: classificationsData, isLoading: classificationsLoading } =
    useQuery({
      queryKey: ["classifications", "request"],
      queryFn: async () => {
        // Get 'request', 'both', and 'all' types
        const [requestRes, bothRes, allRes] = await Promise.all([
          classificationApi.getTreeByType("request"),
          classificationApi.getTreeByType("both"),
          classificationApi.getTreeByType("all"),
        ]);
        const combined = [
          ...(requestRes.data || []),
          ...(bothRes.data || []),
          ...(allRes.data || []),
        ];
        // Deduplicate by ID
        const unique = combined.filter(
          (item, index, self) =>
            index === self.findIndex((t) => t.id === item.id),
        );
        return { success: true, data: unique };
      },
      enabled: isOpen,
    });

  // Query for request workflows
  const { data: workflowsData, isLoading: workflowsLoading } = useQuery({
    queryKey: ["workflows", "request"],
    queryFn: async () => {
      // Get 'request', 'both', and 'all' types
      const [requestRes, bothRes, allRes] = await Promise.all([
        workflowApi.listByRecordType("request", true),
        workflowApi.listByRecordType("both", true),
        workflowApi.listByRecordType("all", true),
      ]);
      const combined = [
        ...(requestRes.data || []),
        ...(bothRes.data || []),
        ...(allRes.data || []),
      ];
      // Deduplicate by ID
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
    enabled: isOpen,
  });

  // Query for departments
  const { data: departmentsData } = useQuery({
    queryKey: ["departments"],
    queryFn: () => departmentApi.list(),
    enabled: isOpen,
  });

  // Query for users (potential assignees)
  const { data: usersData } = useQuery({
    queryKey: ["users"],
    queryFn: () => userApi.list(1, 100),
    enabled: isOpen,
  });

  // Query for locations
  const { data: locationsData } = useQuery({
    queryKey: ["locations", "tree"],
    queryFn: () => locationApi.getTree(),
    enabled: isOpen,
  });

  // Query for lookup categories
  const { data: lookupCategoriesData } = useQuery({
    queryKey: ["lookups", "categories"],
    queryFn: () => lookupApi.listCategories(),
    enabled: isOpen,
  });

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

  // Query for incidents created by the current user (for source incident search)
  const debouncedIncidentSearch = useDebounce(
    incidentSearch,
    SEARCH_DEBOUNCE_MS,
  );
  const incidentSearchTerm = debouncedIncidentSearch.trim();
  const incidentSearchActive = incidentSearchTerm.length >= SEARCH_MIN_CHARS;

  // The two requests do not depend on the search term, so the term is kept out
  // of the query key: the list is fetched once per open and filtered below,
  // instead of refetching the same records on every key press.
  const { data: incidentsData, isLoading: incidentsLoading } = useQuery({
    queryKey: ["incidents", "my-reported", "search"],
    queryFn: async () => {
      // Get incidents and requests created by current user
      const [incidentsRes, requestsRes] = await Promise.all([
        incidentApi.getMyReported(1, 50, "incident"),
        incidentApi.getMyReported(1, 50, "request"),
      ]);
      return {
        data: [...(incidentsRes.data || []), ...(requestsRes.data || [])],
      };
    },
    enabled: isOpen && incidentSearchActive,
  });

  const rawClassifications = classificationsData?.data || [];
  const workflows = workflowsData?.data || [];
  const departments = departmentsData?.data || [];
  const users = usersData?.data || [];
  const rawLocations = locationsData?.data || [];
  const searchedIncidents = useMemo(() => {
    const combined = incidentsData?.data || [];
    if (!incidentSearchActive) return combined.slice(0, 10);
    const searchLower = incidentSearchTerm.toLowerCase();
    return combined
      .filter(
        (i) =>
          i.incident_number.toLowerCase().includes(searchLower) ||
          i.title.toLowerCase().includes(searchLower),
      )
      .slice(0, 10);
  }, [incidentsData?.data, incidentSearchActive, incidentSearchTerm]);

  // Filter classifications based on user's assignments (unless super admin)
  const classifications = useMemo(() => {
    if (!user || user.is_super_admin) return rawClassifications;
    if (!user.classifications || user.classifications.length === 0)
      return rawClassifications;

    const userClassificationIds = new Set(
      user.classifications.map((c) => c.id),
    );

    const hasUserAccess = (node: Classification): boolean => {
      if (userClassificationIds.has(node.id)) return true;
      if (node.children && node.children.length > 0) {
        return node.children.some((child) => hasUserAccess(child));
      }
      return false;
    };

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

    const hasUserAccess = (node: any): boolean => {
      if (userLocationIds.has(node.id)) return true;
      if (node.children && node.children.length > 0) {
        return node.children.some((child: any) => hasUserAccess(child));
      }
      return false;
    };

    const filterByUserAccess = (nodes: any[]): any[] => {
      return nodes
        .map((node) => {
          if (!hasUserAccess(node)) return null;
          const filteredNode = {
            ...node,
            children:
              node.children && node.children.length > 0
                ? filterByUserAccess(node.children)
                : undefined,
          };
          return filteredNode;
        })
        .filter(Boolean);
    };

    return filterByUserAccess(rawLocations);
  }, [rawLocations, user]);

  // Filter lookup categories for request form
  const requestLookupCategories = (lookupCategoriesData?.data || []).filter(
    (cat) => cat.add_to_incident_form,
  );

  // Get selected workflow and its required fields
  const selectedWorkflow = workflows.find((w) => w.id === workflowId);
  const workflowRequiredFields = selectedWorkflow?.required_fields || [];
  const workflowOptionalFields = selectedWorkflow?.optional_fields || [];

  // Convert classifications to TreeSelectNode format
  const classificationTreeData: TreeSelectNode[] = useMemo(() => {
    const convertToTreeNode = (items: Classification[]): TreeSelectNode[] => {
      return items.map((item) => ({
        id: item.id,
        name: getLocalizedName(item),
        children:
          item.children && item.children.length > 0
            ? convertToTreeNode(item.children)
            : undefined,
      }));
    };
    return convertToTreeNode(classifications);
  }, [classifications, i18n.language]);

  // Get priority value from lookup
  const getPriorityValue = useCallback((): number | undefined => {
    const priorityCategory = requestLookupCategories.find(
      (c) => c.code === "PRIORITY",
    );
    if (!priorityCategory || !lookupValues[priorityCategory.id])
      return undefined;
    const priorityLookup = priorityCategory.values?.find(
      (v) => v.id === lookupValues[priorityCategory.id],
    );
    return priorityLookup?.sort_order;
  }, [requestLookupCategories, lookupValues]);

  const priority = useMemo(() => getPriorityValue(), [getPriorityValue]);

  // Filter workflows based on selected criteria with exclusion logic
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const filteredWorkflows = useMemo(() => {
    const requestWorkflows = workflows.filter(
      (w) =>
        w.is_active &&
        w.record_type &&
        (w.record_type === "request" ||
          w.record_type === "both" ||
          w.record_type === "all"),
    );

    if (!classificationId && !locationId && !source) {
      return requestWorkflows;
    }

    const matching = requestWorkflows.filter((w) => {
      // Check classification match - EXCLUDE if workflow has specific classifications that don't match
      if (classificationId && w.classifications?.length) {
        if (!w.classifications.some((c) => c.id === classificationId)) {
          return false; // EXCLUDE
        }
      }

      // Check location match - EXCLUDE if workflow has specific locations that don't match
      if (locationId && w.locations?.length) {
        if (!w.locations.some((l) => l.id === locationId)) {
          return false; // EXCLUDE
        }
      }

      // Check source match - EXCLUDE if workflow has specific sources that don't match
      if (source && w.sources?.length) {
        if (!w.sources.includes(source)) {
          return false; // EXCLUDE
        }
      }

      // Check priority match - EXCLUDE if workflow has specific priorities that don't match
      const priority = getPriorityValue();
      if (priority !== undefined && w.priorities?.length) {
        if (!w.priorities.includes(priority)) {
          return false; // EXCLUDE
        }
      }

      return true; // Workflow passes all criteria
    });

    if (matching.length === 0) return requestWorkflows;
    return matching;
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
  }, [workflows, classificationId, locationId, source, lookupValues, priority]);

  // Auto-match workflow when criteria change via backend API
  useEffect(() => {
    if (isEdit) return;

    const priority = getPriorityValue();

    const criteria = {
      classification_id: classificationId || undefined,
      location_id: locationId || undefined,
      source: source || undefined,
      priority,
      record_type: "request",
    };

    workflowApi
      .matchWorkflow(criteria)
      .then((result) => {
        if (result.data?.workflow_id) {
          setWorkflowId(result.data.workflow_id);
        }
      })
      .catch(() => {
        // Silently fail - let user manually select workflow
      });
  }, [
    classificationId,
    locationId,
    source,
    lookupValues,
    getPriorityValue,
    isEdit,
  ]);

  const selectedClassification = useMemo(
    () =>
      classificationId
        ? findClassificationById(classifications, classificationId)
        : undefined,
    [classifications, classificationId, findClassificationById],
  );

  const selectedLocation = useMemo(
    () => (locationId ? findLocationById(locations, locationId) : undefined),
    [locations, locationId, findLocationById],
  );
  // Auto-generate localized title based on classification and location
  const generatedTitle = useMemo(() => {
    if (isEdit) {
      return initialRequest?.title || "";
    }
    return generateRecordTitle({
      classification: selectedClassification,
      location: selectedLocation,
      city,
      address,
    });
  }, [
    isEdit,
    initialRequest?.title,
    selectedClassification,
    selectedLocation,
    city,
    address,
  ]);

  const saveMutation = useMutation({
    mutationFn: async ({
      data,
      files,
    }: {
      data: CreateRequestRequest | IncidentUpdateRequest;
      files: File[];
    }) => {
      const response = initialRequest
        ? await requestApi.update(
            initialRequest.id,
            data as IncidentUpdateRequest,
          )
        : await requestApi.create(data as CreateRequestRequest);

      if (response.data && files.length > 0) {
        await Promise.all(
          files.map((file) =>
            requestApi.uploadAttachment(response.data!.id, file),
          ),
        );
      }
      return response;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      if (initialRequest) {
        queryClient.invalidateQueries({
          queryKey: ["request", initialRequest.id],
        });
      }
      if (result.data?.id) {
        onSuccess(result.data.id);
      }
      onClose();
    },
  });

  useEffect(() => {
    if (isOpen) {
      setDescription(initialRequest?.description || "");
      setComment("");
      setSource(initialRequest?.source || "web");
      setChannel(initialRequest?.channel || "");
      setClassificationId(initialRequest?.classification?.id || "");
      setLocationId(initialRequest?.location?.id || "");
      setWorkflowId(initialRequest?.workflow?.id || "");
      setSelectedDepartment(initialRequest?.department || null);
      setSelectedAssignee(initialRequest?.assignee || null);
      setSourceIncident(initialRequest?.source_incident || null);
      setIncidentSearch("");
      setShowIncidentSearch(false);
      setAttachments([]);
      attachmentPolicy.clearRejected();
      setLookupValues(
        Object.fromEntries(
          (initialRequest?.lookup_values || []).map((value) => [
            value.category_id,
            value.id,
          ]),
        ),
      );
      setDueDate(
        initialRequest?.due_date
          ? new Date(initialRequest.due_date).toISOString().slice(0, 16)
          : "",
      );
      setLatitude(initialRequest?.latitude);
      setLongitude(initialRequest?.longitude);
      setAddress(initialRequest?.address);
      setCity(initialRequest?.city);
      setState(initialRequest?.state);
      setCountry(initialRequest?.country);
      setPostalCode(initialRequest?.postal_code);
      setErrors({});
    }
  }, [isOpen, initialRequest]);

  // Flatten department tree for selection
  const flattenDepartments = (
    items: Department[],
    level = 0,
  ): (Department & { level: number })[] => {
    const result: (Department & { level: number })[] = [];
    for (const item of items) {
      result.push({ ...item, level });
      if (item.children && item.children.length > 0) {
        result.push(...flattenDepartments(item.children, level + 1));
      }
    }
    return result;
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!generatedTitle.trim()) {
      newErrors.title = t("requests.titleRequired");
    }
    if (!classificationId) {
      newErrors.classification = t("requests.classificationRequired");
    }
    if (!isEdit && !workflowId) {
      newErrors.workflow = t("requests.workflowRequired");
    }

    // Always require classification, location, source, and priority on web
    if (!classificationId) {
      newErrors.classification = t("requests.fieldRequired", {
        field: t("requests.classification"),
      });
    }
    if (!locationId) {
      newErrors.location = t("requests.fieldRequired", {
        field: t("requests.location"),
      });
    }
    if (!isEdit && !source) {
      newErrors.source = t("requests.fieldRequired", {
        field: t("requests.source"),
      });
    }

    // Always require priority (lookup:PRIORITY)
    const priorityCategory = requestLookupCategories.find(
      (c) => c.code === "PRIORITY",
    );
    if (priorityCategory) {
      const priorityValue = lookupValues[priorityCategory.id];
      if (!priorityValue) {
        newErrors["lookup:PRIORITY"] = t("requests.fieldRequired", {
          field: priorityCategory.name,
        });
      }
    }

    // Check workflow required fields (skip already validated ones)
    if (workflowRequiredFields.includes("description") && !description.trim()) {
      newErrors.description = t("requests.fieldRequired", {
        field: t("requests.description"),
      });
    }
    if (
      !isEdit &&
      workflowRequiredFields.includes("comment") &&
      !comment.trim()
    ) {
      newErrors.comment = t("requests.fieldRequired", {
        field: t("requests.comment"),
      });
    }
    if (
      !isEdit &&
      workflowRequiredFields.includes("channel") &&
      !channel.trim()
    ) {
      newErrors.channel = t("requests.fieldRequired", {
        field: t("requests.channel"),
      });
    }
    if (workflowRequiredFields.includes("location_id") && !locationId) {
      newErrors.location = t("requests.fieldRequired", {
        field: t("requests.location"),
      });
    }
    if (
      workflowRequiredFields.includes("department_id") &&
      !selectedDepartment
    ) {
      newErrors.department = t("requests.fieldRequired", {
        field: t("requests.department"),
      });
    }
    if (workflowRequiredFields.includes("assignee_id") && !selectedAssignee) {
      newErrors.assignee = t("requests.fieldRequired", {
        field: t("requests.assignee"),
      });
    }
    if (workflowRequiredFields.includes("due_date") && !dueDate) {
      newErrors.due_date = t("requests.fieldRequired", {
        field: t("requests.dueDate"),
      });
    }
    if (
      workflowRequiredFields.includes("geolocation") &&
      (latitude === undefined || longitude === undefined)
    ) {
      newErrors.geolocation = t("requests.fieldRequired", {
        field: t("requests.geolocation"),
      });
    }
    if (
      (workflowRequiredFields.includes("attachments") ||
        workflowRequiredFields.includes("attachment")) &&
      attachments.length === 0 &&
      !initialRequest?.attachments_count
    ) {
      newErrors.attachments = t("requests.fieldRequired", {
        field: t("requests.attachments"),
      });
    }

    // Check lookup field requirements
    for (const field of workflowRequiredFields) {
      if (field.startsWith("lookup:")) {
        const categoryCode = field.replace("lookup:", "");
        const category = requestLookupCategories.find(
          (c) => c.code === categoryCode,
        );
        if (category && !lookupValues[category.id]) {
          newErrors[field] = t("requests.fieldRequired", {
            field: category.name,
          });
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const lookupIds = Object.values(lookupValues).filter(Boolean);

    const createData: CreateRequestRequest = {
      title: generatedTitle.trim(),
      description: description.trim() || undefined,
      comment: comment.trim() || undefined,
      classification_id: classificationId,
      workflow_id: workflowId,
      source: source || undefined,
      channel: channel.trim() || undefined,
      department_id: selectedDepartment?.id,
      assignee_id: selectedAssignee?.id,
      location_id: locationId || undefined,
      latitude,
      longitude,
      address,
      city,
      state,
      country,
      postal_code: postalCode,
      due_date: dueDate ? new Date(dueDate).toISOString() : undefined,
      source_incident_id: sourceIncident?.id,
      lookup_value_ids: lookupIds.length > 0 ? lookupIds : undefined,
    };

    if (initialRequest) {
      const updateData: IncidentUpdateRequest = {
        title: createData.title,
        description: createData.description,
        classification_id: createData.classification_id,
        department_id: createData.department_id,
        assignee_id: createData.assignee_id,
        location_id: createData.location_id,
        latitude: createData.latitude,
        longitude: createData.longitude,
        address: createData.address,
        city: createData.city,
        state: createData.state,
        country: createData.country,
        postal_code: createData.postal_code,
        due_date: createData.due_date,
        lookup_value_ids: lookupIds,
        version: initialRequest.version,
      };
      saveMutation.mutate({ data: updateData, files: attachments });
      return;
    }

    saveMutation.mutate({ data: createData, files: attachments });
  };

  const handleSelectIncident = (incident: Incident) => {
    setSourceIncident(incident);
    setShowIncidentSearch(false);
    setIncidentSearch("");
  };

  const handleLookupChange = (categoryId: string, valueId: string) => {
    setLookupValues((prev) => ({ ...prev, [categoryId]: valueId }));
  };

  const handleLocationChange = (location: LocationData | undefined) => {
    if (location) {
      setLatitude(location.latitude);
      setLongitude(location.longitude);
      setAddress(location.address);
      setCity(location.city);
      setState(location.state);
      setCountry(location.country);
      setPostalCode(location.postal_code);
      if (errors.geolocation) {
        setErrors((prev) => ({ ...prev, geolocation: "" }));
      }
    } else {
      setLatitude(undefined);
      setLongitude(undefined);
      setAddress(undefined);
      setCity(undefined);
      setState(undefined);
      setCountry(undefined);
      setPostalCode(undefined);
    }
  };

  // Convert locations to TreeSelectNode format
  const locationTree = locations as unknown as TreeSelectNode[];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-3xl w-full animate-scale-in max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-linear-to-br from-primary to-accent flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {t(isEdit ? "requests.editRequest" : "requests.createRequest")}
              </h3>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {isEdit ? (
                  <>
                    {t("requests.editRequest")}
                    {initialRequest?.incident_number
                      ? ` • ${initialRequest.incident_number}`
                      : null}
                  </>
                ) : (
                  t("requests.createRequestDescription")
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Matching Criteria — drives workflow auto-selection */}
          <div className="space-y-3 p-4 bg-[hsl(var(--muted)/0.3)] rounded-lg border border-[hsl(var(--border))]">
            <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
              <Workflow className="w-4 h-4" />
              {t("requests.matchingCriteria")}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Classification */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  <Tags className="w-3 h-3 inline mr-1" />
                  {t("requests.classification")}
                  {workflowRequiredFields.includes("classification_id") && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </label>
                {classificationsLoading ? (
                  <div className="flex items-center justify-center py-3">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <TreeSelect
                    data={classificationTreeData}
                    value={classificationId}
                    onChange={(id) => setClassificationId(id)}
                    placeholder={t("requests.selectClassification")}
                    error={errors.classification}
                    leafOnly={true}
                    emptyMessage={t("requests.noClassifications")}
                    maxHeight="200px"
                  />
                )}
              </div>
              {/* Location */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  <MapPin className="w-3 h-3 inline mr-1" />
                  {t("requests.location")}
                  {workflowRequiredFields.includes("location_id") && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </label>
                <TreeSelect
                  data={locationTree}
                  value={locationId || ""}
                  onChange={(id) => setLocationId(id)}
                  placeholder={t("requests.selectLocation")}
                  error={errors.location}
                  leafOnly={true}
                  emptyMessage={t("requests.noLocations")}
                />
              </div>
              {/* Source */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  {t("requests.source")}
                  {workflowRequiredFields.includes("source") && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </label>
                <select
                  value={source || ""}
                  disabled={isEdit}
                  onChange={(e) =>
                    setSource((e.target.value as string) || undefined)
                  }
                  className={cn(
                    "w-full px-3 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-60",
                    errors.source
                      ? "border-red-500"
                      : "border-[hsl(var(--border))]",
                  )}
                >
                  <option value="">{t("requests.selectSource")}</option>
                  {sourceOptions.map((s) => (
                    <option key={s.label} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                {errors.source && (
                  <p className="text-xs text-red-500">{errors.source}</p>
                )}
              </div>
              {/* Priority */}
              {requestLookupCategories
                .filter((cat) => cat.code === "PRIORITY")
                .map((category) => (
                  <div key={category.id} className="space-y-2">
                    <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                      {i18n.language === "ar"
                        ? category.name_ar || category.name
                        : category.name}
                      {workflowRequiredFields.includes("lookup:PRIORITY") && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </label>
                    <select
                      value={lookupValues[category.id] || ""}
                      onChange={(e) =>
                        handleLookupChange(category.id, e.target.value)
                      }
                      className={cn(
                        "w-full px-3 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                        errors[`lookup:${category.code}`]
                          ? "border-red-500"
                          : "border-[hsl(var(--border))]",
                      )}
                    >
                      <option value="">{t("common.select")}</option>
                      {(category.values || []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {i18n.language === "ar" && v.name_ar
                            ? v.name_ar
                            : v.name}
                        </option>
                      ))}
                    </select>
                    {errors[`lookup:${category.code}`] && (
                      <p className="text-xs text-red-500">
                        {errors[`lookup:${category.code}`]}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          </div>

          {/* Basic Info */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {t("requests.basicInfo")}
            </h4>

            {/* Title - Auto-generated */}
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                {t("requests.title")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="request-title"
                  name="title"
                  type="text"
                  value={generatedTitle}
                  readOnly
                  placeholder={t("incidents.autoGeneratedTitle")}
                  className="w-full px-4 py-2 pe-10 bg-[hsl(var(--muted)/0.3)] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] cursor-not-allowed"
                />
                <svg
                  className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]"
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
              </div>
              <p className="text-xs text-[hsl(var(--muted-foreground))] italic mt-1">
                {t("incidents.autoGeneratedTitleHint")}
              </p>
              {errors.title && (
                <p className="text-xs text-red-500 mt-1">{errors.title}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                {t("requests.description")}
                {workflowRequiredFields.includes("description") && (
                  <span className="text-red-500 ms-1">*</span>
                )}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("requests.descriptionPlaceholder")}
                rows={3}
                className={cn(
                  "w-full px-4 py-3 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none",
                  errors.description
                    ? "border-red-500"
                    : "border-[hsl(var(--border))]",
                )}
              />
              {errors.description && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.description}
                </p>
              )}
            </div>
          </div>

          {/* Comment */}
          {(workflowRequiredFields.includes("comment") ||
            workflowOptionalFields.includes("comment")) && (
            <div>
              <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                {t("requests.comment")}
                {workflowRequiredFields.includes("comment") && (
                  <span className="text-red-500 ms-1">*</span>
                )}
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t("requests.commentPlaceholder")}
                rows={3}
                className={cn(
                  "w-full px-4 py-3 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none",
                  errors.comment
                    ? "border-red-500"
                    : "border-[hsl(var(--border))]",
                )}
              />
              {errors.comment && (
                <p className="text-xs text-red-500 mt-1">{errors.comment}</p>
              )}
            </div>
          )}

          {/* Channel */}
          {(workflowRequiredFields.includes("channel") ||
            workflowOptionalFields.includes("channel")) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Channel */}
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  <Radio className="w-3 h-3 inline me-1" />
                  {t("requests.channel")}
                  {workflowRequiredFields.includes("channel") ? (
                    <span className="text-red-500 ms-1">*</span>
                  ) : (
                    <span className="text-xs text-[hsl(var(--muted-foreground))] ms-1">
                      ({t("common.optional")})
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={channel}
                  disabled={isEdit}
                  onChange={(e) => setChannel(e.target.value)}
                  placeholder={t("requests.channelPlaceholder")}
                  className={cn(
                    "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-60",
                    errors.channel
                      ? "border-red-500"
                      : "border-[hsl(var(--border))]",
                  )}
                />
                {errors.channel && (
                  <p className="text-xs text-red-500 mt-1">{errors.channel}</p>
                )}
              </div>
            </div>
          )}

          {/* Source Incident (Optional) */}
          {(workflowRequiredFields.includes("source_incident_id") ||
            workflowOptionalFields.includes("source_incident_id")) && (
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                <FileText className="w-4 h-4" />
                {t("requests.sourceIncident")}
                <span className="text-xs text-[hsl(var(--muted-foreground))]">
                  ({t("common.optional")})
                </span>
              </h4>

              {sourceIncident ? (
                <div className="flex items-center justify-between p-3 bg-[hsl(var(--muted)/0.5)] rounded-lg border border-[hsl(var(--border))]">
                  <div>
                    <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                      {sourceIncident.incident_number}
                    </p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">
                      {sourceIncident.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isEdit}
                    onClick={() => setSourceIncident(null)}
                    className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors disabled:hidden"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    <input
                      type="text"
                      value={incidentSearch}
                      disabled={isEdit}
                      onChange={(e) => {
                        setIncidentSearch(e.target.value);
                        setShowIncidentSearch(true);
                      }}
                      onFocus={() => setShowIncidentSearch(true)}
                      placeholder={t("requests.searchSourceIncident")}
                      className="w-full pl-10 pr-4 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  {/* Search Results Dropdown */}
                  {showIncidentSearch && incidentSearchActive && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
                      {incidentsLoading ? (
                        <div className="p-4 text-center">
                          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
                        </div>
                      ) : searchedIncidents.length === 0 ? (
                        <div className="p-4 text-center text-sm text-[hsl(var(--muted-foreground))]">
                          {t("requests.noRequests")}
                        </div>
                      ) : (
                        searchedIncidents.map((incident) => (
                          <button
                            key={incident.id}
                            type="button"
                            onClick={() => handleSelectIncident(incident)}
                            className="w-full px-4 py-3 text-left hover:bg-[hsl(var(--muted)/0.5)] transition-colors border-b border-[hsl(var(--border))] last:border-b-0"
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                                  {incident.incident_number}
                                </p>
                                <p className="text-xs text-[hsl(var(--muted-foreground))] truncate max-w-[300px]">
                                  {incident.title}
                                </p>
                              </div>
                              <span
                                className="px-2 py-0.5 text-xs rounded-full"
                                style={{
                                  backgroundColor: incident.current_state?.color
                                    ? `${incident.current_state.color}20`
                                    : "hsl(var(--muted))",
                                  color:
                                    incident.current_state?.color ||
                                    "hsl(var(--foreground))",
                                }}
                              >
                                {incident.current_state?.name ||
                                  incident.record_type}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Workflow */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
              <Workflow className="w-4 h-4" />
              {t("requests.workflow")} <span className="text-red-500">*</span>
            </h4>

            {workflowsLoading ? (
              <div className="flex items-center justify-center py-4">
                <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredWorkflows.length === 0 ? (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2 text-blue-700">
                  <AlertTriangle className="w-4 h-4" />
                  <p className="text-xs">{t("requests.noWorkflows")}</p>
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  "space-y-1 max-h-48 overflow-y-auto border rounded-lg p-2",
                  errors.workflow
                    ? "border-red-500"
                    : "border-[hsl(var(--border))]",
                )}
              >
                {filteredWorkflows.map((workflow) => (
                  <button
                    key={workflow.id}
                    type="button"
                    disabled={isEdit}
                    onClick={() => setWorkflowId(workflow.id)}
                    className={cn(
                      "w-full p-2 rounded-lg text-left transition-colors text-sm disabled:cursor-not-allowed",
                      workflowId === workflow.id
                        ? "bg-blue-500/10 text-blue-700 border border-blue-500"
                        : "hover:bg-[hsl(var(--muted)/0.5)]",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          "w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                          workflowId === workflow.id
                            ? "border-blue-500 bg-blue-500"
                            : "border-[hsl(var(--muted-foreground))]",
                        )}
                      >
                        {workflowId === workflow.id && (
                          <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="truncate block">
                          {getLocalizedName(workflow)}
                        </span>
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">
                          {workflow.code}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {errors.workflow && (
              <p className="text-xs text-red-500">{errors.workflow}</p>
            )}
          </div>

          {/* Additional Details — other workflow-required/optional lookup fields (excluding PRIORITY which is in Matching Criteria) */}
          {[...workflowRequiredFields, ...workflowOptionalFields].some(
            (f) => f.startsWith("lookup:") && !f.startsWith("lookup:PRIORITY"),
          ) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {requestLookupCategories
                .filter((category) => {
                  const lookupFieldKey = `lookup:${category.code}`;
                  return (
                    category.code !== "PRIORITY" &&
                    (workflowRequiredFields.includes(lookupFieldKey as any) ||
                      workflowOptionalFields.includes(lookupFieldKey as any))
                  );
                })
                .map((category) => {
                  const lookupFieldKey = `lookup:${category.code}`;
                  const isRequired = workflowRequiredFields.includes(
                    lookupFieldKey as any,
                  );
                  return (
                    <div key={category.id} className="space-y-3">
                      <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                        <Tags className="w-4 h-4" />
                        {i18n.language === "ar"
                          ? category.name_ar || category.name
                          : category.name}
                        {isRequired && (
                          <span className="text-red-500 ms-1">*</span>
                        )}
                      </h4>
                      <select
                        value={lookupValues[category.id] || ""}
                        onChange={(e) =>
                          handleLookupChange(category.id, e.target.value)
                        }
                        className={cn(
                          "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                          errors[lookupFieldKey]
                            ? "border-red-500"
                            : "border-[hsl(var(--border))]",
                        )}
                      >
                        <option value="">{t("common.select")}</option>
                        {(category.values || []).map((v) => (
                          <option key={v.id} value={v.id}>
                            {i18n.language === "ar" && v.name_ar
                              ? v.name_ar
                              : v.name}
                          </option>
                        ))}
                      </select>
                      {errors[lookupFieldKey] && (
                        <p className="text-xs text-red-500">
                          {errors[lookupFieldKey]}
                        </p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}

          {/* Geolocation - full width if required or optional */}
          {(workflowRequiredFields.includes("geolocation") ||
            workflowOptionalFields.includes("geolocation")) && (
            <div>
              <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2 mb-3">
                <MapPin className="w-4 h-4" />
                {t("requests.geolocation")}
                {workflowRequiredFields.includes("geolocation") && (
                  <span className="text-red-500 ms-1">*</span>
                )}
              </h4>
              <LocationPicker
                value={
                  latitude !== undefined && longitude !== undefined
                    ? {
                        latitude,
                        longitude,
                        address,
                        city,
                        state,
                        country,
                        postal_code: postalCode,
                      }
                    : undefined
                }
                onChange={handleLocationChange}
                required
                error={errors.geolocation}
              />
            </div>
          )}

          {/* Assignment */}
          {(workflowRequiredFields.includes("department_id") ||
            workflowOptionalFields.includes("department_id") ||
            workflowRequiredFields.includes("assignee_id") ||
            workflowOptionalFields.includes("assignee_id") ||
            workflowRequiredFields.includes("due_date") ||
            workflowOptionalFields.includes("due_date")) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Department */}
              {(workflowRequiredFields.includes("department_id") ||
                workflowOptionalFields.includes("department_id")) && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    {t("requests.department")}
                    {workflowRequiredFields.includes("department_id") ? (
                      <span className="text-red-500 ms-1">*</span>
                    ) : (
                      <span className="text-xs text-[hsl(var(--muted-foreground))]">
                        ({t("common.optional")})
                      </span>
                    )}
                  </h4>

                  <select
                    value={selectedDepartment?.id || ""}
                    onChange={(e) => {
                      const dept = departments.find(
                        (d) => d.id === e.target.value,
                      );
                      setSelectedDepartment(dept || null);
                    }}
                    className={cn(
                      "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                      errors.department
                        ? "border-red-500"
                        : "border-[hsl(var(--border))]",
                    )}
                  >
                    <option value="">{t("requests.selectDepartment")}</option>
                    {flattenDepartments(departments).map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {"—".repeat(dept.level)} {dept.name}
                      </option>
                    ))}
                  </select>
                  {errors.department && (
                    <p className="text-xs text-red-500">{errors.department}</p>
                  )}
                </div>
              )}

              {/* Assignee */}
              {(workflowRequiredFields.includes("assignee_id") ||
                workflowOptionalFields.includes("assignee_id")) && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                    <User className="w-4 h-4" />
                    {t("requests.assignee")}
                    {workflowRequiredFields.includes("assignee_id") ? (
                      <span className="text-red-500 ms-1">*</span>
                    ) : (
                      <span className="text-xs text-[hsl(var(--muted-foreground))]">
                        ({t("common.optional")})
                      </span>
                    )}
                  </h4>

                  <select
                    value={selectedAssignee?.id || ""}
                    onChange={(e) => {
                      const user = users.find((u) => u.id === e.target.value);
                      setSelectedAssignee(user || null);
                    }}
                    className={cn(
                      "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                      errors.assignee
                        ? "border-red-500"
                        : "border-[hsl(var(--border))]",
                    )}
                  >
                    <option value="">{t("requests.selectAssignee")}</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.first_name} {user.last_name} ({user.username})
                      </option>
                    ))}
                  </select>
                  {errors.assignee && (
                    <p className="text-xs text-red-500">{errors.assignee}</p>
                  )}
                </div>
              )}

              {/* Due Date */}
              {(workflowRequiredFields.includes("due_date") ||
                workflowOptionalFields.includes("due_date")) && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {t("requests.dueDate")}
                    {workflowRequiredFields.includes("due_date") ? (
                      <span className="text-red-500 ms-1">*</span>
                    ) : (
                      <span className="text-xs text-[hsl(var(--muted-foreground))]">
                        ({t("common.optional")})
                      </span>
                    )}
                  </h4>
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={cn(
                      "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                      errors.due_date
                        ? "border-red-500"
                        : "border-[hsl(var(--border))]",
                    )}
                  />
                  {errors.due_date && (
                    <p className="text-xs text-red-500">{errors.due_date}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Attachments */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
              <Paperclip className="w-4 h-4" />
              {t("requests.attachments")}
              {(workflowRequiredFields.includes("attachments") ||
                workflowRequiredFields.includes("attachment")) && (
                <span className="text-red-500">*</span>
              )}
            </h4>

            <div className="space-y-4">
              {initialRequest?.attachments &&
                initialRequest.attachments.length > 0 && (
                  <div className="space-y-2">
                    {(initialRequest.attachments as any[]).map((att, index) => (
                      <div
                        key={`existing-${att.id || index}`}
                        className="flex items-center justify-between p-3 bg-[hsl(var(--muted)/0.5)] rounded-lg border border-[hsl(var(--border))]"
                      >
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                          <span className="text-sm text-[hsl(var(--foreground))] truncate max-w-[250px]">
                            {att.file_name || att.name || att.display_name}
                          </span>
                          {att.file_size && (
                            <span className="text-xs text-[hsl(var(--muted-foreground))]">
                              ({(att.file_size / 1024).toFixed(1)}{" "}
                              {t("common.kb")})
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              {attachments.length > 0 && (
                <div className="space-y-2">
                  {attachments.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-[hsl(var(--muted)/0.5)] rounded-lg border border-[hsl(var(--border))]"
                    >
                      <div className="flex items-center gap-2">
                        <Paperclip className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                        <span className="text-sm text-[hsl(var(--foreground))] truncate max-w-[250px]">
                          {file.name}
                        </span>
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">
                          ({(file.size / 1024).toFixed(1)} {t("common.kb")})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((_, i) => i !== index),
                          )
                        }
                        className="p-1 text-[hsl(var(--muted-foreground))] hover:text-red-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <label
                className={cn(
                  "flex items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors",
                  errors.attachments
                    ? "border-red-500"
                    : "border-[hsl(var(--border))]",
                )}
              >
                <Upload className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                <span className="text-sm text-[hsl(var(--muted-foreground))]">
                  {t("requests.clickToUpload")}
                </span>
                <input
                  type="file"
                  className="hidden"
                  multiple
                  accept={attachmentPolicy.accept}
                  onChange={async (e) => {
                    const files = await attachmentPolicy.filterFiles(
                      Array.from(e.target.files || []),
                      attachments.length,
                    );
                    if (files.length > 0) {
                      setAttachments((prev) => [...prev, ...files]);
                      if (errors.attachments) {
                        setErrors((prev) => ({ ...prev, attachments: "" }));
                      }
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              {errors.attachments && (
                <p className="text-xs text-red-500">{errors.attachments}</p>
              )}
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                {attachmentPolicy.hint}
              </p>
              <PolicyRejectedList policy={attachmentPolicy} />
            </div>
          </div>

          {/* Error Message */}
          {saveMutation.isError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-4 h-4" />
                <p className="text-sm">
                  {(saveMutation.error as Error)?.message ||
                    t("requests.createError")}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saveMutation.isPending}
            isLoading={saveMutation.isPending}
            leftIcon={
              !saveMutation.isPending ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : undefined
            }
          >
            {t(isEdit ? "common.save" : "requests.create")}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CreateRequestModal;
