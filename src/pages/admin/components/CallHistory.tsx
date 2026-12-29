import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import {
  Phone,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  PhoneIncoming,
  Headphones,
  ShieldCheck,
  Filter,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { callLogApi, callRecordingApi, userApi } from "../../../api/admin";
import { AudioPlayer } from "../../../components/common/AudioPlayer";
import { cn } from "@/lib/utils";
import CallablePhone from "../../../components/common/CallablePhone";
import usePermissions from "@/hooks/usePermissions";
import { PERMISSIONS } from "@/constants/permissions";
import MultiSelect from "@/components/ui/MultiSelect";
import { useDebounce } from "@/hooks/useDebounce";
import { EMPTY_CALL_FILTERS, toSearchParams } from "@/utils/callSearch";
import { CallSearchFilters } from "./CallSearchFilters";
import { Button } from "@/components/ui/Button";
import { useCalendarDate } from "@/hooks/useCalendarDate";

interface CallHistoryProps {
  userId?: any;
}

/**
 * Human label for a call's disposition.
 *
 * The raw status was previously rendered capitalized, which showed an agent's
 * own unanswered outgoing call as "Failed" (and, before the backend kept the two
 * apart, as "Missed" — reading as though someone had called the agent). "Missed"
 * is reserved for a call that came IN and was not taken; an outgoing dial nobody
 * picked up is "Not Answered". Unknown statuses fall back to the raw value so a
 * new backend disposition degrades to something readable rather than blank.
 */
const getStatusLabel = (call: any, t: any): string => {
  const status = String(call?.status || "").toLowerCase();
  const isOutgoing = call?.direction === "outgoing";

  switch (status) {
    case "failed":
      return t("callCentre.status.notAnswered");
    case "missed":
      // Defensive: an outgoing leg should arrive as "failed", but if a missed
      // status ever rides an outgoing call, label it by what actually happened.
      return isOutgoing
        ? t("callCentre.status.notAnswered")
        : t("callCentre.status.missed");
    case "answered":
    case "completed":
      return t("callCentre.status.completed");
    case "rejected":
      return t("callCentre.status.rejected");
    case "declined":
      return t("callCentre.status.declined");
    case "cancelled":
      return t("callCentre.status.cancelled");
    case "busy":
      return t("callCentre.status.busy");
    default:
      return call?.status || "";
  }
};

export const CallHistory: React.FC<CallHistoryProps> = ({ userId }) => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const [page, setPage] = useState(1);
  const { hasPermission } = usePermissions();

  const limit = 20;

  const viewAllCallLogs = hasPermission(PERMISSIONS.VIEW_ALL_CALL_LOGS);
  const canViewRecordingHistory = hasPermission(
    PERMISSIONS.CALL_RECORDING_HISTORY,
  );

  const [filters, setFilters] = useState(EMPTY_CALL_FILTERS);
  const [selectedUsers, setSelectedUsers] = useState<string[]>(["all"]);
  const [showFilters, setShowFilters] = useState(false);
  const debouncedFilters = useDebounce(filters, 400);
  const search = toSearchParams(debouncedFilters);
  const agentIds = selectedUsers.filter((v) => v !== "all");

  useEffect(() => {
    setPage(1);
  }, [debouncedFilters, selectedUsers]);

  const hasActiveFilters =
    JSON.stringify(filters) !== JSON.stringify(EMPTY_CALL_FILTERS) ||
    agentIds.length > 0;
  const clearFilters = () => {
    setFilters(EMPTY_CALL_FILTERS);
    setSelectedUsers(["all"]);
  };

  // "All users" and picked users exclude each other; none picked = All users.
  const changeUsers = (next: string[]) => {
    const addedAll = next.includes("all") && !selectedUsers.includes("all");
    const picked = next.filter((v) => v !== "all");
    setSelectedUsers(addedAll || picked.length === 0 ? ["all"] : picked);
  };

  const { data, isLoading, refetch, isFetching, error } = useQuery({
    queryKey: ["call-logs", page, limit, userId, search.params, agentIds],
    queryFn: () =>
      callLogApi.list({
        page,
        limit,
        ...search.params,
        agent_ids: userId ? [userId] : viewAllCallLogs ? agentIds : undefined,
        all: !userId && viewAllCallLogs && agentIds.length === 0,
      }),
    enabled: !search.error,
    retry: 1,
    // New calls (CTI webhooks) land without any user action on this page —
    // poll so they show up without a manual refresh, same as the notification
    // bell / incident layout's backoff-polling convention.
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });

  const { data: userData } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => userApi.list(1, 1000),
    enabled: !!viewAllCallLogs && !userId,
  });

  const users = [
    {
      label: t("callCentre.allUsers"),
      value: "all",
    },
    ...(userData?.data.map((user) => ({
      label:
        [user.first_name, user.last_name].filter(Boolean).join(" ") ||
        user.username,
      value: user.id,
    })) ?? []),
  ];

  const getUserName = (user: any) =>
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username;

  const singleUser = agentIds.length === 1 ? agentIds[0] : "all";
  const selectedAgent =
    !userId && singleUser !== "all"
      ? userData?.data.find((u: any) => u.id === singleUser)
      : undefined;
  const selectedAgentId =
    userId || (singleUser !== "all" ? singleUser : undefined);
  const isAllView = !!viewAllCallLogs && !userId && singleUser === "all";

  const calls = data?.data || [];
  const isPermissionError = error && (error as any)?.response?.status === 403;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "missed":
      case "rejected":
      case "failed":
      case "declined":
      case "cancelled":
        return "text-red-500";
      case "busy":
        return "text-orange-500";
      case "answered":
      case "completed":
        return "text-green-500";
      case "offline":
        return "text-slate-400";
      default:
        return "text-slate-900";
    }
  };

  const getCallIcon = (call: any) => {
    const isOutgoing = call.direction === "outgoing";

    switch (call.status) {
      case "missed":
        return PhoneMissed;
      case "declined":
      case "rejected":
      case "failed":
      case "cancelled":
        return PhoneOff;
      case "answered":
      case "completed":
        return isOutgoing ? PhoneOutgoing : PhoneIncoming;
      default:
        return isOutgoing ? PhoneOutgoing : PhoneIncoming;
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds || seconds === 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatTimestamp = (dateString: string) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    const now = new Date();

    const dateMidnight = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    );
    const nowMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const diffDays = Math.round(
      (nowMidnight.getTime() - dateMidnight.getTime()) / (1000 * 60 * 60 * 24),
    );

    const time = date.toLocaleTimeString(i18n.language, {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (diffDays === 0) {
      return `${t("common.today", "Today")}, ${time}`;
    }

    if (diffDays === 1) {
      return `${t("common.yesterday", "Yesterday")}, ${time}`;
    }

    return showDate(
      date.toLocaleDateString(i18n.language, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      date,
      true,
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      {!userId ? (
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              {t("callCentre.callHistory")}
            </h1>
            <p className="text-slate-500 mt-1">
              {t("callCentre.historySubtitle")}
            </p>
          </div>
          <button
            onClick={() => refetch()}
            disabled={isFetching || !!search.error}
            className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`}
            />
            <span className="text-sm font-medium">{t("common.refresh")}</span>
          </button>
        </div>
      ) : null}

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold ">
              {t("callCentre.recentCalls")}
            </h2>
            {!search.error && data ? (
              <p className="text-sm text-slate-500" aria-live="polite">
                {t("callCentre.search.resultsCount", {
                  count: data.total_items ?? 0,
                })}
              </p>
            ) : null}
            {selectedAgent ? (
              <p className="text-sm text-slate-500 truncate">
                <span className="font-medium text-blue-600">
                  {getUserName(selectedAgent)}
                </span>
                {selectedAgent.email ? ` · ${selectedAgent.email}` : ""}
                {selectedAgent.extension
                  ? ` · Ext. ${selectedAgent.extension}`
                  : ""}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "default" : "outline"}
              size="sm"
              leftIcon={<Filter className="w-4 h-4" />}
              onClick={() => setShowFilters(!showFilters)}
            >
              {t("common.filters", "Filters")}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t("common.clearFilters", "Clear Filters")}
              </Button>
            )}
            {viewAllCallLogs && !userId ? (
              <MultiSelect
                searchable
                className="w-72"
                options={users}
                value={selectedUsers}
                onChange={changeUsers}
                maxTagCount={2}
                placeholder={t("callCentre.allUsers")}
                size="sm"
              />
            ) : null}
          </div>
        </div>
        {showFilters ? (
          <CallSearchFilters
            value={filters}
            onChange={setFilters}
            rangeError={search.error}
          />
        ) : null}
        {search.error ? (
          // Invalid range: no search runs, so show no (possibly cached) calls.
          showFilters ? null : (
            <p role="alert" className="p-12 text-center text-sm text-red-600">
              {t(`callCentre.search.errors.${search.error}`)}
            </p>
          )
        ) : isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-slate-500">{t("users.loadingCallHistory")}</p>
          </div>
        ) : isPermissionError ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-lg font-semibold  mb-2">
              {t("users.accessDenied")}
            </h3>
            <p className="text-slate-500">
              {t("users.youDonTHavePermissionToView")}
            </p>
            <p className="text-sm text-slate-400 mt-2">
              {t("users.contactYourAdministratorForAccess")}
            </p>
          </div>
        ) : calls.length === 0 ? (
          <div className="p-12 text-center">
            <Phone className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-500">
              {hasActiveFilters
                ? t("callCentre.search.noCallsFound")
                : t("users.noCallHistoryYet")}
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100">
              {calls.map((call: any) => (
                <CallHistoryItem
                  key={call.id}
                  call={call}
                  getStatusColor={getStatusColor}
                  getCallIcon={getCallIcon}
                  formatTimestamp={formatTimestamp}
                  formatDuration={formatDuration}
                  selectedAgentId={selectedAgentId}
                  isAllView={isAllView}
                  canViewRecordingHistory={canViewRecordingHistory}
                  t={t}
                />
              ))}
            </div>

            {/* Pagination */}
            {data?.total_pages > 1 && (
              <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  {t("common.page")}
                  {page}
                  {t("common.of")} {data.total_pages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() =>
                      setPage((p) => Math.min(data.total_pages, p + 1))
                    }
                    disabled={page === data.total_pages}
                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const CallHistoryItem: React.FC<{
  call: any;
  getStatusColor: (status: string) => string;
  getCallIcon: (call: any) => any;
  formatTimestamp: (dateString: string) => string;
  formatDuration: (seconds?: number) => string;
  selectedAgentId?: string;
  isAllView?: boolean;
  canViewRecordingHistory?: boolean;
  t: any;
}> = ({
  call,
  getStatusColor,
  getCallIcon,
  formatTimestamp,
  formatDuration,
  selectedAgentId,
  isAllView,
  canViewRecordingHistory,
  t,
}) => {
  const navigate = useNavigate();
  const [showRecording, setShowRecording] = useState(false);
  const isFailed =
    call.status === "missed" ||
    call.status === "rejected" ||
    call.status === "failed";
  const isAnswered = call.status === "completed" || call.status === "answered";
  const Icon = getCallIcon(call);

  const senderMatches =
    !!selectedAgentId && String(call.sender_id) === String(selectedAgentId);
  const receiverMatches =
    !!selectedAgentId && String(call.receiver_id) === String(selectedAgentId);
  const isHighlighted = senderMatches || receiverMatches;

  const renderParty = (
    label: string,
    name?: string,
    extension?: string,
    phone?: string,
    matches?: boolean,
  ) => (
    <div
      className={`flex items-center gap-2 ${matches ? "font-semibold text-blue-700" : ""}`}
    >
      <span className="text-xs text-slate-400 w-9 shrink-0">{label}</span>
      <span className="truncate">
        {name || t("goals.metricImport.unknown", "Unknown")}
      </span>
      {(extension || phone) && (
        <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-normal">
          {extension ? "Ext. " : ""}
          <CallablePhone number={extension || phone} className="text-xs" />
        </span>
      )}
    </div>
  );

  return (
    <div
      className={`p-4 hover:bg-slate-50 transition-colors group ${isHighlighted ? "bg-blue-50/60 border-l-4 border-blue-500" : ""}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 flex-1">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center ${isFailed ? "bg-red-50" : isAnswered ? "bg-green-50" : "bg-slate-100"}`}
          >
            {/* <Icon
                className={`w-4 h-4 ${isFailed ? "text-red-500" : isAnswered ? "text-green-500" : "text-slate-400"}`}
              /> */}
            {React.createElement(Icon, {
              className: `w-4 h-4 ${
                isFailed
                  ? "text-red-500"
                  : isAnswered
                    ? "text-green-500"
                    : "text-slate-400"
              }`,
            })}
          </div>
          <div className="flex-1 min-w-0">
            {isAllView ? (
              <div
                className={`text-sm font-medium ${getStatusColor(call.status)}`}
              >
                {renderParty(
                  t("callCentre.from", "From"),
                  call.sender_name,
                  call.sender_extension,
                  call.sender_phone,
                  senderMatches,
                )}
                {renderParty(
                  t("callCentre.to", "To"),
                  call.receiver_name,
                  call.receiver_extension,
                  call.receiver_phone,
                  receiverMatches,
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3 className={`font-medium ${getStatusColor(call.status)}`}>
                  {call.other_party_name ||
                    t("goals.metricImport.unknown", "Unknown")}
                </h3>
                {call.other_party_extension && (
                  <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                    Ext.{" "}
                    <CallablePhone
                      number={call.other_party_extension}
                      showIcon={false}
                      className="text-xs"
                    />
                  </span>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 text-sm text-slate-500 mt-0.5">
              <span className="capitalize">{getStatusLabel(call, t)}</span>
            </div>
          </div>
        </div>
        <div className="text-right ml-4">
          <p className="text-sm font-medium text-slate-900">
            {formatTimestamp(call.created_at)}
          </p>
          <p className="text-sm text-slate-500">
            {call.duration > 0 ? formatDuration(call.duration) : "—"}
          </p>
        </div>
        <div className="flex items-center gap-2 ml-4">
          {call.has_recording && canViewRecordingHistory && (
            <button
              onClick={() => {
                const params = new URLSearchParams({ call_log_id: call.id });
                if (call.call_uuid) params.set("call_uuid", call.call_uuid);
                navigate(`/call-centre/recording-history?${params.toString()}`);
              }}
              className="p-2 rounded-xl transition-colors inline-flex items-center gap-2 text-slate-400 hover:bg-primary/10 hover:text-primary"
              title={t("callCentre.recordingHistory.viewHistory")}
              aria-label={t("callCentre.recordingHistory.viewHistory")}
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          )}
          {call.has_recording && (
            <button
              onClick={() => setShowRecording(!showRecording)}
              className={cn(
                "p-2 rounded-xl transition-colors inline-flex items-center gap-2",
                showRecording
                  ? "bg-primary text-white"
                  : "text-slate-400 hover:bg-primary/10 hover:text-primary",
              )}
              title={
                showRecording
                  ? t("callCentre.hideRecording")
                  : t("callCentre.showRecording")
              }
            >
              <Headphones className="w-4 h-4" />
            </button>
          )}
          {!isAllView && (
            <button
              onClick={() => {
                const number =
                  call.other_party_extension || call.other_party_phone;
                if (number) {
                  window.dispatchEvent(
                    new CustomEvent("initiate-call", {
                      detail: { number },
                    }),
                  );
                }
              }}
              disabled={!call.other_party_extension && !call.other_party_phone}
              className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
              title={
                call.other_party_extension
                  ? `Call ext. ${call.other_party_extension}`
                  : call.other_party_phone
                    ? `Call ${call.other_party_phone}`
                    : "No extension"
              }
            >
              <Phone className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      {showRecording && call.has_recording && (
        <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <AudioPlayer
            getSrc={(activity) =>
              callRecordingApi.requestAccess(call.id, activity)
            }
            fileName={`recording-${call.id}.mp3`}
          />
        </div>
      )}
    </div>
  );
};
