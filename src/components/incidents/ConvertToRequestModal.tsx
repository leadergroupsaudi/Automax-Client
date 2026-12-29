import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  X,
  ChevronRight,
  ChevronLeft,
  Play,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Workflow,
  Tags,
  Paperclip,
  Upload,
  ArrowRight,
  PlusCircle,
  Link,
  Search,
  Star,
} from "lucide-react";
import { TreeSelect } from "../ui";
import { Button } from "@/ui/button";
import type { TreeSelectNode } from "../ui";
import { incidentApi, classificationApi, workflowApi } from "../../api/admin";
import type {
  IncidentDetail,
  AvailableTransition,
  Classification,
  ConvertToRequestRequest,
  Incident,
} from "../../types";
import { cn, getLocalizedDescription, getLocalizedName } from "@/lib/utils";
import { generateRecordTitle } from "@/utils/generateLocalizedTitle";
import i18n from "@/i18n";
import { useImageValidation } from "@/hooks/useImageValidation";
import {
  RejectedAttachmentsList,
  PolicyRejectedList,
} from "./RejectedAttachmentsList";
import { useAttachmentPolicy } from "../../hooks/useAttachmentPolicy";

interface ConvertToRequestModalProps {
  incident: IncidentDetail;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (
    requestId: string,
    requestNumber?: string,
    isLinked?: boolean,
  ) => void;
}

type Step = "transition" | "classification" | "workflow" | "review";

export const ConvertToRequestModal: React.FC<ConvertToRequestModalProps> = ({
  incident,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();

  // Step state
  const [currentStep, setCurrentStep] = useState<Step>("transition");

  // Transition state
  const [selectedTransition, setSelectedTransition] =
    useState<AvailableTransition | null>(null);
  const [transitionComment, setTransitionComment] = useState("");
  const [transitionAttachment, setTransitionAttachment] = useState<File | null>(
    null,
  );
  const imageValidation = useImageValidation();
  const attachmentPolicy = useAttachmentPolicy("internal");
  const { clearRejected: clearRejectedImages } = imageValidation;
  const [feedbackRating, setFeedbackRating] = useState<number>(0);
  const [feedbackComment, setFeedbackComment] = useState("");

  // Classification state
  const [classificationId, setClassificationId] = useState("");

  // Workflow state
  const [workflowId, setWorkflowId] = useState("");

  // Optional overrides
  // const [title, setTitle] = useState("");
  // const [description, setDescription] = useState("");

  // Convert type (existing or new request)
  const [convertType, setConvertType] = useState<"existing" | "new" | "">("");
  const [selectedRequest, setSelectedRequest] = useState<Incident | null>(null);
  const [requestSearch, setRequestSearch] = useState("");
  const [showRequestSearch, setShowRequestSearch] = useState(true);
  const [searchedRequests, setSearchedRequests] = useState<Incident[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  // Narrow the existing-request list to the incident's classification and location
  const [matchContext, setMatchContext] = useState(true);

  // Query for available transitions
  const { data: transitionsData } = useQuery({
    queryKey: ["incident", incident.id, "transitions"],
    queryFn: () => incidentApi.getAvailableTransitions(incident.id),
    enabled: isOpen,
  });

  // Query for request classifications
  const { data: classificationsData, isLoading: classificationsLoading } =
    useQuery({
      queryKey: ["classifications", "request"],
      queryFn: async () => {
        // Get both 'request' and 'both' types
        const [requestRes, bothRes] = await Promise.all([
          classificationApi.getTreeByType("request"),
          classificationApi.getTreeByType("both"),
        ]);
        const combined = [...(requestRes.data || []), ...(bothRes.data || [])];
        // Deduplicate by ID
        const unique = combined.filter(
          (item, index, self) =>
            index === self.findIndex((t) => t.id === item.id),
        );
        return { success: true, data: unique };
      },
      enabled: isOpen && currentStep === "classification",
    });

  // Query for request workflows
  const { data: workflowsData, isLoading: workflowsLoading } = useQuery({
    queryKey: ["workflows", "request"],
    queryFn: async () => {
      // Get both 'request' and 'both' types
      const [requestRes, bothRes] = await Promise.all([
        workflowApi.listByRecordType("request", true),
        workflowApi.listByRecordType("both", true),
      ]);
      const combined = [...(requestRes.data || []), ...(bothRes.data || [])];
      // Deduplicate by ID
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((t) => t.id === item.id),
      );
      return { success: true, data: unique };
    },
    enabled: isOpen && currentStep === "workflow",
  });

  const availableTransitions =
    transitionsData?.data?.filter((t) => t.can_execute) || [];
  const classifications = classificationsData?.data || [];
  const workflows = workflowsData?.data || [];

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

  // Helper to find classification by ID
  const findClassificationById = (
    items: Classification[],
    id: string,
  ): Classification | undefined => {
    for (const item of items) {
      if (item.id === id) return item;
      if (item.children && item.children.length > 0) {
        const found = findClassificationById(item.children, id);
        if (found) return found;
      }
    }
    return undefined;
  };

  const selectedClassification = classificationId
    ? findClassificationById(classifications, classificationId)
    : null;
  const selectedWorkflow = workflowId
    ? workflows.find((w) => w.id === workflowId)
    : null;

  // Filter workflows based on selected classification
  const filteredWorkflows = useMemo(() => {
    const requestWorkflows = workflows.filter((w) => w.is_active);

    if (!classificationId) {
      return requestWorkflows;
    }

    const matching = requestWorkflows.filter((w) => {
      const hasNoClassificationRestriction =
        !w.classifications || w.classifications.length === 0;

      if (hasNoClassificationRestriction) return true;

      return w.classifications?.some((c) => c.id === classificationId);
    });

    // If no workflows match the classification, show all workflows as fallback
    if (matching.length === 0) return requestWorkflows;
    return matching;
  }, [workflows, classificationId]);

  // Auto-select workflow when only one option available
  useEffect(() => {
    if (filteredWorkflows.length === 1 && !workflowId) {
      setWorkflowId(filteredWorkflows[0].id);
    } else if (
      workflowId &&
      !filteredWorkflows.find((w) => w.id === workflowId)
    ) {
      // Clear workflow if it's no longer in the filtered list
      setWorkflowId("");
    }
  }, [filteredWorkflows, workflowId]);

  // Auto-select classification and workflow when existing request is selected
  useEffect(() => {
    if (convertType === "existing" && selectedRequest) {
      if (selectedRequest.classification?.id) {
        setClassificationId(selectedRequest.classification.id);
      }
      if (selectedRequest.workflow?.id) {
        setWorkflowId(selectedRequest.workflow.id);
      }
    }
  }, [convertType, selectedRequest]);

  // Debounced search for requests
  useEffect(() => {
    if (!isOpen) return;
    // Set on cleanup so a slow response for outdated filters can't overwrite newer results
    let cancelled = false;
    const timer = setTimeout(async () => {
      // Always load requests - show all if search is empty, or filter by search
      setRequestsLoading(true);
      try {
        const params: any = {
          record_type: "request",
          limit: 20,
          exclude_closed: true,
        };
        if (matchContext) {
          if (incident.classification?.id) {
            params.classification_ids = [incident.classification.id];
          }
          if (incident.location?.id) {
            params.location_ids = [incident.location.id];
          }
        }
        if (requestSearch && requestSearch.length >= 2) {
          params.search = requestSearch;
        }
        const response = await incidentApi.list(params);
        if (cancelled) return;
        setSearchedRequests(response.data || []);
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to search requests:", error);
        setSearchedRequests([]);
      } finally {
        if (!cancelled) setRequestsLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    isOpen,
    requestSearch,
    matchContext,
    incident.classification?.id,
    incident.location?.id,
  ]);

  // Convert mutation
  const convertMutation = useMutation({
    mutationFn: async (data: ConvertToRequestRequest) => {
      // If attachment, upload first
      if (transitionAttachment && selectedTransition) {
        await incidentApi.uploadAttachment(incident.id, transitionAttachment);
      }

      return incidentApi.convertToRequest(incident.id, {
        ...data,
      });
    },
    onSuccess: (result) => {
      if (convertType === "existing" && selectedRequest) {
        onSuccess(selectedRequest.id, selectedRequest.incident_number, true);
        return;
      }
      if (result.data?.new_request?.id) {
        onSuccess(
          result.data.new_request.id,
          result.data.new_request.incident_number,
          false,
        );
      }
    },
  });

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep("transition");
      setSelectedTransition(null);
      setTransitionComment("");
      setTransitionAttachment(null);
      clearRejectedImages();
      setFeedbackRating(0);
      setFeedbackComment("");
      setClassificationId("");
      setWorkflowId("");
      // setTitle("");
      // setDescription("");
      setConvertType("");
      setSelectedRequest(null);
      setRequestSearch("");
      setShowRequestSearch(true);
      setSearchedRequests([]);
    }
  }, [isOpen, clearRejectedImages]);

  const allSteps: { key: Step; label: string; icon: React.ReactNode }[] = [
    {
      key: "transition",
      label: t("requests.stepTransition"),
      icon: <Play className="w-4 h-4" />,
    },
    {
      key: "classification",
      label: t("requests.stepClassification"),
      icon: <Tags className="w-4 h-4" />,
    },
    {
      key: "workflow",
      label: t("requests.stepWorkflow"),
      icon: <Workflow className="w-4 h-4" />,
    },
    {
      key: "review",
      label: t("requests.stepReview"),
      icon: <FileText className="w-4 h-4" />,
    },
  ];
  const steps = allSteps.filter(
    (step) => convertType !== "new" || step.key !== "transition",
  );

  const currentStepIndex = steps.findIndex((s) => s.key === currentStep);

  const canProceed = () => {
    switch (currentStep) {
      case "transition":
        // Transition is optional, but if selected, validate requirements
        if (selectedTransition) {
          const requiresComment = selectedTransition.requirements?.some(
            (r) => r.requirement_type === "comment" && r.is_mandatory,
          );
          const requiresAttachment = selectedTransition.requirements?.some(
            (r) => r.requirement_type === "attachment" && r.is_mandatory,
          );
          const requiresFeedback = selectedTransition.requirements?.some(
            (r) => r.requirement_type === "feedback" && r.is_mandatory,
          );
          if (imageValidation.isValidating) return false;
          if (requiresComment && !transitionComment.trim()) return false;
          if (requiresAttachment && !transitionAttachment) return false;
          if (requiresFeedback && feedbackRating === 0) return false;
        }
        return convertType !== "";
      case "classification":
        if (convertType === "") return false;
        // Classification not required if linking to existing request
        if (convertType === "existing") return true;
        return !!classificationId;
      case "workflow":
        if (convertType === "") return false;
        // Workflow not required if linking to existing request
        if (convertType === "existing") return true;
        return !!workflowId;
      case "review":
        if (convertType === "") return false;
        // Feedback is mandatory
        if (!feedbackComment.trim()) return false;
        // For existing request, need selectedRequest
        if (convertType === "existing") return !!selectedRequest;
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      setCurrentStep(steps[nextIndex].key);
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex].key);
    }
  };

  const handleConvert = () => {
    if (convertType === "") return;
    // For existing request, require selected request
    if (convertType === "existing" && !selectedRequest) return;

    const request: ConvertToRequestRequest = {
      classification_id:
        selectedRequest?.classification?.id || classificationId,
      workflow_id: selectedRequest?.workflow?.id || workflowId,
      transition_id: selectedTransition?.transition.id,
      transition_comment: transitionComment || undefined,
      feedback: {
        rating: 0,
        comment: feedbackComment,
      },
      existing_request_id:
        convertType === "existing" && selectedRequest
          ? selectedRequest.id
          : undefined,
    };

    convertMutation.mutate(request);
  };

  if (!isOpen) return null;

  const generatedTitle = generateRecordTitle({
    classification: incident.classification,
    location: incident.location,
    city: incident.city,
    address: incident.address,
  });

  return (
    <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-2xl w-full animate-scale-in max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
          <div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
              {t("requests.convertToRequest")}
            </h3>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              {incident.incident_number} - {generatedTitle || incident.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <React.Fragment key={step.key}>
                <div
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg transition-colors",
                    currentStep === step.key
                      ? "bg-[hsl(var(--primary))] text-white"
                      : index < currentStepIndex
                        ? "bg-green-100 text-green-700"
                        : "text-[hsl(var(--muted-foreground))]",
                  )}
                >
                  {index < currentStepIndex ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    step.icon
                  )}
                  <span className="text-sm font-medium hidden sm:inline">
                    {step.label}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Convert Type Toggle */}
        <div className="px-6 py-4 border-b border-[hsl(var(--border))] flex items-center gap-3">
          <label className="group relative w-full cursor-pointer">
            <input
              type="radio"
              name="convertRequest"
              value="existing"
              className="peer hidden"
              disabled={convertType === "new"}
              checked={convertType === "existing"}
              onChange={(e) =>
                setConvertType(e.target.value as "existing" | "new")
              }
            />
            <div
              className="bg-background border rounded-lg p-3 flex gap-3 items-start transition-all
              peer-checked:border-[hsl(var(--primary))] peer-checked:ring-2 peer-checked:ring-[hsl(var(--primary)/0.3)] peer-disabled:opacity-50 peer-disabled:cursor-not-allowed hover:border-[hsl(var(--primary))]"
            >
              <Link className="w-5 h-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
              <div>
                <p className="font-medium text-[hsl(var(--foreground))]">
                  {t("requests.existingRequest")}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("requests.linkIncidentToAnExistingRequest")}
                </p>
              </div>
            </div>
            {convertType === "new" && (
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-0 top-full z-50 mt-2 w-64 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--popover))] p-2 text-xs text-[hsl(var(--popover-foreground))] shadow-md group-hover:visible"
              >
                {t("requests.convertTypeLockedTooltip")}
              </span>
            )}
          </label>

          <label className="group relative w-full cursor-pointer">
            <input
              type="radio"
              name="convertRequest"
              value="new"
              className="peer hidden"
              disabled={convertType === "existing"}
              checked={convertType === "new"}
              onChange={() => {
                setConvertType("new");
                setCurrentStep("classification");
              }}
            />
            <div
              className="bg-background border rounded-lg p-3 flex gap-3 items-start transition-all
              peer-checked:border-[hsl(var(--primary))] peer-checked:ring-2 peer-checked:ring-[hsl(var(--primary)/0.3)] peer-disabled:opacity-50 peer-disabled:cursor-not-allowed hover:border-[hsl(var(--primary))]"
            >
              <PlusCircle className="w-5 h-5 text-[hsl(var(--muted-foreground))] mt-0.5" />
              <div>
                <p className="font-medium text-[hsl(var(--foreground))]">
                  {t("requests.newRequest")}
                </p>
                <p className="text-xs text-[hsl(var(--muted-foreground))]">
                  {t("requests.createANewRequest")}
                </p>
              </div>
            </div>
            {convertType === "existing" && (
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-0 top-full z-50 mt-2 w-64 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--popover))] p-2 text-xs text-[hsl(var(--popover-foreground))] shadow-md group-hover:visible"
              >
                {t("requests.convertTypeLockedTooltip")}
              </span>
            )}
          </label>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Step 1: Transition */}
          {currentStep === "transition" && (
            <div className="space-y-4">
              {convertType === "" ? (
                <p className="py-8 text-center text-sm text-[hsl(var(--muted-foreground))]">
                  {t(
                    "requests.selectRequestType",
                    "Select a request type to continue.",
                  )}
                </p>
              ) : convertType === "existing" ? (
                <>
                  <div>
                    <h4 className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("requests.selectExistingRequest")}
                    </h4>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
                      {t("requests.existingRequestDescription")}
                    </p>
                  </div>

                  <label className="flex items-center gap-2 text-sm text-[hsl(var(--foreground))]">
                    <input
                      type="checkbox"
                      checked={matchContext}
                      onChange={(e) => setMatchContext(e.target.checked)}
                    />
                    {t(
                      "requests.matchClassificationLocation",
                      "Only show requests with the same classification and location",
                    )}
                  </label>

                  {selectedRequest ? (
                    <div className="flex items-center justify-between p-4 bg-[hsl(var(--muted)/0.5)] rounded-lg border border-[hsl(var(--border))]">
                      <div>
                        <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                          {selectedRequest.incident_number}
                        </p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))]">
                          {selectedRequest.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRequest(null);
                          setShowRequestSearch(true);
                        }}
                        className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))] pointer-events-none z-10" />
                      <input
                        type="text"
                        value={requestSearch}
                        onChange={(e) => {
                          setRequestSearch(e.target.value);
                          setShowRequestSearch(true);
                        }}
                        onFocus={() => setShowRequestSearch(true)}
                        placeholder={t("incidents.searchRequests")}
                        className="w-full pl-10 pr-4 py-3 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
                      />

                      {showRequestSearch && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-lg shadow-lg z-20 max-h-60 overflow-y-auto">
                          {requestsLoading ? (
                            <div className="p-4 text-center">
                              <div className="w-5 h-5 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin mx-auto" />
                            </div>
                          ) : searchedRequests.length === 0 ? (
                            <div className="p-4 text-center text-sm text-[hsl(var(--muted-foreground))]">
                              {t("requests.noRequests")}
                            </div>
                          ) : (
                            searchedRequests.map((req) => (
                              <button
                                key={req.id}
                                type="button"
                                onClick={() => {
                                  setSelectedRequest(req);
                                  setRequestSearch("");
                                  setShowRequestSearch(false);
                                }}
                                className="w-full px-4 py-3 text-left hover:bg-[hsl(var(--muted)/0.5)] transition-colors border-b border-[hsl(var(--border))] last:border-b-0"
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                                      {req.incident_number}
                                    </p>
                                    <p className="text-xs text-[hsl(var(--muted-foreground))] truncate max-w-[300px]">
                                      {req.title}
                                    </p>
                                  </div>
                                  <span
                                    className="px-2 py-0.5 text-xs rounded-full"
                                    style={{
                                      backgroundColor: req.current_state?.color
                                        ? `${req.current_state.color}20`
                                        : "hsl(var(--muted))",
                                      color:
                                        req.current_state?.color ||
                                        "hsl(var(--foreground))",
                                    }}
                                  >
                                    {getLocalizedName(req.current_state) ||
                                      req.record_type}
                                  </span>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <h4 className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                      {t("requests.selectTransition")}
                    </h4>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
                      {t("requests.transitionDescription")}
                    </p>
                  </div>

                  {availableTransitions.length === 0 ? (
                    <div className="p-4 bg-[hsl(var(--muted)/0.5)] rounded-lg text-center">
                      <p className="text-sm text-[hsl(var(--muted-foreground))]">
                        {t("requests.noTransitionsAvailable")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* No transition option */}
                      <button
                        onClick={() => setSelectedTransition(null)}
                        className={cn(
                          "w-full p-4 rounded-lg border-2 text-left transition-colors",
                          !selectedTransition
                            ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                            : "border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.5)]",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                              !selectedTransition
                                ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]"
                                : "border-[hsl(var(--muted-foreground))]",
                            )}
                          >
                            {!selectedTransition && (
                              <CheckCircle2 className="w-3 h-3 text-white" />
                            )}
                          </div>
                          <span className="font-medium text-[hsl(var(--foreground))]">
                            {t("requests.skipTransition")}
                          </span>
                        </div>
                      </button>

                      {availableTransitions.map((transition) => (
                        <button
                          key={transition.transition.id}
                          onClick={() => setSelectedTransition(transition)}
                          className={cn(
                            "w-full p-4 rounded-lg border-2 text-left transition-colors",
                            selectedTransition?.transition.id ===
                              transition.transition.id
                              ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                              : "border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.5)]",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div
                                className={cn(
                                  "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                                  selectedTransition?.transition.id ===
                                    transition.transition.id
                                    ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]"
                                    : "border-[hsl(var(--muted-foreground))]",
                                )}
                              >
                                {selectedTransition?.transition.id ===
                                  transition.transition.id && (
                                  <CheckCircle2 className="w-3 h-3 text-white" />
                                )}
                              </div>
                              <span className="font-medium text-[hsl(var(--foreground))]">
                                {getLocalizedName(transition.transition)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-sm">
                              <span
                                className="px-2 py-0.5 rounded-full text-xs font-medium"
                                style={{
                                  backgroundColor: transition.transition
                                    .from_state?.color
                                    ? `${transition.transition.from_state.color}20`
                                    : "hsl(var(--muted))",
                                  color:
                                    transition.transition.from_state?.color ||
                                    "hsl(var(--foreground))",
                                }}
                              >
                                {getLocalizedName(
                                  transition.transition.from_state,
                                )}
                              </span>
                              <ArrowRight className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                              <span
                                className="px-2 py-0.5 rounded-full text-xs font-medium"
                                style={{
                                  backgroundColor: transition.transition
                                    .to_state?.color
                                    ? `${transition.transition.to_state.color}20`
                                    : "hsl(var(--muted))",
                                  color:
                                    transition.transition.to_state?.color ||
                                    "hsl(var(--foreground))",
                                }}
                              >
                                {getLocalizedName(
                                  transition.transition.to_state,
                                )}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Transition Requirements */}
                  {selectedTransition &&
                    selectedTransition.requirements &&
                    selectedTransition.requirements.length > 0 && (
                      <div className="space-y-4 mt-4 pt-4 border-t border-[hsl(var(--border))]">
                        {/* Feedback */}
                        {selectedTransition.requirements.some(
                          (r) => r.requirement_type === "feedback",
                        ) && (
                          <div>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                              {t("incidents.feedback")}
                              {selectedTransition.requirements.some(
                                (r) =>
                                  r.requirement_type === "feedback" &&
                                  r.is_mandatory,
                              ) && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            <div className="p-4 bg-[hsl(var(--muted)/0.5)] rounded-lg space-y-3">
                              <div>
                                <span className="text-sm text-[hsl(var(--muted-foreground))] mb-2 block">
                                  {t("incidents.rateExperience")}
                                </span>
                                <div className="flex gap-1">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() => setFeedbackRating(star)}
                                      className={`p-1 transition-colors ${
                                        star <= feedbackRating
                                          ? "text-yellow-400"
                                          : "text-[hsl(var(--muted-foreground))] hover:text-yellow-300"
                                      }`}
                                    >
                                      <Star
                                        className="w-6 h-6"
                                        fill={
                                          star <= feedbackRating
                                            ? "currentColor"
                                            : "none"
                                        }
                                      />
                                    </button>
                                  ))}
                                  {feedbackRating > 0 && (
                                    <span className="ml-2 text-sm text-[hsl(var(--muted-foreground))] self-center">
                                      {feedbackRating}/5
                                    </span>
                                  )}
                                </div>
                              </div>
                              <textarea
                                value={feedbackComment}
                                onChange={(e) =>
                                  setFeedbackComment(e.target.value)
                                }
                                placeholder={t(
                                  "incidents.feedbackCommentPlaceholder",
                                )}
                                rows={2}
                                className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none"
                              />
                            </div>
                          </div>
                        )}

                        {/* Attachment */}
                        {selectedTransition.requirements.some(
                          (r) => r.requirement_type === "attachment",
                        ) && (
                          <div>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                              {t("incidents.attachment")}
                              {selectedTransition.requirements.some(
                                (r) =>
                                  r.requirement_type === "attachment" &&
                                  r.is_mandatory,
                              ) && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            {transitionAttachment ? (
                              <div className="flex items-center justify-between p-3 bg-[hsl(var(--muted)/0.5)] rounded-lg">
                                <div className="flex items-center gap-2">
                                  <Paperclip className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                                  <span className="text-sm text-[hsl(var(--foreground))] truncate max-w-[200px]">
                                    {transitionAttachment.name}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setTransitionAttachment(null)}
                                  className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-[hsl(var(--border))] rounded-lg cursor-pointer hover:border-[hsl(var(--primary))] hover:bg-[hsl(var(--muted)/0.3)] transition-colors">
                                <Upload className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                                <span className="text-sm text-[hsl(var(--muted-foreground))]">
                                  {imageValidation.isValidating
                                    ? t(
                                        "incidents.validatingImages",
                                        "Checking photos...",
                                      )
                                    : t("incidents.clickToUpload")}
                                </span>
                                <input
                                  type="file"
                                  className="hidden"
                                  accept={attachmentPolicy.accept}
                                  disabled={imageValidation.isValidating}
                                  onChange={async (e) => {
                                    const input = e.target;
                                    const file = input.files?.[0];
                                    input.value = "";
                                    if (!file) return;
                                    const allowed =
                                      await attachmentPolicy.filterFiles([
                                        file,
                                      ]);
                                    if (allowed.length === 0) return;
                                    const { valid } =
                                      await imageValidation.validate(allowed);
                                    if (valid[0])
                                      setTransitionAttachment(valid[0]);
                                  }}
                                />
                              </label>
                            )}
                            <div className="mt-2">
                              <p className="text-xs text-[hsl(var(--muted-foreground))] mb-2">
                                {attachmentPolicy.hint}
                              </p>
                              <PolicyRejectedList policy={attachmentPolicy} />
                              <RejectedAttachmentsList
                                items={imageValidation.rejected}
                                onDismiss={imageValidation.clearRejected}
                              />
                            </div>
                          </div>
                        )}

                        {/* Comment */}
                        {selectedTransition.requirements.some(
                          (r) => r.requirement_type === "comment",
                        ) && (
                          <div>
                            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                              {t("incidents.comment")}
                              {selectedTransition.requirements.some(
                                (r) =>
                                  r.requirement_type === "comment" &&
                                  r.is_mandatory,
                              ) && <span className="text-red-500 ml-1">*</span>}
                            </label>
                            <textarea
                              value={transitionComment}
                              onChange={(e) =>
                                setTransitionComment(e.target.value)
                              }
                              placeholder={t(
                                "incidents.addCommentForTransition",
                              )}
                              rows={3}
                              className="w-full px-4 py-3 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none"
                            />
                          </div>
                        )}
                      </div>
                    )}
                </>
              )}
            </div>
          )}

          {/* Step 2: Classification */}
          {currentStep === "classification" && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("requests.selectClassification")}
                </h4>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
                  {t("requests.classificationDescription")}
                </p>
              </div>

              {classificationsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : classifications.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center gap-2 text-amber-700">
                    <AlertTriangle className="w-5 h-5" />
                    <p className="text-sm">
                      {t("requests.noRequestClassifications")}
                    </p>
                  </div>
                </div>
              ) : (
                <TreeSelect
                  data={classificationTreeData}
                  value={classificationId}
                  onChange={(id) => setClassificationId(id)}
                  placeholder={t("requests.selectClassificationPlaceholder")}
                  leafOnly={true}
                  emptyMessage={t("requests.noRequestClassifications")}
                  maxHeight="350px"
                />
              )}
            </div>
          )}

          {/* Step 3: Workflow */}
          {currentStep === "workflow" && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("requests.selectWorkflow")}
                </h4>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
                  {t("requests.workflowDescription")}
                </p>
              </div>

              {workflowsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 border-2 border-[hsl(var(--primary))] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : filteredWorkflows.length === 0 ? (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center gap-2 text-amber-700">
                    <AlertTriangle className="w-5 h-5" />
                    <p className="text-sm">
                      {t("requests.noRequestWorkflows")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {filteredWorkflows.map((workflow) => (
                    <button
                      key={workflow.id}
                      onClick={() => setWorkflowId(workflow.id)}
                      className={cn(
                        "w-full p-4 rounded-lg border-2 text-left transition-colors",
                        workflowId === workflow.id
                          ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.05)]"
                          : "border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.5)]",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5",
                            workflowId === workflow.id
                              ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]"
                              : "border-[hsl(var(--muted-foreground))]",
                          )}
                        >
                          {workflowId === workflow.id && (
                            <CheckCircle2 className="w-3 h-3 text-white" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[hsl(var(--foreground))]">
                              {getLocalizedName(workflow)}
                            </span>
                            <span className="px-2 py-0.5 text-xs rounded bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]">
                              {workflow.code}
                            </span>
                            <span className="px-2 py-0.5 text-xs rounded bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]">
                              {workflow.record_type}
                            </span>
                          </div>
                          {workflow.description && (
                            <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
                              {getLocalizedDescription(workflow)}
                            </p>
                          )}
                          {workflow.states && workflow.states.length > 0 && (
                            <div className="flex items-center gap-1 mt-2 flex-wrap">
                              {workflow.states.slice(0, 5).map((state, idx) => (
                                <React.Fragment key={state.id}>
                                  <span
                                    className="px-2 py-0.5 text-xs rounded"
                                    style={{
                                      backgroundColor: state.color
                                        ? `${state.color}20`
                                        : "hsl(var(--muted))",
                                      color:
                                        state.color || "hsl(var(--foreground))",
                                    }}
                                  >
                                    {getLocalizedName(state)}
                                  </span>
                                  {idx <
                                    Math.min(workflow.states!.length, 5) -
                                      1 && (
                                    <ChevronRight className="w-3 h-3 text-[hsl(var(--muted-foreground))]" />
                                  )}
                                </React.Fragment>
                              ))}
                              {workflow.states.length > 5 && (
                                <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                  +{workflow.states.length - 5}{" "}
                                  {t("profile.more")}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Review */}
          {currentStep === "review" && (
            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                  {t("requests.reviewConversion")}
                </h4>
                <p className="text-sm text-[hsl(var(--muted-foreground))] mb-4">
                  {t("requests.reviewDescription")}
                </p>
              </div>

              {/* Summary */}
              <div className="bg-[hsl(var(--muted)/0.3)] rounded-lg p-4 space-y-4">
                <div>
                  <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase">
                    {t("requests.sourceIncident")}
                  </span>
                  <p className="text-sm text-[hsl(var(--foreground))] font-medium">
                    {incident.incident_number} - {incident.title}
                  </p>
                </div>

                {convertType === "existing" && selectedRequest && (
                  <div>
                    <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase">
                      {t("requests.existingRequest")}
                    </span>
                    <p className="text-sm text-[hsl(var(--foreground))]">
                      {selectedRequest.incident_number} -{" "}
                      {selectedRequest.title}
                    </p>
                  </div>
                )}

                {selectedTransition && (
                  <div>
                    <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase">
                      {t("requests.transition")}
                    </span>
                    <p className="text-sm text-[hsl(var(--foreground))]">
                      {getLocalizedName(selectedTransition.transition)}:{" "}
                      {getLocalizedName(
                        selectedTransition.transition.from_state,
                      )}{" "}
                      →{" "}
                      {getLocalizedName(selectedTransition.transition.to_state)}
                    </p>
                  </div>
                )}

                <div>
                  <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase">
                    {t("requests.classification")}
                  </span>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {getLocalizedName(selectedClassification) ||
                      getLocalizedName(selectedRequest?.classification) ||
                      "—"}
                  </p>
                </div>

                <div>
                  <span className="text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase">
                    {t("requests.workflow")}
                  </span>
                  <p className="text-sm text-[hsl(var(--foreground))]">
                    {getLocalizedName(selectedWorkflow) ||
                      getLocalizedName(selectedRequest?.workflow) ||
                      "—"}{" "}
                    (
                    {selectedWorkflow?.code ||
                      selectedRequest?.workflow?.code ||
                      "—"}
                    )
                  </p>
                </div>
              </div>

              {/* Mandatory Feedback */}
              <div className="space-y-4">
                <h5 className="text-sm font-medium text-[hsl(var(--foreground))]">
                  {t("requests.feedback")}{" "}
                  <span className="text-red-500">*</span>
                </h5>
                <div className="p-4 bg-[hsl(var(--muted)/0.5)] rounded-lg">
                  <textarea
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder={t("incidents.feedbackCommentPlaceholder")}
                    rows={3}
                    className="w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] resize-none"
                  />
                </div>
              </div>

              {/* Warning */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-700">
                    <p className="font-medium">
                      {t("requests.conversionWarning")}
                    </p>
                    <p className="mt-1">
                      {t("requests.conversionWarningDetails")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
          <Button
            className="text-muted-foreground"
            size="xl"
            variant="ghost"
            onClick={currentStepIndex === 0 ? onClose : handleBack}
            icon={
              currentStepIndex > 0 ? (
                <ChevronLeft className="w-4 h-4" />
              ) : undefined
            }
          >
            {currentStepIndex === 0 ? t("common.cancel") : t("common.back")}
          </Button>

          {currentStep === "review" ? (
            <Button
              size="xl"
              onClick={handleConvert}
              disabled={!canProceed() || convertMutation.isPending}
              loading={convertMutation.isPending}
              icon={
                !convertMutation.isPending ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : undefined
              }
            >
              {t("requests.convert")}
            </Button>
          ) : (
            <Button size="xl" onClick={handleNext} disabled={!canProceed()}>
              {t("common.next")}
              {<ChevronRight className="w-4 h-4" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConvertToRequestModal;
