import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileAudio,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  TriangleAlert,
  X,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getLocalizedName } from "@/lib/utils";
import { AttachmentDropzone } from "../attachments/AttachmentUpload";
import { ConfirmationModal } from "../common/ConfirmationModal";
import { EoFilePreviewFrame } from "./EoFileField";
import {
  baseMimeType,
  EO_PREVIEWABLE_TYPES,
  isEoThumbnailFile,
  useEoDocumentaStatus,
  useEoFileActions,
  useEoImageBlob,
  useEoRecordFiles,
  useEoThumbnailUrl,
  useUpdateEoRecord,
  useUploadEoRecordFile,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import {
  buildValuesPayload,
  eoDocumentaDisabledMessage,
  EO_COMPLETION_EVIDENCE_KEYS,
  eoErrorMessage,
  isFileField,
  toFileIdList,
  writableFields,
} from "../../lib/eoFields";
import type {
  EoFieldDefinition,
  EoRecord,
  EoRecordFile,
  EoValues,
} from "../../types/eoRecord";

// ════════════════════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════════════════════

const formatSize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const FileKindIcon: React.FC<{
  type: string;
  name?: string;
  className?: string;
}> = ({ type, name, className }) => {
  const lower = (name ?? "").toLowerCase();
  if (type.startsWith("image/")) return <ImageIcon className={className} />;
  if (type.startsWith("audio/")) return <FileAudio className={className} />;
  if (type.startsWith("video/")) return <FileVideo className={className} />;
  if (
    type.includes("spreadsheet") ||
    type.includes("excel") ||
    type === "text/csv" ||
    /\.(xlsx?|csv)$/.test(lower)
  )
    return <FileSpreadsheet className={className} />;
  if (
    type.includes("zip") ||
    type.includes("compressed") ||
    /\.(zip|rar|7z|tar|gz)$/.test(lower)
  )
    return <FileArchive className={className} />;
  return <FileText className={className} />;
};

const formatDateTime = (iso: string | null, lang: string): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(lang.startsWith("ar") ? "ar" : "en", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** One listed file, placed in the field that holds it. */
interface AttachmentItem {
  file: EoRecordFile;
  /** Undefined when the list names a field this type no longer defines. */
  field?: EoFieldDefinition;
  fieldLabel: string;
  /** 1-based position across the whole tab, for the fallback name. */
  number: number;
}

// ════════════════════════════════════════════════════════════════════════════
// Component
// ════════════════════════════════════════════════════════════════════════════

interface EoRecordAttachmentsProps {
  record: EoRecord;
  /** The record type's effective fields. */
  fields: EoFieldDefinition[];
  /** flattenRecordValues(record). */
  values: EoValues;
  /** PUT /eo-records/:id is allowed for this user. */
  canUpdate: boolean;
}

/**
 * The Attachments tab of an EO record: every file held by the record's
 * `file` / `multi_file` fields, laid out like the incident Attachments tab.
 *
 * The list, with each file's name, type, size, upload time and uploader, comes
 * from GET /eo-records/:id/files. Only images have their bytes fetched, for
 * the thumbnail; every other file is fetched when it is opened or downloaded.
 *
 * Uploading and removing are FIELD EDITS: the file is filed on the record's
 * Documenta folder, then its id is written into the chosen field with the
 * same PUT the edit form sends. Removing unlinks the id from the record; the
 * bytes stay in Documenta.
 */
export const EoRecordAttachments: React.FC<EoRecordAttachmentsProps> = ({
  record,
  fields,
  values,
  canUpdate,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const documenta = useEoDocumentaStatus();
  const uploadFile = useUploadEoRecordFile();
  const updateRecord = useUpdateEoRecord();
  const { download, openPreview, closePreview, preview, busyId } =
    useEoFileActions(record.id);

  const labelOf = useCallback(
    (f: EoFieldDefinition) =>
      localize(f as unknown as Record<string, unknown>, "label") || f.key,
    [localize],
  );

  const fileFields = useMemo(() => fields.filter(isFileField), [fields]);
  /**
   * Fields this tab may write. Completion evidence is left out: it is the
   * proof the work is DONE, so it belongs to the step that completes the
   * record (the Move dialog / edit form), not to this tab at any stage of the
   * work. Its saved files still show below, read-only.
   */
  const editableFields = useMemo(
    () =>
      canUpdate
        ? writableFields(fileFields).filter(
            (f) => !EO_COMPLETION_EVIDENCE_KEYS.has(f.key),
          )
        : [],
    [canUpdate, fileFields],
  );

  // ── The saved files ──────────────────────────────────────────────────────
  const filesQuery = useEoRecordFiles(record.id);

  const items: AttachmentItem[] = useMemo(
    () =>
      (filesQuery.data ?? []).map((file, i) => {
        const field = fileFields.find((f) => f.key === file.field_key);
        return {
          file,
          field,
          fieldLabel: field ? labelOf(field) : file.field_key,
          number: i + 1,
        };
      }),
    [filesQuery.data, fileFields, labelOf],
  );

  const images = useMemo(
    () => items.filter((it) => isEoThumbnailFile(it.file)),
    [items],
  );

  const nameOf = (it: AttachmentItem) =>
    it.file.file_name ||
    t("eo.file.numbered", "Attachment {{n}}", { n: it.number }) +
      ` · ${it.file.id.slice(0, 8)}`;

  const canRemove = (it: AttachmentItem) =>
    !!it.field && editableFields.some((f) => f.key === it.field?.key);

  // ── Writing a field ──────────────────────────────────────────────────────
  /**
   * The whole writable field set goes up, exactly as the edit form sends it:
   * buildValuesPayload explains why omitting a key turns a 400 into a 500.
   */
  const saveField = async (field: EoFieldDefinition, ids: string[]) => {
    const next: EoValues = {
      ...values,
      [field.key]: field.kind === "multi_file" ? ids : (ids[0] ?? ""),
    };
    await updateRecord.mutateAsync({
      id: record.id,
      data: {
        record_type_id: record.record_type_id,
        values: buildValuesPayload(fields, next),
      },
    });
  };

  // ── Upload ───────────────────────────────────────────────────────────────
  const [targetKey, setTargetKey] = useState<string>("");
  const target =
    editableFields.find((f) => f.key === targetKey) ?? editableFields[0];
  const [uploading, setUploading] = useState<{ key: string; name: string }[]>(
    [],
  );
  const [failed, setFailed] = useState<
    { key: string; name: string; message: string }[]
  >([]);
  const [pendingReplace, setPendingReplace] = useState<File[] | null>(null);

  const runUpload = async (picked: File[]) => {
    if (!target) return;
    const multiple = target.kind === "multi_file";
    const batch = multiple ? picked : picked.slice(0, 1);
    let current = toFileIdList(values[target.key]);
    let changed = false;

    for (const file of batch) {
      const key = `${file.name}-${file.size}-${Date.now()}-${Math.random()}`;
      if (file.size <= 0) {
        setFailed((p) => [
          ...p,
          {
            key,
            name: file.name,
            message: t("eo.file.empty", "This file is empty (0 bytes)."),
          },
        ]);
        continue;
      }
      setUploading((p) => [...p, { key, name: file.name }]);
      try {
        const res = await uploadFile.mutateAsync({ recordId: record.id, file });
        const id = res?.data?.documenta_file_id;
        if (!id) throw new Error("missing documenta_file_id");
        current = multiple
          ? [...current, id].filter((v, i, a) => a.indexOf(v) === i)
          : [id];
        changed = true;
      } catch (error: unknown) {
        setFailed((p) => [
          ...p,
          {
            key,
            name: file.name,
            message: eoDocumentaDisabledMessage(error)
              ? t("eo.file.notAttached", "Not attached")
              : eoErrorMessage(
                  error,
                  t("eo.file.uploadFailed", "The file could not be uploaded"),
                ),
          },
        ]);
      } finally {
        setUploading((p) => p.filter((u) => u.key !== key));
      }
    }

    // One PUT per batch, so a batch is one revision rather than N.
    if (!changed) return;
    try {
      await saveField(target, current);
      toast.success(t("eo.attachments.added", "Attachment added"));
    } catch (error: unknown) {
      toast.error(
        eoErrorMessage(
          error,
          t(
            "eo.attachments.saveFailed",
            "The file was uploaded but could not be saved on the record",
          ),
        ),
      );
    }
  };

  const handleFiles = (picked: File[]) => {
    if (!target || picked.length === 0) return;
    // A single-file field that already holds a file is REPLACED: say so first.
    if (target.kind === "file" && toFileIdList(values[target.key]).length > 0) {
      setPendingReplace(picked);
      return;
    }
    void runUpload(picked);
  };

  // ── Remove ───────────────────────────────────────────────────────────────
  const [toRemove, setToRemove] = useState<AttachmentItem | null>(null);
  const confirmRemove = async () => {
    const field = toRemove?.field;
    if (!toRemove || !field) return;
    try {
      await saveField(
        field,
        toFileIdList(values[field.key]).filter((id) => id !== toRemove.file.id),
      );
      toast.success(t("eo.attachments.removed", "Attachment removed"));
      setToRemove(null);
    } catch (error: unknown) {
      toast.error(
        eoErrorMessage(
          error,
          t("eo.attachments.removeFailed", "Could not remove the attachment"),
        ),
      );
    }
  };

  // ── Lightbox ─────────────────────────────────────────────────────────────
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lightboxItem =
    lightboxIndex !== null ? images[lightboxIndex] : undefined;
  // A removal can shrink the list under an open lightbox.
  useEffect(() => {
    if (lightboxIndex !== null && lightboxIndex >= images.length) {
      setLightboxIndex(images.length ? images.length - 1 : null);
    }
  }, [images.length, lightboxIndex]);

  /** Click on a card: images in the lightbox, safe types in the frame. */
  const canPreview = (it: AttachmentItem) =>
    isEoThumbnailFile(it.file) ||
    (!it.file.unavailable &&
      EO_PREVIEWABLE_TYPES.has(baseMimeType(it.file.mime_type)));

  const openItem = (it: AttachmentItem) => {
    if (isEoThumbnailFile(it.file)) {
      setLightboxIndex(images.indexOf(it));
    } else if (canPreview(it)) {
      void openPreview(it.file.id, nameOf(it));
    } else {
      void download(it.file.id, it.file.file_name || undefined);
    }
  };

  // ════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-4">
      {/* Upload */}
      {editableFields.length > 0 && (
        <div className="space-y-2">
          {!documenta.available && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10">
              <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="text-start min-w-0">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  {t(
                    "eo.file.storageOff",
                    "Document storage is not set up for the Executive Office, so files cannot be attached yet.",
                  )}
                </p>
                {documenta.message && (
                  <p className="mt-1 text-xs text-amber-700/90 dark:text-amber-400/90 break-words">
                    {documenta.message}
                  </p>
                )}
              </div>
            </div>
          )}
          {editableFields.length > 1 && (
            <label className="flex flex-wrap items-center gap-2 text-sm text-[hsl(var(--muted-foreground))]">
              {t("eo.attachments.target", "Attach to")}
              <select
                value={target?.key ?? ""}
                onChange={(e) => setTargetKey(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] text-sm"
              >
                {editableFields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {labelOf(f)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <AttachmentDropzone
            policy={{
              allowedHint: "",
              limitsHint: documenta.available
                ? target?.kind === "multi_file"
                  ? t("eo.file.hintMulti", "Each file is filed on this record.")
                  : t("eo.file.hintSingle", "One file is filed on this record.")
                : t("eo.file.retryHint", "Try again if this has been fixed."),
            }}
            multiple={target?.kind === "multi_file"}
            disabled={uploading.length > 0 || updateRecord.isPending}
            busyText={
              uploading.length > 0
                ? t("eo.file.uploading", "Uploading…")
                : updateRecord.isPending
                  ? t("eo.attachments.saving", "Saving…")
                  : undefined
            }
            onFiles={handleFiles}
          />
          {uploading.map((u) => (
            <div
              key={u.key}
              className="flex items-center gap-3 p-3 bg-[hsl(var(--muted)/0.3)] rounded-lg text-sm"
            >
              <Loader2 className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
              <span className="truncate">{u.name}</span>
            </div>
          ))}
          {failed.map((f) => (
            <div
              key={f.key}
              className="flex items-start justify-between gap-3 p-3 rounded-lg border border-[hsl(var(--destructive)/0.3)] bg-[hsl(var(--destructive)/0.05)] text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{f.name}</p>
                <p className="text-xs text-[hsl(var(--destructive))] break-words">
                  {f.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFailed((p) => p.filter((x) => x.key !== f.key))
                }
                aria-label={t("common.close", "Close")}
                className="p-1 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Attachments list */}
      {items.length > 0 && (
        <div className="flex justify-end">
          <span className="text-[11px] font-mono text-[hsl(var(--muted-foreground))]">
            {t("eo.attachments.showing", "Showing {{count}} files", {
              count: items.length,
            })}
          </span>
        </div>
      )}
      {filesQuery.isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-[hsl(var(--muted-foreground))]" />
        </div>
      ) : filesQuery.isError ? (
        <div className="flex flex-col items-center gap-2 py-8 text-sm text-[hsl(var(--muted-foreground))]">
          <p>
            {eoErrorMessage(
              filesQuery.error,
              t("eo.attachments.loadFailed", "Attachments could not be loaded"),
            )}
          </p>
          <button
            type="button"
            onClick={() => void filesQuery.refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--foreground))]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-center text-xs text-[hsl(var(--muted-foreground))] py-8">
          {fileFields.length === 0
            ? t(
                "eo.attachments.noFileFields",
                "This record type has no attachment fields.",
              )
            : t("eo.attachments.empty", "No attachments yet")}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((it) => (
            <EoAttachmentCard
              key={`${it.file.field_key}:${it.file.id}`}
              recordId={record.id}
              item={it}
              name={nameOf(it)}
              busy={busyId === it.file.id}
              onOpen={() => openItem(it)}
              onPreview={canPreview(it) ? () => openItem(it) : undefined}
              onDownload={() =>
                void download(it.file.id, it.file.file_name || undefined)
              }
              onRemove={canRemove(it) ? () => setToRemove(it) : undefined}
            />
          ))}
        </div>
      )}

      {lightboxItem && lightboxIndex !== null && (
        <EoImageLightbox
          recordId={record.id}
          item={lightboxItem}
          name={nameOf(lightboxItem)}
          index={lightboxIndex}
          total={images.length}
          onPrev={() =>
            setLightboxIndex((i) =>
              i === null ? i : (i - 1 + images.length) % images.length,
            )
          }
          onNext={() =>
            setLightboxIndex((i) => (i === null ? i : (i + 1) % images.length))
          }
          onDownload={() =>
            download(
              lightboxItem.file.id,
              lightboxItem.file.file_name || undefined,
            )
          }
          onClose={() => setLightboxIndex(null)}
        />
      )}

      {preview && (
        <EoFilePreviewFrame preview={preview} onClose={closePreview} />
      )}

      <ConfirmationModal
        isOpen={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={() => void confirmRemove()}
        isLoading={updateRecord.isPending}
        title={t("eo.attachments.removeTitle", "Remove attachment?")}
        message={t(
          "eo.attachments.removeMessage",
          "“{{name}}” will be removed from “{{field}}” on this record. The file itself stays in the document store.",
          {
            name: toRemove ? nameOf(toRemove) : "",
            field: toRemove?.fieldLabel ?? "",
          },
        )}
        confirmText={t("eo.file.remove", "Remove")}
        cancelText={t("common.cancel", "Cancel")}
      />

      <ConfirmationModal
        isOpen={!!pendingReplace}
        onClose={() => setPendingReplace(null)}
        onConfirm={() => {
          const files = pendingReplace;
          setPendingReplace(null);
          if (files) void runUpload(files);
        }}
        variant="default"
        title={t("eo.attachments.replaceTitle", "Replace the file?")}
        message={t(
          "eo.attachments.replaceMessage",
          "“{{field}}” holds one file. The new file will replace the current one on this record.",
          { field: target ? labelOf(target) : "" },
        )}
        confirmText={t("eo.attachments.replace", "Replace")}
        cancelText={t("common.cancel", "Cancel")}
      />
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// Card — the incident workspace's attachment card (thumbnail or file icon,
// hover action pill top-end, footer overlay with name / size / field).
// ════════════════════════════════════════════════════════════════════════════

const extLabel = (name?: string): string => {
  const ext = (name ?? "").includes(".")
    ? (name ?? "").split(".").pop()!.toUpperCase().slice(0, 5)
    : "";
  return ext || "FILE";
};

const actionButtonClass =
  "w-7 h-7 rounded-full border flex items-center justify-center transition-colors shadow-sm cursor-pointer disabled:opacity-50";
const neutralAction =
  "bg-[hsl(var(--muted))] hover:bg-[hsl(var(--muted)/0.85)] border-[hsl(var(--border))] text-[hsl(var(--foreground))]";

const EoAttachmentCard: React.FC<{
  recordId: string;
  item: AttachmentItem;
  name: string;
  busy: boolean;
  onOpen: () => void;
  onPreview?: () => void;
  onDownload: () => void;
  onRemove?: () => void;
}> = ({
  recordId,
  item,
  name,
  busy,
  onOpen,
  onPreview,
  onDownload,
  onRemove,
}) => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const { file } = item;
  const image = useEoImageBlob(recordId, file);
  const url = useEoThumbnailUrl(image.data);
  const uploader = file.uploaded_by;
  const when = showDate(
    formatDateTime(file.created_at, i18n.language),
    file.created_at,
    true,
  );
  const stop =
    (fn: () => void) =>
    (e: React.MouseEvent): void => {
      e.stopPropagation();
      fn();
    };

  return (
    <div className="relative rounded-lg overflow-hidden border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-lg group">
      <div
        role="button"
        tabIndex={0}
        aria-label={name}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        className="w-full h-56 bg-[hsl(var(--muted)/0.9)] relative cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {url ? (
          <img src={url} alt={name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 pb-24">
            {image.isLoading ? (
              <Loader2 className="h-10 w-10 animate-spin text-[hsl(var(--muted-foreground))]" />
            ) : (
              <>
                <FileKindIcon
                  type={baseMimeType(file.mime_type)}
                  name={file.file_name}
                  className="h-12 w-12 text-[hsl(var(--muted-foreground))]"
                />
                <span className="px-2 py-0.5 rounded-md bg-[hsl(var(--background))] border border-[hsl(var(--border))] text-[10px] font-mono font-semibold text-[hsl(var(--muted-foreground))]">
                  {extLabel(file.file_name)}
                </span>
              </>
            )}
          </div>
        )}

        {/* Hover actions */}
        <div className="absolute top-2 end-2 hidden group-hover:flex group-focus-within:flex items-center gap-1 bg-[hsl(var(--popover)/0.95)] backdrop-blur-md p-1 rounded-full border border-[hsl(var(--border))] shadow-xl z-10">
          {onPreview && (
            <button
              type="button"
              onClick={stop(onPreview)}
              disabled={busy}
              className={cn(actionButtonClass, neutralAction)}
              title={t("eo.file.preview", "Preview")}
              aria-label={t("eo.file.preview", "Preview")}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={stop(onDownload)}
            disabled={busy}
            className={cn(actionButtonClass, neutralAction)}
            title={t("eo.file.download", "Download")}
            aria-label={t("eo.file.download", "Download")}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={stop(onRemove)}
              className={cn(
                actionButtonClass,
                "bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-700 dark:text-rose-300",
              )}
              title={t("eo.file.remove", "Remove")}
              aria-label={t("eo.file.remove", "Remove")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Footer — name / size, date, uploader · role, departments, field */}
      <div className="absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t from-[hsl(var(--card))] via-[hsl(var(--card)/0.97)] to-[hsl(var(--card)/0.85)] pt-2.5 pb-2 px-3 border-t border-[hsl(var(--border))] backdrop-blur-md pointer-events-none leading-tight space-y-0.5 text-[11px] text-[hsl(var(--card-foreground)/0.72)]">
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-bold text-xs text-[hsl(var(--card-foreground))] truncate"
            title={name}
          >
            {name}
          </span>
          {!file.unavailable && (
            <span className="text-[10px] font-mono shrink-0">
              {formatSize(file.file_size)}
            </span>
          )}
        </div>
        {file.unavailable ? (
          <p className="text-amber-700 dark:text-amber-400 truncate">
            {t("eo.attachments.unavailable", "File details are unavailable")}
          </p>
        ) : (
          <>
            {when && <p className="truncate">{when}</p>}
            {uploader ? (
              <>
                <p className="truncate">
                  {`${uploader.first_name} ${uploader.last_name}`.trim() ||
                    uploader.username}
                  <span className="opacity-70">
                    {" · "}
                    {getLocalizedName(uploader.roles?.[0]) ||
                      t("incidents.noRole", "No role")}
                  </span>
                </p>
                <p className="truncate">
                  {(uploader.departments ?? [])
                    .map((d) => getLocalizedName(d))
                    .filter(Boolean)
                    .join(", ") || t("incidents.noDepartment", "No department")}
                </p>
              </>
            ) : (
              <p className="truncate">
                {t("eo.attachments.unknownUploader", "Uploader not recorded")}
              </p>
            )}
          </>
        )}
        <p className="flex items-center gap-1.5 min-w-0">
          <span className="text-primary font-medium truncate">
            {item.fieldLabel}
          </span>
          <span className="text-[hsl(var(--card-foreground)/0.5)] shrink-0">
            •
          </span>
          <span className="shrink-0">{extLabel(file.file_name)}</span>
        </p>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// Lightbox
// ════════════════════════════════════════════════════════════════════════════

const EoImageLightbox: React.FC<{
  recordId: string;
  item: AttachmentItem;
  name: string;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onDownload: () => void;
  onClose: () => void;
}> = ({
  recordId,
  item,
  name,
  index,
  total,
  onPrev,
  onNext,
  onDownload,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const image = useEoImageBlob(recordId, item.file);
  const url = useEoThumbnailUrl(image.data);
  const rtl = i18n.dir() === "rtl";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") (rtl ? onNext : onPrev)();
      if (e.key === "ArrowRight") (rtl ? onPrev : onNext)();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "unset";
    };
  }, [onClose, onPrev, onNext, rtl]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      className="fixed inset-0 z-[1001] flex flex-col bg-black/90"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{name}</p>
          <p className="text-xs text-white/70">
            {item.fieldLabel} · {index + 1} / {total}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            aria-label={t("eo.file.download", "Download")}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          >
            <Download className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-4">
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label={t("common.previous", "Previous")}
            className="absolute start-4 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <ChevronLeft className="w-6 h-6 rtl:rotate-180" />
          </button>
        )}
        {url ? (
          <img
            src={url}
            alt={name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full object-contain rounded-lg"
          />
        ) : (
          <Loader2 className="w-8 h-8 animate-spin text-white" />
        )}
        {total > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label={t("common.next", "Next")}
            className="absolute end-4 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <ChevronRight className="w-6 h-6 rtl:rotate-180" />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default EoRecordAttachments;
