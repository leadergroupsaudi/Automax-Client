import React, { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Tags,
  User,
  Radio,
  Calendar,
  Target,
  Mail,
  MessageSquare,
  Languages,
} from "lucide-react";
import { Button } from "../ui";
import MultiTreeSelect from "../ui/MultiTreeSelect";
import type { TreeNode } from "../ui/HierarchicalTreeSelect";
import {
  classificationApi,
  userApi,
  // locationApi,
  escalationApi,
  notificationTemplateApi,
} from "../../api/admin";
import type {
  Classification,
  User as UserType,
  CreateEscalationRequest,
  NotificationTemplate,
} from "../../types";
import { cn } from "@/lib/utils";
import { useAuthStore } from "../../stores/authStore";
import MultiSelect from "../ui/MultiSelect";
import Select from "../ui/SelectInput";
import { toast } from "sonner";
import TargetPicker from "./TargetPicker";
import type { TargetEntry } from "./TargetPicker";
import { toTargetRequests, fromBackendTarget } from "./targetUtils";

interface CreateEscalationProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (id: string) => void;
  editData?: any;
}

export const CreateEscalationModal: React.FC<CreateEscalationProps> = ({
  isOpen,
  onClose,
  onSuccess,
  editData,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  // Form state
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("");
  const [classificationIds, setClassificationIds] = useState<string[]>([]);
  const [locationId, setLocationId] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<UserType[]>([]);
  const [targets, setTargets] = useState<TargetEntry[]>([]);
  const [frequency, setFrequency] = useState("daily");
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [emailTemplateCode, setEmailTemplateCode] = useState("");
  const [smsTemplateCode, setSmsTemplateCode] = useState("");
  const [language, setLanguage] = useState("en");
  const [isActive, setIsActive] = useState(true);
  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Query for incidents classifications
  const { data: classificationsData, isLoading: classificationsLoading } =
    useQuery({
      queryKey: ["classifications", "incident"],
      queryFn: async () => {
        // Get 'incidents', 'both', and 'all' types
        const [incidentRes, bothRes, allRes] = await Promise.all([
          classificationApi.getTreeByType("incident"),
          classificationApi.getTreeByType("both"),
          classificationApi.getTreeByType("all"),
        ]);
        const combined = [
          ...(incidentRes.data || []),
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

  // Query for users (potential assignees).
  // MultiSelect below filters client-side over whatever is fetched here, so every
  // page must be pulled in — a fixed limit silently hides users past the cutoff
  // as the user base grows.
  const { data: usersData } = useQuery({
    queryKey: ["users", "escalation-group-picker"],
    queryFn: async () => {
      const pageSize = 200;
      const first = await userApi.list(1, pageSize);
      let all = first.data;
      for (let page = 2; page <= first.total_pages; page++) {
        const next = await userApi.list(page, pageSize);
        all = all.concat(next.data);
      }
      return { ...first, data: all };
    },
    enabled: isOpen,
  });

  const { data: emailTemplatesData } = useQuery({
    queryKey: ["notification-templates", "email", "escalation"],
    queryFn: () =>
      notificationTemplateApi.list({
        channel: "email",
        action_type: "escalation",
        is_active: true,
      }),
    enabled: isOpen,
  });

  const { data: smsTemplatesData } = useQuery({
    queryKey: ["notification-templates", "sms", "escalation"],
    queryFn: () =>
      notificationTemplateApi.list({
        channel: "sms",
        action_type: "escalation",
        is_active: true,
      }),
    enabled: isOpen,
  });

  const emailTemplates: NotificationTemplate[] = emailTemplatesData?.data || [];
  const smsTemplates: NotificationTemplate[] = smsTemplatesData?.data || [];

  // Query for locations
  // const { data: locationsData } = useQuery({
  //   queryKey: ["locations", "tree"],
  //   queryFn: () => locationApi.getTree(),
  //   enabled: isOpen,
  // });

  const rawClassifications = classificationsData?.data || [];
  // Only offer active users as new escalation recipients; an already-selected
  // user who was later deactivated is still preserved via the "invisible" merge below.
  const users = (usersData?.data || []).filter((u) => u.is_active);
  // const rawLocations = locationsData?.data || [];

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
  // const locations = useMemo(() => {
  //   if (!user || user.is_super_admin) return rawLocations;
  //   if (!user.locations || user.locations.length === 0) return rawLocations;

  //   const userLocationIds = new Set(user.locations.map((l) => l.id));

  //   const hasUserAccess = (node: any): boolean => {
  //     if (userLocationIds.has(node.id)) return true;
  //     if (node.children && node.children.length > 0) {
  //       return node.children.some((child: any) => hasUserAccess(child));
  //     }
  //     return false;
  //   };

  //   const filterByUserAccess = (nodes: any[]): any[] => {
  //     return nodes
  //       .map((node) => {
  //         if (!hasUserAccess(node)) return null;
  //         const filteredNode = {
  //           ...node,
  //           children:
  //             node.children && node.children.length > 0
  //               ? filterByUserAccess(node.children)
  //               : undefined,
  //         };
  //         return filteredNode;
  //       })
  //       .filter(Boolean);
  //   };

  //   return filterByUserAccess(rawLocations);
  // }, [rawLocations, user]);

  // Convert classifications to TreeNode format for MultiTreeSelect
  const classificationTreeData: TreeNode[] = useMemo(() => {
    const convertToTreeNode = (items: Classification[]): TreeNode[] => {
      return items.map((item) => ({
        id: item.id,
        name: item.name,
        children:
          item.children && item.children.length > 0
            ? convertToTreeNode(item.children)
            : undefined,
      }));
    };
    return convertToTreeNode(classifications);
  }, [classifications]);

  //   useEffect(() => {
  //     const parts: string[] = [];

  //     // Add classification name
  //     if (classificationId) {
  //       const findClassificationName = (
  //         nodes: Classification[],
  //         id: string,
  //       ): string | null => {
  //         for (const node of nodes) {
  //           if (node.id === id) return node.name;
  //           if (node.children) {
  //             const found = findClassificationName(node.children, id);
  //             if (found) return found;
  //           }
  //         }
  //         return null;
  //       };
  //       const classificationName = findClassificationName(
  //         classifications,
  //         classificationId,
  //       );
  //       if (classificationName) parts.push(classificationName);
  //     }

  //     // Add location name
  //     if (locationId) {
  //       const findLocationName = (nodes: any[], id: string): string | null => {
  //         for (const node of nodes) {
  //           if (node.id === id) return node.name;
  //           if (node.children) {
  //             const found = findLocationName(node.children, id);
  //             if (found) return found;
  //           }
  //         }
  //         return null;
  //       };
  //       const locationName = findLocationName(locations, locationId);
  //       if (locationName) parts.push(locationName);
  //     }

  //     // Add geolocation area/address if available

  //     // Generate title from parts
  //     if (parts.length > 0) {
  //       const generatedTitle = parts.join(" - ");
  //       setTitle(generatedTitle);
  //     }
  //   }, [classificationId, locationId, classifications, locations]);

  // Create request mutation
  const createMutation = useMutation({
    mutationFn: async ({ data }: { data: CreateEscalationRequest }) => {
      const response = await escalationApi.create(data);
      return response;
    },
    onSuccess: (result) => {
      if (result.data?.id) {
        onSuccess(result.data.id);
        toast.success(t("escalation.createdSuccess"));
      }
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || t("escalation.createError"));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: CreateEscalationRequest) =>
      escalationApi.update(editData?.id, data),
    onSuccess: (result) => {
      toast.success(t("escalation.updatedSuccess"));
      queryClient.invalidateQueries({ queryKey: ["admin", "escalations"] });
      onSuccess(result.data.id);
      onClose();
    },
    onError: (err: Error) => {
      toast.error(err.message || t("escalation.updateError"));
    },
  });

  useEffect(() => {
    if (!isOpen) return;

    if (editData) {
      setTitle(editData.name ?? "");
      setChannel(editData.channel ?? "");
      // Populate from multi-classifications array, fall back to single legacy field
      const ids: string[] = (editData.classifications || []).map(
        (c: any) => c.id,
      );
      if (ids.length === 0 && editData.classification?.id)
        ids.push(editData.classification.id);
      setClassificationIds(ids);
      setLocationId(editData.location?.id ?? "");
      setFrequency(editData.frequency ?? "daily");
      setScheduledTime(editData.scheduled_time ?? "09:00");
      setSelectedUsers(editData.users ?? []);
      setTargets((editData.targets || []).map(fromBackendTarget));
      setEmailTemplateCode(editData.email_template_code ?? "");
      setSmsTemplateCode(editData.sms_template_code ?? "");
      setLanguage(editData.language ?? "en");
      setIsActive(editData.is_active ?? true);
    } else {
      setTitle("");
      setChannel("");
      setClassificationIds([]);
      setLocationId("");
      setFrequency("daily");
      setScheduledTime("09:00");
      setSelectedUsers([]);
      setTargets([]);
      setEmailTemplateCode("");
      setSmsTemplateCode("");
      setLanguage("en");
      setIsActive(true);
    }
    setErrors({});
  }, [isOpen, editData]);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = t("escalation.titleRequired");
    }

    if (classificationIds.length === 0) {
      newErrors.classification = t("escalation.fieldRequired", {
        field: t("escalation.classification"),
      });
    }
    // if (!locationId) {
    //   newErrors.location = t("escalations.fieldRequired", {
    //     field: t("escalations.location"),
    //   });
    // }
    if (!channel) {
      newErrors.channel = t("escalation.fieldRequired", {
        field: t("escalation.channel"),
      });
    }

    if (!selectedUsers?.length && targets.length === 0) {
      newErrors.assignee = t("escalation.fieldRequired", {
        field: t("escalation.users", "Users"),
      });
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const data: CreateEscalationRequest = {
      name: title.trim(),
      classification_ids: classificationIds,
      channel: channel.trim(),
      location_id: locationId,
      frequency: frequency,
      scheduled_time: scheduledTime,
      is_active: isActive,
      user_ids: selectedUsers.map((u) => u.id),
      // Always send the array (even []), never collapse to undefined: like the
      // template-code fields below, the backend treats a nil/omitted targets
      // field as "no change" and a non-nil (even empty) one as "full
      // replacement" (see EscalationGroupService.Update) — so removing every
      // target and saving must still reach the backend as an explicit [].
      targets: toTargetRequests(targets),
      // Always send the actual value (including ""), never collapse to
      // undefined: on update the backend treats an omitted field as "no
      // change" (see UpdateEscalationGroupRequest's *string fields), so
      // selecting "— None (nothing will be sent) —" (empty string) must be
      // sent explicitly to actually clear a previously-set template code.
      email_template_code: emailTemplateCode,
      sms_template_code: smsTemplateCode,
      language,
    };
    if (editData?.id) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate({ data });
    }
  };

  // const locationTree = locations as unknown as TreeSelectNode[];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[hsl(var(--foreground)/0.6)] backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[hsl(var(--card))] rounded-xl shadow-2xl max-w-3xl w-full animate-scale-in max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-linear-to-br from-primary to-accent flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">
                {editData?.id ? t("escalation.edit") : t("escalation.create")}
              </h3>
              <p className="text-sm text-[hsl(var(--muted-foreground))]">
                {editData?.id
                  ? t("escalation.editDescription")
                  : t("escalation.createDescription")}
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
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {t("escalation.title")} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("escalation.titlePlaceholder")}
                  className={cn(
                    "w-full px-4 py-2 bg-[hsl(var(--background))] border rounded-lg text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500",
                    errors.title
                      ? "border-red-500"
                      : "border-[hsl(var(--border))]",
                  )}
                />
              </div>

              {errors.title && (
                <p className="text-xs text-red-500 mt-1">{errors.title}</p>
              )}
            </div>
          </div>

          <div className="space-y-3  bg-[hsl(var(--muted)/0.3)] rounded-lg border-[hsl(var(--border))]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Target className="w-4 h-4" />
                  {t("escalation.targets", "Dept / Role Targets")}
                </h4>
                <TargetPicker value={targets} onChange={setTargets} />
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <User className="w-4 h-4" />
                  {t("escalation.usersDirectly", "Or select users directly")}
                  <span className="text-red-500">*</span>
                </h4>

                <MultiSelect
                  options={users.map((u) => ({
                    label: `${u.first_name} ${u.last_name} (${u.username})`,
                    value: u.id,
                  }))}
                  value={selectedUsers.map((u) => u.id)}
                  onChange={(ids) => {
                    const idSet = new Set(ids);
                    // Preserve already-selected users not visible in the options list
                    const optionIds = new Set(users.map((u) => u.id));
                    const invisible = selectedUsers.filter(
                      (u) => !optionIds.has(u.id) && idSet.has(u.id),
                    );
                    const visible = users.filter((u) => idSet.has(u.id));
                    setSelectedUsers([...invisible, ...visible]);
                  }}
                  placeholder={t("escalation.userPlaceholder")}
                  error={errors?.assignee}
                  maxTagCount={1}
                  searchable
                />
              </div>
              {/* Classifications — multi select */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  <Tags className="w-3 h-3 inline me-1" />
                  {t("escalation.classification")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                {classificationsLoading ? (
                  <div className="flex items-center justify-center py-3">
                    <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <>
                    <MultiTreeSelect
                      data={classificationTreeData}
                      selectedIds={classificationIds}
                      onSelectionChange={setClassificationIds}
                      placeholder={t("escalation.selectClassification")}
                      leafOnly={true}
                      maxHeight="200px"
                    />
                    {errors.classification && (
                      <p className="text-xs text-red-500">
                        {errors.classification}
                      </p>
                    )}
                  </>
                )}
              </div>
              {/* Location */}
              {/* <div className="space-y-2">
                <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  <MapPin className="w-3 h-3 inline mr-1" />
                  {t("requests.location", "Location")}{" "}
                  <span className="text-red-500">*</span>
                </label>
                <TreeSelect
                  data={locationTree}
                  value={locationId || ""}
                  onChange={(id) => setLocationId(id)}
                  placeholder={t(
                    "requests.selectLocation",
                    "Select location...",
                  )}
                  error={errors.location}
                  leafOnly={true}
                  emptyMessage={t(
                    "requests.noLocations",
                    "No locations available",
                  )}
                />
              </div> */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">
                  <Radio className="w-3 h-3 inline me-1" />
                  {t("escalation.channel")}
                  <span className="text-red-500 ms-1">*</span>
                </label>

                <Select
                  options={[
                    { label: t("escalation.channelSms"), value: "sms" },
                    { label: t("escalation.channelEmail"), value: "email" },
                    { label: t("escalation.channelBoth"), value: "both" },
                  ]}
                  value={channel}
                  onChange={(value) => setChannel(value)}
                  placeholder={t("escalation.channelPlaceholder")}
                  error={errors?.channel}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">
                  <Calendar className="w-3 h-3 inline me-1" />
                  {t("escalation.reportFrequency")}
                </label>

                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full h-9 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                >
                  <option value="hourly">{t("escalation.hourly")}</option>
                  <option value="every_6_hours">
                    {t("escalation.every6Hours")}
                  </option>
                  <option value="every_12_hours">
                    {t("escalation.every12Hours")}
                  </option>
                  <option value="daily">{t("escalation.daily")}</option>
                  <option value="weekly">{t("escalation.weekly")}</option>
                  <option value="bi_weekly">{t("escalation.biWeekly")}</option>
                  <option value="monthly">{t("escalation.monthly")}</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">
                  <Calendar className="w-3 h-3 inline me-1" />
                  {t("escalation.scheduledTime", "Scheduled Time")}
                </label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full h-9 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">
                  <CheckCircle2 className="w-3 h-3 inline me-1" />
                  {t("escalation.status", "Status")}
                </label>
                <label className="flex items-center gap-2 h-9 px-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-[hsl(var(--border))] accent-primary"
                  />
                  <span className="text-sm text-[hsl(var(--foreground))]">
                    {isActive
                      ? t("escalation.active", "Active")
                      : t("escalation.inactive", "Inactive")}
                  </span>
                </label>
              </div>

              {/* Email template — shown when channel is email or both */}
              {(channel === "email" || channel === "both") && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-muted-foreground">
                    <Mail className="w-3 h-3 inline me-1" />
                    {t(
                      "escalation.emailTemplate",
                      "Email Notification Template",
                    )}
                  </label>
                  <select
                    value={emailTemplateCode}
                    onChange={(e) => setEmailTemplateCode(e.target.value)}
                    className="w-full h-9 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                  >
                    <option value="">
                      {t(
                        "escalation.defaultTemplate",
                        "— None (nothing will be sent) —",
                      )}
                    </option>
                    {emailTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.code}>
                        {tpl.name} ({tpl.code})
                      </option>
                    ))}
                  </select>
                  {emailTemplateCode && (
                    <p className="text-xs text-muted-foreground">
                      {emailTemplates.find((t) => t.code === emailTemplateCode)
                        ?.subject_en ?? ""}
                    </p>
                  )}
                </div>
              )}

              {/* SMS template — shown when channel is sms or both */}
              {(channel === "sms" || channel === "both") && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-muted-foreground">
                    <MessageSquare className="w-3 h-3 inline me-1" />
                    {t("escalation.smsTemplate", "SMS Notification Template")}
                  </label>
                  <select
                    value={smsTemplateCode}
                    onChange={(e) => setSmsTemplateCode(e.target.value)}
                    className="w-full h-9 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                  >
                    <option value="">
                      {t(
                        "escalation.defaultTemplate",
                        "— None (nothing will be sent) —",
                      )}
                    </option>
                    {smsTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.code}>
                        {tpl.name} ({tpl.code})
                      </option>
                    ))}
                  </select>
                  {smsTemplateCode && (
                    <p className="text-xs text-muted-foreground truncate">
                      {smsTemplates.find((t) => t.code === smsTemplateCode)
                        ?.body_en ?? ""}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-medium text-muted-foreground">
                  <Languages className="w-3 h-3 inline me-1" />
                  {t("escalation.language", "Report & Template Language")}
                </label>
                <Select
                  options={[
                    {
                      label: t("escalation.languageEn", "English"),
                      value: "en",
                    },
                    {
                      label: t("escalation.languageAr", "Arabic"),
                      value: "ar",
                    },
                  ]}
                  value={language}
                  onChange={(value) => setLanguage(value)}
                  placeholder={t(
                    "escalation.languagePlaceholder",
                    "Select language...",
                  )}
                  error={errors?.language}
                />
                <p className="text-xs text-muted-foreground">
                  {t(
                    "escalation.languageHelp",
                    "Controls the language of the attached Incident Report, and of the notification template above when a template is selected.",
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {createMutation.isError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="w-4 h-4" />
                <p className="text-sm">
                  {(createMutation.error as Error)?.message ||
                    t("escalation.createError")}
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
            disabled={createMutation.isPending}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={createMutation.isPending || updateMutation.isPending}
            isLoading={createMutation.isPending || updateMutation.isPending}
            leftIcon={
              !createMutation.isPending ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : undefined
            }
          >
            {editData?.id ? t("escalation.update") : t("escalation.create")}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CreateEscalationModal;
