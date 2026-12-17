import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import {
  DEFAULT_DRAFT_SETTINGS,
  INCIDENT_DRAFTS_QUERY_KEY,
  incidentDraftApi,
  type IncidentDraft,
  type IncidentDraftAttachment,
  type IncidentDraftCompletion,
} from "@/api/incidentDrafts";
import { errorLogApi } from "@/api/errorLogs";
import type { IncidentCreateRequest } from "@/types";
import {
  isGuardEntry,
  useUnsavedChangesPrompt,
} from "./useUnsavedChangesPrompt";

export const MY_DRAFTS_PATH = "/incidents/drafts";
export const draftPath = (id: string) => `${MY_DRAFTS_PATH}/${id}`;
/** Opens the draft and publishes it right away (Publish from the list). */
export const draftPublishPath = (id: string) => `${draftPath(id)}?publish=1`;

/** What a form hands over when it is saved as a draft. */
export interface DraftSnapshot {
  data: IncidentCreateRequest;
  completion: IncidentDraftCompletion;
  /** Format/length problems (not missing values); a draft with any is not saved. */
  formatErrors: Record<string, string>;
}

// Filled in by the form, not the user: ignored for dirty and empty checks.
const DERIVED_FIELDS: (keyof IncidentCreateRequest)[] = [
  "workflow_id",
  "department_id",
  "source",
  "title",
  "draft_id",
];

const isBlank = (v: unknown) =>
  v === undefined ||
  v === null ||
  (typeof v === "string" && v.trim() === "") ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0);

/** The data without the ignored fields, in a stable form for comparison. */
const contentKey = (
  data: IncidentCreateRequest,
  ignore: (keyof IncidentCreateRequest)[] = DERIVED_FIELDS,
) => {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(data).sort()) {
    if (ignore.includes(key as keyof IncidentCreateRequest)) continue;
    const value = (data as any)[key];
    if (!isBlank(value)) out[key] = value;
  }
  return JSON.stringify(out);
};

/** True when nothing has been entered yet. */
export const isDraftDataEmpty = (data: IncidentCreateRequest) =>
  contentKey(data) === "{}";

interface Options {
  /** The draft being continued (route param); undefined on a new form. */
  draftId?: string;
  /** Builds the draft from the current form state. Called on every render. */
  snapshot: () => DraftSnapshot;
  /** Files picked on the form that are not stored anywhere yet. */
  pendingFiles: File[];
  /** Called with the files that were uploaded to the draft, to drop them locally. */
  onFilesUploaded: (_files: File[]) => void;
  /** The form has finished loading (and, for a draft, has been filled from it). */
  ready: boolean;
  /** Shows save errors (e.g. 400 field errors) on the form. */
  onSaveError: (_error: unknown) => void;
  /** Shows format errors found before saving. */
  onFormatErrors: (_errors: Record<string, string>) => void;
  /** The form element, so "?publish=1" can submit it once the draft is loaded. */
  formRef?: RefObject<HTMLFormElement | null>;
  /** Fields the form may change by itself after loading; they don't make it dirty. */
  autoFilled?: (keyof IncidentCreateRequest)[];
  /** True while the incident is being created; auto-save waits. */
  paused?: boolean;
}

/** Draft load, save, auto-save, attachments, delete and leave prompt for the Create forms. */
export function useIncidentDraft({
  draftId,
  snapshot,
  pendingFiles,
  onFilesUploaded,
  ready,
  onSaveError,
  onFormatErrors,
  formRef,
  autoFilled = ["title", "workflow_id"],
  paused = false,
}: Options) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const { data: settings = DEFAULT_DRAFT_SETTINGS } = useQuery({
    queryKey: [...INCIDENT_DRAFTS_QUERY_KEY, "settings"],
    queryFn: incidentDraftApi.settings,
    staleTime: 5 * 60_000,
  });

  const draftQuery = useQuery({
    queryKey: [...INCIDENT_DRAFTS_QUERY_KEY, "detail", draftId],
    queryFn: () => incidentDraftApi.get(draftId!),
    enabled: !!draftId,
    retry: false,
    // The form owns the data once loaded; never refetch it under the user.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const [draft, setDraft] = useState<IncidentDraft | null>(null);
  useEffect(() => {
    if (draftQuery.data) setDraft(draftQuery.data);
  }, [draftQuery.data]);

  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [lastSaveWasAuto, setLastSaveWasAuto] = useState(false);
  const [autoSaveFailed, setAutoSaveFailed] = useState(false);

  // Dirty tracking
  const current = snapshot();
  const currentKey =
    contentKey(current.data, [...autoFilled, "draft_id"]) +
    `|files:${pendingFiles.length}`;
  const [baseline, setBaseline] = useState<string | null>(null);
  const currentKeyRef = useRef(currentKey);
  currentKeyRef.current = currentKey;

  // Baseline waits for the form to settle (auto workflow, CTI prefill, draft
  // hydration) so those don't count as edits.
  useEffect(() => {
    if (!ready || baseline !== null) return;
    const timer = setTimeout(() => setBaseline(currentKeyRef.current), 400);
    return () => clearTimeout(timer);
  }, [ready, baseline]);

  const isDirty = baseline !== null && currentKey !== baseline;

  // Publish from the list: submit once loaded and settled; missing fields show as usual.
  const publishRequested =
    !!draftId && new URLSearchParams(location.search).get("publish") === "1";
  const publishedOnceRef = useRef(false);
  useEffect(() => {
    if (!publishRequested || baseline === null || publishedOnceRef.current)
      return;
    const timer = setTimeout(() => {
      publishedOnceRef.current = true;
      navigate(location.pathname, { replace: true });
      formRef?.current?.requestSubmit();
    }, 300);
    return () => clearTimeout(timer);
  }, [publishRequested, baseline, formRef, navigate, location.pathname]);
  const markClean = useCallback(() => setBaseline(currentKeyRef.current), []);

  const invalidateLists = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: INCIDENT_DRAFTS_QUERY_KEY });
  }, [queryClient]);

  // Save
  const savingRef = useRef(false);
  const clientRequestId = useRef(uuidv4());

  const uploadPending = useCallback(
    async (target: IncidentDraft, files: File[]) => {
      const uploaded: File[] = [];
      const stored: IncidentDraftAttachment[] = [];
      const failed: string[] = [];
      for (const file of files) {
        try {
          stored.push(await incidentDraftApi.uploadAttachment(target.id, file));
          uploaded.push(file);
        } catch (err: any) {
          // Server failures are logged by the backend; log the ones that never got there.
          if (!err?.response) {
            void errorLogApi.Report({
              module: "attachment",
              action: "Upload draft attachment",
              error_type: "connection_failed",
              severity: "medium",
              message: "Draft attachment could not be uploaded",
              details: `${err?.message ?? err}; size=${file.size} bytes, type=${file.type}`,
              related_type: "incident_draft",
              related_id: target.id,
              related_label: file.name,
            });
          }
          failed.push(file.name);
        }
      }
      if (uploaded.length) onFilesUploaded(uploaded);
      return { stored, failed };
    },
    [onFilesUploaded],
  );

  /** Saves the draft; returns null when nothing was saved (errors already shown). */
  const saveDraft = useCallback(
    async ({ auto = false }: { auto?: boolean } = {}) => {
      if (savingRef.current) return null;
      const snap = snapshot();
      if (Object.keys(snap.formatErrors).length) {
        if (!auto) {
          onFormatErrors(snap.formatErrors);
          toast.error(
            t(
              "drafts.fixFormatErrors",
              "Fix the highlighted fields to save the draft",
            ),
          );
        }
        return null;
      }
      if (isDraftDataEmpty(snap.data)) {
        if (!auto)
          toast.error(
            t("drafts.emptyDraft", "Enter at least one field to save a draft"),
          );
        return null;
      }

      savingRef.current = true;
      setIsSaving(true);
      const savedKey = currentKeyRef.current;
      const files = [...pendingFiles];
      try {
        const body = {
          data: { ...snap.data, draft_id: undefined },
          completion: snap.completion,
        };
        let saved = draft
          ? await incidentDraftApi.update(draft.id, {
              ...body,
              version: draft.version,
            })
          : await incidentDraftApi.create({
              ...body,
              client_request_id: clientRequestId.current,
            });
        let failedUploads: string[] = [];
        if (files.length) {
          const { stored, failed } = await uploadPending(saved, files);
          saved = { ...saved, attachments: [...saved.attachments, ...stored] };
          failedUploads = failed;
        }
        setDraft(saved);
        queryClient.setQueryData(
          [...INCIDENT_DRAFTS_QUERY_KEY, "detail", saved.id],
          saved,
        );
        setLastSavedAt(new Date());
        setLastSaveWasAuto(auto);
        setAutoSaveFailed(false);
        // Changes made while the request was in flight stay dirty.
        setBaseline(savedKey.replace(/\|files:\d+$/, "|files:0"));
        invalidateLists();
        // The draft is saved; say which files were not, instead of a plain success.
        if (failedUploads.length) {
          toast.warning(
            t("drafts.savedWithUploadFailures", {
              names: failedUploads.join(", "),
              defaultValue: "Draft saved, but {{names}} could not be uploaded",
            }),
          );
        }
        return { ...saved, failedUploads };
      } catch (error: any) {
        if (auto) {
          setAutoSaveFailed(true);
        } else if (error?.response?.status === 409) {
          toast.error(
            error.response.data?.error ||
              t(
                "drafts.conflict",
                "This draft was changed elsewhere. Reload and try again",
              ),
          );
        } else {
          onSaveError(error);
        }
        return null;
      } finally {
        savingRef.current = false;
        setIsSaving(false);
      }
    },
    [
      snapshot,
      pendingFiles,
      draft,
      uploadPending,
      queryClient,
      invalidateLists,
      onSaveError,
      onFormatErrors,
      t,
    ],
  );

  // Auto-save: only drafts saved once, only when changed.
  const saveRef = useRef(saveDraft);
  saveRef.current = saveDraft;
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;
  // During publish an auto-save would upload the pending files to the draft too.
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const hasDraft = !!draft;
  useEffect(() => {
    if (!hasDraft || !settings.autosave_seconds) return;
    const timer = setInterval(() => {
      if (dirtyRef.current && !pausedRef.current)
        void saveRef.current({ auto: true });
    }, settings.autosave_seconds * 1000);
    return () => clearInterval(timer);
  }, [hasDraft, settings.autosave_seconds]);

  // Draft attachments
  const removeDraftAttachment = useCallback(
    async (attachmentId: string) => {
      if (!draft) return;
      try {
        await incidentDraftApi.deleteAttachment(draft.id, attachmentId);
        const drop = (prev: IncidentDraft | null | undefined) =>
          prev
            ? {
                ...prev,
                attachments: prev.attachments.filter(
                  (a) => a.id !== attachmentId,
                ),
              }
            : prev;
        setDraft((prev) => drop(prev) ?? null);
        // Keep the cached detail in sync so reopening the draft doesn't show the file.
        queryClient.setQueryData<IncidentDraft>(
          [...INCIDENT_DRAFTS_QUERY_KEY, "detail", draft.id],
          (prev) => drop(prev) ?? undefined,
        );
      } catch (error) {
        onSaveError(error);
      }
    },
    [draft, onSaveError, queryClient],
  );

  // Delete
  const deleteDraft = useCallback(async () => {
    if (!draft) return false;
    try {
      await incidentDraftApi.remove(draft.id);
      markClean();
      setDraft(null);
      invalidateLists();
      toast.success(t("drafts.deleted", "Draft deleted"));
      return true;
    } catch (error) {
      onSaveError(error);
      return false;
    }
  }, [draft, markClean, invalidateLists, onSaveError, t]);

  /** Call after a successful create (normal or from this draft) to go to the result. */
  const afterCreate = useCallback(
    (path: string) => {
      markClean();
      if (draft) {
        // The backend removed the draft; drop the cached copy of its form data
        // too, so going Back can't refill the form with what was submitted.
        queryClient.removeQueries({
          queryKey: [...INCIDENT_DRAFTS_QUERY_KEY, "detail", draft.id],
        });
        invalidateLists();
      }
      // Replace the leave prompt's extra entry so Back works as before.
      navigate(path, { replace: isGuardEntry() });
    },
    [draft, markClean, invalidateLists, navigate, queryClient],
  );

  // Leave prompt: Save as Draft / Discard / Stay
  const prompt = useUnsavedChangesPrompt(isDirty);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const leaveTo = useCallback(
    (path: string) => {
      if (isDirty) setPendingPath(path);
      else navigate(path);
    },
    [isDirty, navigate],
  );
  const leaveDialog = useMemo(
    () => ({
      isOpen: prompt.isOpen || pendingPath !== null,
      stay: () => {
        prompt.stay();
        setPendingPath(null);
      },
      discard: () => {
        if (pendingPath !== null) {
          const path = pendingPath;
          setPendingPath(null);
          markClean();
          navigate(path);
        } else {
          prompt.leave();
        }
      },
      saveAndLeave: async () => {
        const saved = await saveRef.current();
        if (!saved) return; // errors are shown; stay on the form
        if (pendingPath !== null) {
          const path = pendingPath;
          setPendingPath(null);
          navigate(path);
        } else {
          prompt.leave();
        }
      },
    }),
    [prompt, pendingPath, markClean, navigate],
  );

  return {
    settings,
    draft,
    isLoading: !!draftId && draftQuery.isLoading,
    notFound: !!draftId && draftQuery.isError,
    isDraft: !!draft,
    isDirty,
    isSaving,
    lastSavedAt,
    lastSaveWasAuto,
    autoSaveFailed,
    saveDraft,
    markClean,
    deleteDraft,
    afterCreate,
    /** "x of y required" for the form as it is now (not as last saved). */
    completion: current.completion,
    draftAttachments: draft?.attachments ?? [],
    removeDraftAttachment,
    leaveTo,
    leaveDialog,
  };
}
