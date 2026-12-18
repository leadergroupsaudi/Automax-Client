import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FileText,
  Image,
  Award,
  Receipt,
  File,
  Calendar,
  User,
  Paperclip,
  Download,
  ExternalLink,
  Trash2,
  RefreshCw,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Loader2,
  Plus,
} from "lucide-react";
import type {
  Evidence,
  EvidenceType,
  AvailableTransition,
} from "../../types/goal";
import {
  useEvidenceTransitions,
  useEvidenceTransitionHistory,
} from "../../hooks/useGoals";
import { evidenceApi } from "../../api/goals";
import { documentApi } from "../../api/documents";
import { useFileVersions } from "../../hooks/useDocuments";
import { EvidenceTransitionModal } from "./EvidenceTransitionModal";
import EvidenceReplaceModal from "./EvidenceReplaceModal";
import EvidenceVersionUploadModal from "./EvidenceVersionUploadModal";
import { ModuleLink } from "../common/ModuleLink";
import { useCalendarDate } from "../../hooks/useCalendarDate";

interface EvidenceCardProps {
  evidence: Evidence;
  onDelete?: (evidenceId: string) => void;
  canEdit?: boolean;
}

const EVIDENCE_TYPE_ICONS: Record<EvidenceType, React.ReactNode> = {
  Report: <FileText className="w-4 h-4" />,
  Photo: <Image className="w-4 h-4" />,
  Certificate: <Award className="w-4 h-4" />,
  Invoice: <Receipt className="w-4 h-4" />,
  Other: <File className="w-4 h-4" />,
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const EvidenceCard: React.FC<EvidenceCardProps> = ({
  evidence,
  onDelete,
  canEdit,
}) => {
  const { showDate } = useCalendarDate();
  const { t } = useTranslation();
  const [transitionModalOpen, setTransitionModalOpen] = useState(false);
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [versionUploadModalOpen, setVersionUploadModalOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [versionsExpanded, setVersionsExpanded] = useState(false);

  const hasDmsFile = !!evidence.documenta_file_id;
  const { data: versionsData, isLoading: loadingVersions } = useFileVersions(
    versionsExpanded && hasDmsFile ? evidence.documenta_file_id : "",
  );
  const versions = versionsData ?? [];

  const { data: transitionsData } = useEvidenceTransitions(evidence.id);
  const { data: historyData } = useEvidenceTransitionHistory(
    historyExpanded ? evidence.id : "",
  );

  const transitions: AvailableTransition[] = transitionsData?.data ?? [];
  const executableTransitions = transitions.filter((t) => t.can_execute);
  const historyItems = historyData?.data ?? [];

  const uploadedByName = evidence.uploaded_by
    ? `${evidence.uploaded_by.first_name} ${evidence.uploaded_by.last_name}`.trim()
    : t("goals.components.evidence.unknownUploader");

  const assignedToName = evidence.assigned_to
    ? `${evidence.assigned_to.first_name} ${evidence.assigned_to.last_name}`.trim()
    : null;

  const formattedDate = showDate(
    new Date(evidence.created_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    evidence.created_at,
  );

  const stateName =
    evidence.current_state?.name ?? t("goals.components.evidence.unknownState");
  const stateColor = evidence.current_state?.color ?? "#94a3b8";
  const stateType = evidence.current_state?.state_type ?? "";
  const stateCode = evidence.current_state?.code ?? "";
  const isDraft = stateType === "initial";
  const isChangesRequested = stateCode === "changes_requested";
  const canModifyFile = isDraft || isChangesRequested;

  const handleDownload = async () => {
    try {
      const blob = await evidenceApi.download(evidence.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = evidence.file_name;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      // Error handled by API layer
    }
  };

  const handleDownloadVersion = async (versionUuid: string) => {
    try {
      const blob = await documentApi.downloadVersion(versionUuid);
      const url = window.URL.createObjectURL(blob as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = evidence.file_name;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      // Error handled by API layer
    }
  };

  return (
    <>
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 flex-shrink-0">
              {EVIDENCE_TYPE_ICONS[evidence.evidence_type]}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {evidence.title}
              </h4>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{
                    backgroundColor: `${stateColor}20`,
                    color: stateColor,
                    border: `1px solid ${stateColor}40`,
                  }}
                >
                  {stateName}
                </span>
                {assignedToName && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <User className="w-3 h-3" />
                    {assignedToName}
                  </span>
                )}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300 flex-shrink-0">
            {t(`goals.components.evidenceType.${evidence.evidence_type}`, {
              defaultValue: evidence.evidence_type,
            })}
          </span>
        </div>

        {/* Comment */}
        {evidence.comment && (
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3 line-clamp-2">
            {evidence.comment}
          </p>
        )}

        {/* File info */}
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-700/30 mb-3">
          <Paperclip className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
            {evidence.file_name}
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0">
            ({formatFileSize(evidence.file_size)})
          </span>
        </div>

        {/* Meta */}
        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 mb-3">
          <span className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" />
            {uploadedByName}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {formattedDate}
          </span>
        </div>

        {/* Actions Row */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Download */}
          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            title={t("goals.components.evidence.downloadTitle")}
          >
            <Download className="w-3.5 h-3.5" />
            {t("goals.components.evidence.download")}
          </button>

          {/* Open in Documents — deep link to /goals/documents?file=<uuid>
              Opens the file directly in the Documents detail panel (versions,
              comments, tags) without having to navigate the folder tree. */}
          {hasDmsFile && (
            <ModuleLink
              to={`/goals/documents?file=${evidence.documenta_file_id}`}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              title={t("goals.components.evidence.openInDocumentsTitle")}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t("goals.components.evidence.openInDocuments")}
            </ModuleLink>
          )}

          {/* Transition buttons */}
          {executableTransitions.length === 1 ? (
            <button
              onClick={() => setTransitionModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5 rtl:-rotate-180" />
              {executableTransitions[0].transition.name}
            </button>
          ) : executableTransitions.length > 1 ? (
            <button
              onClick={() => setTransitionModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5 rtl:-rotate-180" />
              {t("goals.components.evidence.actionsCount", {
                count: executableTransitions.length,
              })}
            </button>
          ) : null}

          {/* Replace File (draft / changes requested) */}
          {canEdit && canModifyFile && (
            <button
              onClick={() => setReplaceModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400 rounded-lg text-xs font-medium hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
              title={t("goals.components.evidence.replaceTitle")}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t("goals.components.evidence.replace")}
            </button>
          )}

          {/* Delete (draft / changes requested) */}
          {canEdit && canModifyFile && onDelete && (
            <button
              onClick={() => onDelete(evidence.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg text-xs font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors ms-auto"
              title={t("goals.components.evidence.deleteTitle")}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t("goals.components.evidence.delete")}
            </button>
          )}
        </div>

        {/* Transition History Toggle */}
        <button
          onClick={() => setHistoryExpanded(!historyExpanded)}
          className="flex items-center gap-1.5 mt-3 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <Clock className="w-3.5 h-3.5" />
          {t("goals.components.evidence.history")}
          {historyExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Transition History */}
        {historyExpanded && historyItems.length > 0 && (
          <div className="mt-2 space-y-2">
            {historyItems
              .filter((h) => !h.is_system_action)
              .map((h) => {
                const performerName = h.performed_by
                  ? `${h.performed_by.first_name} ${h.performed_by.last_name}`.trim()
                  : t("goals.components.evidence.systemActor");
                const transDate = showDate(
                  new Date(h.transitioned_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                  h.transitioned_at,
                  true,
                );
                return (
                  <div
                    key={h.id}
                    className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-700/30 text-xs"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium"
                          style={{
                            backgroundColor: `${h.from_state_color}20`,
                            color: h.from_state_color,
                          }}
                        >
                          {h.from_state_name}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-400 rtl:-rotate-180" />
                        <span
                          className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium"
                          style={{
                            backgroundColor: `${h.to_state_color}20`,
                            color: h.to_state_color,
                          }}
                        >
                          {h.to_state_name}
                        </span>
                      </div>
                      {h.comment && (
                        <p className="text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                          {h.comment}
                        </p>
                      )}
                      <p className="text-slate-400 dark:text-slate-500 mt-0.5">
                        {performerName} &middot; {transDate}
                      </p>
                    </div>
                  </div>
                );
              })}
            {historyItems.filter((h) => !h.is_system_action).length === 0 && (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
                {t("goals.components.evidence.noHistory")}
              </p>
            )}
          </div>
        )}
        {historyExpanded && historyItems.length === 0 && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 py-2">
            {t("goals.components.evidence.noHistory")}
          </p>
        )}

        {/* DMS File Versions */}
        {hasDmsFile && (
          <>
            <div className="flex items-center justify-between gap-2 mt-3">
              <button
                onClick={() => setVersionsExpanded(!versionsExpanded)}
                className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                {t("goals.components.evidence.versions")}
                {versionsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {versionsExpanded && canEdit && (
                <button
                  onClick={() => setVersionUploadModalOpen(true)}
                  className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                  title={t("goals.components.evidence.uploadVersionTitle")}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("goals.components.evidence.uploadVersion")}
                </button>
              )}
            </div>

            {versionsExpanded && (
              <div className="mt-2 space-y-1.5">
                {loadingVersions ? (
                  <div className="flex justify-center py-3">
                    <Loader2
                      size={16}
                      className="animate-spin text-slate-400"
                    />
                  </div>
                ) : versions.length > 0 ? (
                  versions.map((v) => (
                    <div
                      key={v.uuid}
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-700/30 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                          v{v.version_number}
                        </span>
                        {v.is_current && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            {t("goals.components.evidence.versionCurrent")}
                          </span>
                        )}
                        <span className="text-slate-400 tabular-nums">
                          {v.size < 1024
                            ? `${v.size} B`
                            : v.size < 1024 * 1024
                              ? `${(v.size / 1024).toFixed(1)} KB`
                              : `${(v.size / (1024 * 1024)).toFixed(1)} MB`}
                        </span>
                        <span className="text-slate-400">
                          {showDate(
                            new Date(v.created_at).toLocaleDateString(
                              undefined,
                              { calendar: "gregory" },
                            ),
                            v.created_at,
                          )}
                        </span>
                      </div>
                      <button
                        onClick={() => handleDownloadVersion(v.uuid)}
                        className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                        title={t(
                          "goals.components.evidence.downloadVersionTitle",
                        )}
                        aria-label={t(
                          "goals.components.evidence.downloadVersionTitle",
                        )}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
                    {t("goals.components.evidence.noVersions")}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Replace File Modal */}
      {replaceModalOpen && (
        <EvidenceReplaceModal
          evidenceId={evidence.id}
          currentFileName={evidence.file_name}
          onClose={() => setReplaceModalOpen(false)}
        />
      )}

      {/* Upload New Version Modal */}
      {versionUploadModalOpen && hasDmsFile && (
        <EvidenceVersionUploadModal
          fileId={evidence.documenta_file_id}
          currentFileName={evidence.file_name}
          onClose={() => setVersionUploadModalOpen(false)}
        />
      )}

      {/* Transition Modal */}
      <EvidenceTransitionModal
        evidenceId={evidence.id}
        evidenceTitle={evidence.title}
        evidenceVersion={evidence.version}
        transitions={transitions}
        isOpen={transitionModalOpen}
        onClose={() => setTransitionModalOpen(false)}
      />
    </>
  );
};

export default EvidenceCard;
