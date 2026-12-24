import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useQuery,
  useQueries,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { toast } from "sonner";
import {
  eoFileApi,
  eoRecordApi,
  eoRecordTypeApi,
  eoWorkflowApi,
} from "../api/eoRecords";
import {
  eoDocumentaDisabledMessage,
  eoErrorMessage,
  flattenRecordValues,
  resolveEffectiveFields,
} from "../lib/eoFields";
import { eoLiveQuery, refreshEoLive } from "../lib/eoLive";
import type {
  EoDocumentaStatus,
  EoFieldDefinition,
  EoRecord,
  EoRecordFilter,
  EoRecordSearchBody,
  EoRecordCreateRequest,
  EoRecordFile,
  EoRecordListResponse,
  EoRecordUpdateRequest,
  EoRecordType,
  EoTransitionRequest,
  EoWorkflowState,
} from "../types/eoRecord";
import type { Department, User } from "../types";

// ──────────────────────────────────────────────────
// Query Keys
// ──────────────────────────────────────────────────

export const eoKeys = {
  all: ["eo"] as const,
  types: () => [...eoKeys.all, "record-types"] as const,
  typeFields: (typeId: string) =>
    [...eoKeys.all, "record-type-fields", typeId] as const,
  states: (workflowId: string) =>
    [...eoKeys.all, "workflow-states", workflowId] as const,
  lists: () => [...eoKeys.all, "list"] as const,
  list: (filter: EoRecordFilter) => [...eoKeys.lists(), filter] as const,
  search: (body: EoRecordSearchBody) =>
    [...eoKeys.all, "search", body] as const,
  myAssigned: (filter: EoRecordFilter) =>
    [...eoKeys.all, "my-assigned", filter] as const,
  details: () => [...eoKeys.all, "detail"] as const,
  detail: (id: string) => [...eoKeys.details(), id] as const,
  transitions: (id: string) => [...eoKeys.all, "transitions", id] as const,
  childrenOf: (id: string) => [...eoKeys.all, "children", id] as const,
  children: (id: string, page: number, typeId?: string) =>
    [...eoKeys.childrenOf(id), typeId ?? "all", page] as const,
  // historyOf is the PREFIX of every history page, so one invalidation
  // reaches page 7 of a trail as well as page 1 — see useExecuteEoTransition.
  historyOf: (id: string) => [...eoKeys.all, "history", id] as const,
  history: (id: string, page: number) =>
    [...eoKeys.historyOf(id), page] as const,
  comments: () => [...eoKeys.all, "comments"] as const,
  commentsOf: (id: string) => [...eoKeys.comments(), id] as const,
  linked: (id: string, linkTypeKey: string) =>
    [...eoKeys.all, "linked", id, linkTypeKey] as const,
  escalationsOf: (id: string) => [...eoKeys.all, "escalations", id] as const,
  documenta: () => [...eoKeys.all, "documenta-status"] as const,
  files: (recordId: string) => [...eoKeys.all, "files", recordId] as const,
  fileImage: (recordId: string, fileId: string) =>
    [...eoKeys.all, "file-image", recordId, fileId] as const,
  directory: () => [...eoKeys.all, "directory"] as const,
};

const EO_DIRECTORY_STALE_MS = 5 * 60 * 1000;

export function useEoUserDirectory(enabled = true) {
  return useQuery({
    queryKey: eoKeys.directory(),
    queryFn: () => eoRecordApi.directory(),
    enabled,
    staleTime: EO_DIRECTORY_STALE_MS,
    retry: false,
    select: (res) => ({ data: (res.data?.users ?? []) as unknown as User[] }),
  });
}

export function useEoDepartmentDirectory(enabled = true) {
  return useQuery({
    queryKey: eoKeys.directory(),
    queryFn: () => eoRecordApi.directory(),
    enabled,
    staleTime: EO_DIRECTORY_STALE_MS,
    retry: false,
    select: (res) => ({
      data: (res.data?.departments ?? []) as unknown as Department[],
    }),
  });
}

// ──────────────────────────────────────────────────
// Catalogue queries
// ──────────────────────────────────────────────────

/**
 * How long the type catalogue and its field definitions are trusted.
 *
 * NOT Infinity, which is what this was. The point of the record-type designer
 * is that an administrator adds a type, or a field, WITHOUT a restart — and
 * under `staleTime: Infinity, gcTime: Infinity` the new type stayed invisible
 * to every already-open tab until someone hard-reloaded it, which defeats the
 * feature. A five-minute window keeps the catalogue off the hot path (every
 * render inside it is still served from cache) while making "wait a moment,
 * or revisit the page" enough to see the change — which is what an
 * administrator will try first.
 */
const EO_CATALOGUE_STALE_MS = 5 * 60 * 1000;
const EO_CATALOGUE_GC_MS = 30 * 60 * 1000;

export function useEoRecordTypes(enabled = true) {
  return useQuery({
    queryKey: eoKeys.types(),
    queryFn: () => eoRecordTypeApi.list(),
    enabled,
    staleTime: EO_CATALOGUE_STALE_MS,
    gcTime: EO_CATALOGUE_GC_MS,
  });
}

/**
 * The effective field set for one record type: its own definitions merged with
 * every ancestor's. The server has no endpoint for this, so the ancestors'
 * definitions are fetched alongside and merged here by the same rules the
 * server uses (see lib/eoFields.ts).
 */
export function useEoEffectiveFields(typeId?: string) {
  const typesQuery = useEoRecordTypes();
  const allTypes = useMemo<EoRecordType[]>(
    () => typesQuery.data?.data ?? [],
    [typesQuery.data],
  );

  const typesById = useMemo(
    () => new Map(allTypes.map((t) => [t.id, t])),
    [allTypes],
  );

  // The chain of type ids whose definitions we need: the type and its ancestors.
  const chainIds = useMemo(() => {
    if (!typeId) return [] as string[];
    const ids: string[] = [];
    const seen = new Set<string>();
    let cur = typesById.get(typeId);
    while (cur && !seen.has(cur.id) && ids.length < 32) {
      seen.add(cur.id);
      ids.push(cur.id);
      cur = cur.parent_type_id ? typesById.get(cur.parent_type_id) : undefined;
    }
    return ids;
  }, [typeId, typesById]);

  const fieldQueries = useQueries({
    queries: chainIds.map((id) => ({
      queryKey: eoKeys.typeFields(id),
      queryFn: () => eoRecordTypeApi.listFields(id),
      // Same window as the catalogue, for the same reason: a field added in
      // the designer must reach an open tab without a hard reload.
      staleTime: EO_CATALOGUE_STALE_MS,
      gcTime: EO_CATALOGUE_GC_MS,
    })),
  });

  // useQueries returns a new array identity each render; key the memo off the
  // ids and the settled/raw payloads instead.
  const defsSignature = fieldQueries.map((q) => q.dataUpdatedAt).join(",");
  const fields = useMemo<EoFieldDefinition[]>(() => {
    if (!typeId) return [];
    const defsByTypeId = new Map<string, EoFieldDefinition[]>();
    chainIds.forEach((id, i) => {
      defsByTypeId.set(id, fieldQueries[i]?.data?.data ?? []);
    });
    return resolveEffectiveFields(
      typesById.get(typeId),
      typesById,
      defsByTypeId,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId, chainIds, typesById, defsSignature]);

  return {
    fields,
    isLoading: typesQuery.isLoading || fieldQueries.some((q) => q.isLoading),
    error: typesQuery.error ?? fieldQueries.find((q) => q.error)?.error ?? null,
  };
}

/**
 * Workflow states for a record type's workflow, so the register can print a
 * state NAME where the record only carries a state_id.
 *
 * This endpoint belongs to the workflows module (permission `workflows:view`,
 * licence feature `workflows`), which an EO-only user may not hold, so it is
 * allowed to fail: `retry: false` and the caller falls back to "—".
 */
export function useEoWorkflowStates(workflowId?: string | null) {
  return useQuery({
    queryKey: eoKeys.states(workflowId ?? ""),
    queryFn: () => eoWorkflowApi.listStates(workflowId as string),
    enabled: !!workflowId,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

/** state_id → state, across every record type's workflow in one map. */
export function useEoStateMap(workflowIds: string[]) {
  const queries = useQueries({
    queries: workflowIds.map((id) => ({
      queryKey: eoKeys.states(id),
      queryFn: () => eoWorkflowApi.listStates(id),
      staleTime: Infinity,
      gcTime: Infinity,
      retry: false,
    })),
  });

  const signature = queries.map((q) => q.dataUpdatedAt).join(",");
  return useMemo(() => {
    const map = new Map<string, EoWorkflowState>();
    for (const q of queries) {
      for (const s of q.data?.data ?? []) map.set(s.id, s);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}

// ──────────────────────────────────────────────────
// Record queries
// ──────────────────────────────────────────────────

/**
 * Options a caller may narrow a register query with. `enabled` exists because
 * the register page must CALL both useEoRecords and useEoMyAssigned (hooks
 * cannot be conditional) while only one of them is the route's own: without
 * it, every register render fired two full list requests and discarded one.
 */
interface EoListQueryOptions {
  enabled?: boolean;
}

export function useEoRecords(
  filter: EoRecordFilter = {},
  options: EoListQueryOptions = {},
) {
  return useQuery({
    queryKey: eoKeys.list(filter),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.list(filter),
    enabled: options.enabled ?? true,
  });
}

/**
 * POST /eo-records/search — the only list route that binds a BODY, which is
 * what lets the record picker send `record_type_id` as the []string the
 * handler's filter actually declares (the GET form needs repeated params).
 *
 * `enabled` is how the picker avoids querying the whole register until its
 * dropdown is opened, and keepPreviousData stops the result list blanking
 * between keystrokes while the debounced term catches up.
 */
export function useEoRecordSearch(body: EoRecordSearchBody, enabled = true) {
  return useQuery({
    queryKey: eoKeys.search(body),
    queryFn: () =>
      eoRecordApi.search(body as unknown as Record<string, unknown>),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useEoMyAssigned(
  filter: EoRecordFilter = {},
  options: EoListQueryOptions = {},
) {
  return useQuery({
    queryKey: eoKeys.myAssigned(filter),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.myAssigned(filter),
    enabled: options.enabled ?? true,
  });
}

interface EoRecordQueryOptions {
  /**
   * Whether a refused read is worth retrying. The detail PAGE wants the
   * default (a flaky network should not look like a missing record); a
   * SPECULATIVE read does not — see the `link` resolution in EoFieldValue,
   * where a 403 is the expected answer for a record the reader may not see
   * and retrying it only multiplies the refusals.
   */
  retry?: boolean;
}

export function useEoRecord(id: string, options: EoRecordQueryOptions = {}) {
  return useQuery({
    queryKey: eoKeys.detail(id),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.getById(id),
    enabled: !!id,
    ...(options.retry === undefined ? {} : { retry: options.retry }),
  });
}

export interface EoDirectiveWindow {
  start?: string;
  end?: string;
}

const eoIsDirective = (r?: EoRecord): boolean =>
  !!r && Object.hasOwn(r.values ?? {}, "origin_date");

const eoDay = (v: unknown): string | undefined =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)
    ? v.slice(0, 10)
    : undefined;

export function useEoDirectiveWindow(
  parentId: string,
  parent?: EoRecord,
): EoDirectiveWindow {
  const first = useEoRecord(parent ? "" : parentId, { retry: false });
  const r1 = parent ?? first.data?.data;
  const second = useEoRecord(
    r1 && !eoIsDirective(r1) ? (r1.parent_record_id ?? "") : "",
    { retry: false },
  );
  const r2 = second.data?.data;
  const third = useEoRecord(
    r2 && !eoIsDirective(r2) ? (r2.parent_record_id ?? "") : "",
    { retry: false },
  );
  const directive = [r1, r2, third.data?.data].find(eoIsDirective);
  return {
    start: eoDay(directive?.values?.origin_date),
    end: eoDay(directive?.due_date),
  };
}

export function useEoLinkedRecords(id: string, linkTypeKey: string) {
  return useQuery({
    queryKey: eoKeys.linked(id, linkTypeKey),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.getLinked(id, linkTypeKey),
    enabled: !!id,
  });
}

export function useEoRecordComments(id: string) {
  return useQuery({
    queryKey: eoKeys.commentsOf(id),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.getComments(id, true),
    enabled: !!id,
  });
}

export function useAddEoComment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => eoRecordApi.addComment(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: eoKeys.comments() }),
  });
}

export function useEoRecordEscalations(id: string) {
  return useQuery({
    queryKey: eoKeys.escalationsOf(id),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.getEscalations(id),
    enabled: !!id,
  });
}

export function useEoTransitions(id: string) {
  return useQuery({
    queryKey: eoKeys.transitions(id),
    ...eoLiveQuery,
    queryFn: () => eoRecordApi.getAvailableTransitions(id),
    enabled: !!id,
  });
}

/**
 * The direct children of one record — a PAGINATED list, not an array.
 *
 * GET /eo-records/:id/children is routed through the handler's shared `list`
 * (eo_record_handler.go Children), so it clamps page and limit and answers
 * with the same {data, page, limit, total_items, total_pages} envelope the
 * register does. The default limit is 20. This hook was written as though the
 * route returned every child, so a Directive with thirty Tasks showed twenty
 * of them under a badge that said "20" — a count the page could not
 * substantiate and a truncation nothing announced.
 *
 * Previous data is kept so paging the tab does not blank the table between
 * pages — but ONLY WHILE IT BELONGS TO THE SAME RECORD; see below.
 */
export const EO_CHILDREN_PAGE_SIZE = 20;

/**
 * The same guard `useEoHistory` carries, for the same reason.
 *
 * `keepPreviousData` is per-OBSERVER, not per-key: it hands back whatever this
 * hook last held, including the PREVIOUS RECORD's children when the id changes
 * under a mounted page. The detail route is reused between records (App.tsx
 * renders it with no `key`, so following a child link navigates without
 * remounting), so a parent's rows — and its total, on the tab's badge — stood
 * under the child's header for the length of a round trip, unmarked. In a
 * statutory register, one record's rows under another record's header is a
 * false statement about both.
 *
 * Children carry `parent_record_id` and the server sets it to the parent that
 * was asked for (verified on the wire: GET /eo-records/:id/children returns
 * rows whose `parent_record_id` equals `:id`), so the question is answerable
 * from the data itself rather than from a remembered id. Same record, keep the
 * placeholder; different record, or a previous page too empty to tell, drop it
 * and let the spinner say the read is in flight.
 */
const sameChildrenPlaceholder =
  (id: string) => (previous: EoRecordListResponse | undefined) =>
    previous && previous.data[0]?.parent_record_id === id
      ? previous
      : undefined;

export function useEoChildren(id: string, page = 1, typeId?: string) {
  return useQuery({
    queryKey: eoKeys.children(id, page, typeId),
    ...eoLiveQuery,
    queryFn: () =>
      eoRecordApi.getChildren(id, {
        page,
        limit: EO_CHILDREN_PAGE_SIZE,
        record_type_id: typeId ? [typeId] : undefined,
      }),
    enabled: !!id,
    placeholderData: sameChildrenPlaceholder(id),
  });
}

// ──────────────────────────────────────────────────
// Mutations
// ──────────────────────────────────────────────────
//
// Create and update deliberately carry NO onError toast. A 400 from the EO API
// is `{errors: {field_key: message}}`, and the form needs that map to put each
// message under its own control — so the page handles the rejection in its
// mutateAsync catch and toasts there. Transition keeps its toast because it
// has no per-field surface to map onto.

export function useCreateEoRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: EoRecordCreateRequest) => eoRecordApi.create(data),
    onSuccess: () => {
      void refreshEoLive(queryClient);
    },
  });
}

export function useUpdateEoRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: EoRecordUpdateRequest }) =>
      eoRecordApi.update(id, data),
    onSuccess: () => {
      void refreshEoLive(queryClient);
    },
  });
}

export function useExecuteEoTransition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: EoTransitionRequest }) =>
      eoRecordApi.transition(id, data),
    onSuccess: () => {
      void refreshEoLive(queryClient);
    },
    // NO onError toast. A transition refusal is usually
    // `{success:false, errors:{field_key: message}}` with no message beside
    // it, and the modal maps that map onto its own controls — a toast here
    // would either say "Failed to execute transition" over the top of the
    // real answer, or duplicate it. The modal's onError owns the wording.
  });
}

// ──────────────────────────────────────────────────
// Attachments (§7.12)
// ──────────────────────────────────────────────────

/** Nothing has told us otherwise yet. */
const EO_DOCUMENTA_ASSUMED: EoDocumentaStatus = { available: true };

/**
 * Whether EO documents can be stored in this deployment.
 *
 * There is no endpoint that answers this. The upload route refuses with a 503
 * naming EO_DOCUMENTA_ENABLED=false, and that refusal is the only signal there
 * is — so it is written into the query cache and every file field reads it
 * from there. One field's 503 therefore teaches the rest of the form, instead
 * of each one having to fail on its own before it can say so.
 *
 * `enabled: false` with a queryFn that is never called is deliberate: the
 * query exists purely as a SUBSCRIPTION to a cache entry the mutation below
 * writes.
 */
export function useEoDocumentaStatus(): EoDocumentaStatus {
  const { data } = useQuery<EoDocumentaStatus>({
    queryKey: eoKeys.documenta(),
    queryFn: async () => EO_DOCUMENTA_ASSUMED,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data ?? EO_DOCUMENTA_ASSUMED;
}

/**
 * POST /eo-records/:id/files — the only way to obtain a Documenta file id.
 *
 * No toast and no onError beyond the status flag: the refusals are per-field
 * facts (503 the deployment, 409 this record's missing folder, 502 an
 * unusable id from Documenta) and belong under the control the user just
 * used, in the server's own words. The record's caches are NOT invalidated,
 * because an upload changes nothing about the record until the form is saved
 * with the returned id.
 */
export function useUploadEoRecordFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ recordId, file }: { recordId: string; file: File }) =>
      eoFileApi.upload(recordId, file),
    onSuccess: () => {
      queryClient.setQueryData<EoDocumentaStatus>(eoKeys.documenta(), {
        available: true,
      });
    },
    onError: (error: unknown) => {
      // The PAYLOAD decides, not the status: a proxy's bare 503 is a network
      // failure of this one upload, not a statement about the deployment.
      const disabled = eoDocumentaDisabledMessage(error);
      if (disabled) {
        queryClient.setQueryData<EoDocumentaStatus>(eoKeys.documenta(), {
          available: false,
          message: disabled,
        });
      }
    },
  });
}

/**
 * Blob types a preview may RENDER. Everything else is handed over as bytes.
 *
 * application/pdf is deliberately NOT here. Chromium will not run its PDF
 * viewer inside a sandboxed frame (verified headful: sandbox="", and every
 * sandbox token set that omits allow-same-origin, gives a blocked-plugin
 * placeholder), and allow-same-origin is categorically unavailable because a
 * blob: URL carries this application's origin. A PDF is therefore saved, not
 * previewed: a safe download beats a preview that renders blank.
 */
export const EO_PREVIEWABLE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "text/plain",
]);

/** "text/html; charset=utf-8" → "text/html"; anything unparseable → "". */
export const baseMimeType = (type: string | undefined): string =>
  (type ?? "").split(";")[0].trim().toLowerCase();

/** What a preview is currently showing, as an object URL the frame loads. */
export interface EoFilePreviewState {
  url: string;
  name: string;
  type: string;
}

/**
 * Download / preview for one record's files.
 *
 * Both routes are authenticated and stream the bytes through Automax, so a
 * bare <a href> cannot be used: without the Bearer header it would 401, and
 * the global interceptor turns a 401 into a logout. The bytes come back
 * through apiClient as a Blob and are handed to the browser from an object
 * URL — the same shape documentApi.download already uses for DMS files.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * WHY PREVIEW IS NOT A WINDOW, AND WHY THE SERVER'S CSP DOES NOT REACH IT
 * ────────────────────────────────────────────────────────────────────────────
 * This was stored XSS until it was caught in review, and the mistake is one
 * any "preview a file" feature will make again, so it is written down here.
 *
 * The first version did `window.open("", "_blank")` and then set that
 * window's location to `URL.createObjectURL(blob)`. A `blob:` URL inherits
 * THE ORIGIN THAT CREATED IT — this application's. So an uploaded .html or
 * .svg previewed that way ran as first-party script: the JWT in
 * localStorage, the session, and every authenticated endpoint the viewer can
 * reach. Any user who could attach a file to a record could attack any user
 * who previewed it.
 *
 * Task B3 serves previews with `Content-Disposition: inline`,
 * `X-Content-Type-Options: nosniff` and `Content-Security-Policy:
 * default-src 'none'`, and those headers are correct. THEY ONLY APPLY WHEN
 * THE BROWSER FETCHES THE SERVER'S URL. Fetching the bytes with XHR throws
 * the response headers away; re-wrapping the body in a blob URL creates a
 * NEW document with no CSP at all, on a more dangerous origin than the one
 * the server put it on. The backend did the right thing and the frontend
 * undid it. A preview that re-hosts bytes must re-create the protection the
 * headers were providing, because it cannot inherit it.
 *
 * Two defences, both needed:
 *
 *  1. AN ALLOWLIST OF RENDERABLE TYPES, decided from the Blob's own `type`.
 *     `text/html` and `image/svg+xml` are the live vectors and are not on
 *     it; an empty or unrecognised type is not on it either. Anything off
 *     the list is never rendered — it is re-wrapped as
 *     `application/octet-stream` and saved, which cannot execute.
 *  2. A SANDBOXED FRAME, never a window. The frame carries `sandbox` WITHOUT
 *     `allow-same-origin`, so its document gets an opaque origin and a type
 *     that somehow slipped the allowlist still cannot reach this origin, its
 *     storage or its cookies. Navigating a window gives none of that.
 *
 * The download path is unaffected: `a.download` makes the browser save the
 * bytes rather than render them.
 */
export function useEoFileActions(recordId?: string) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<EoFilePreviewState | null>(null);

  /**
   * A READ refused for the same deployment reason teaches the shared flag
   * too. Without this, "one field's 503 teaches the rest of the form" was
   * true of uploads only, and a form went on offering a dropzone while every
   * download was being refused for exactly the reason the dropzone hides.
   */
  const noteDocumentaRefusal = (error: unknown) => {
    const disabled = eoDocumentaDisabledMessage(error);
    if (disabled) {
      queryClient.setQueryData<EoDocumentaStatus>(eoKeys.documenta(), {
        available: false,
        message: disabled,
      });
    }
  };

  /** Hands a blob to the browser as a saved file. Never renders it. */
  const saveBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  /**
   * What to call a file on disk, most authoritative first.
   *
   * THE SERVER'S NAME WINS. `fileName` is whatever the caller happened to
   * know — on a form, the name of the File object this browser uploaded a
   * moment ago, and nothing at all for a file somebody else attached. The
   * Content-Disposition name is what Documenta stores, so it is right for
   * every reader and not just the uploader. The generic default is the last
   * resort it was always meant to be, reached only when the header is
   * genuinely absent AND the caller knew no name.
   */
  const savedAs = (served?: string, known?: string) =>
    served || known || t("eo.file.defaultName", "attachment");

  const download = async (fileId: string, fileName?: string) => {
    if (!recordId) return;
    setBusyId(fileId);
    try {
      const { blob, fileName: served } = await eoFileApi.download(
        recordId,
        fileId,
      );
      saveBlob(blob, savedAs(served, fileName));
    } catch (error: unknown) {
      noteDocumentaRefusal(error);
      toast.error(
        eoErrorMessage(
          error,
          t("eo.file.downloadFailed", "Could not open that file"),
        ),
      );
    } finally {
      setBusyId(null);
    }
  };

  const closePreview = () =>
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });

  const openPreview = async (fileId: string, fileName?: string) => {
    if (!recordId) return;
    setBusyId(fileId);
    try {
      const { blob, fileName: served } = await eoFileApi.preview(
        recordId,
        fileId,
      );
      const name = savedAs(served, fileName);
      const type = baseMimeType(blob.type);
      if (!EO_PREVIEWABLE_TYPES.has(type)) {
        // Re-wrapped so the type cannot drive a renderer anywhere, including
        // whatever the browser does with a dragged or re-opened download.
        saveBlob(new Blob([blob], { type: "application/octet-stream" }), name);
        toast.info(
          t(
            "eo.file.previewNotSupported",
            "This kind of file cannot be previewed safely, so it was downloaded instead.",
          ),
        );
        return;
      }
      setPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url: URL.createObjectURL(blob), name, type };
      });
    } catch (error: unknown) {
      noteDocumentaRefusal(error);
      toast.error(
        eoErrorMessage(
          error,
          t("eo.file.previewFailed", "Could not preview that file"),
        ),
      );
    } finally {
      setBusyId(null);
    }
  };

  return { download, openPreview, closePreview, preview, busyId };
}

// ──────────────────────────────────────────────────
// Attachments tab
// ──────────────────────────────────────────────────

/** Image types the attachments tab may show as an <img> thumbnail. */
export const EO_THUMBNAIL_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

/**
 * Every file the record holds, as metadata only: GET /eo-records/:id/files.
 * Refreshed by useUpdateEoRecord / useExecuteEoTransition, which are the only
 * ways a file joins or leaves a record.
 */
export function useEoRecordFiles(recordId: string | undefined) {
  return useQuery({
    queryKey: eoKeys.files(recordId ?? ""),
    queryFn: async (): Promise<EoRecordFile[]> =>
      (await eoFileApi.list(recordId!)).data ?? [],
    enabled: !!recordId,
  });
}

/** Whether a listed file can be shown as an <img>. */
export const isEoThumbnailFile = (file: EoRecordFile): boolean =>
  !file.unavailable && EO_THUMBNAIL_TYPES.has(baseMimeType(file.mime_type));

/**
 * The bytes of one listed IMAGE, for its thumbnail and the lightbox. Other
 * files are never fetched until someone opens or downloads them.
 *
 * The blob is re-typed with the listed type, which isEoThumbnailFile has
 * checked against the raster allowlist, so an object URL made from it is
 * always png/jpeg/gif/webp, never svg or html.
 */
export function useEoImageBlob(
  recordId: string | undefined,
  file: EoRecordFile | undefined,
) {
  const isImage = !!file && isEoThumbnailFile(file);
  return useQuery({
    queryKey: eoKeys.fileImage(recordId ?? "", file?.id ?? ""),
    queryFn: async (): Promise<Blob> => {
      const { blob } = await eoFileApi.preview(recordId!, file!.id);
      return new Blob([blob], { type: baseMimeType(file!.mime_type) });
    },
    enabled: !!recordId && isImage,
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * An object URL for an image blob from useEoImageBlob. Revoked on change and
 * on unmount.
 */
export function useEoThumbnailUrl(blob?: Blob): string | undefined {
  const [made, setMade] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setMade({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  // A URL made for an earlier blob is never handed out for the current one.
  return blob && made?.blob === blob ? made.url : undefined;
}

const EO_TASK_PLAN_ONLY_KEYS = new Set([
  "parent_plan",
  "sequence",
  "planned_percent",
  "time_standard_days",
  "milestone",
]);

export function useEoTaskPlanOnlyKeys(
  typeKey: string | undefined,
  parentId: string | null | undefined,
): Set<string> {
  const isTask = typeKey === "eo_task";
  const parent = useEoRecord(isTask ? (parentId ?? "") : "", { retry: false })
    .data?.data;
  const parentValues = parent?.values ?? {};
  const parentIsAssignment = Object.hasOwn(parentValues, "assigned_body");
  const grand = useEoRecord(
    isTask && parentIsAssignment ? (parent?.parent_record_id ?? "") : "",
    { retry: false },
  ).data?.data;
  if (!isTask) return EMPTY_KEYS;
  const top = parentIsAssignment ? grand : parent;
  const values = top?.values ?? {};
  const planned =
    parent?.plan_needed === true ||
    Object.hasOwn(values, "plan_end") ||
    Object.hasOwn(values, "plan_name") ||
    values.plan_required === "plan";
  return planned ? EMPTY_KEYS : EO_TASK_PLAN_ONLY_KEYS;
}

const EMPTY_KEYS = new Set<string>();

export function useEoTaskPlanState(task: EoRecord | undefined): {
  planId: string;
  code: string | undefined;
} {
  const planType = useEoRecordTypes().data?.data?.find(
    (rt) => rt.key === "eo_execution_plan",
  );
  const linked =
    typeof task?.values?.parent_plan === "string"
      ? (task.values.parent_plan as string)
      : "";
  const parent = useEoRecord(
    task && !linked ? (task.parent_record_id ?? "") : "",
    { retry: false },
  ).data?.data;
  const parentIsPlan = !!parent && parent.record_type_id === planType?.id;
  const parentIsAssignment =
    !!parent && Object.hasOwn(parent.values ?? {}, "assigned_body");
  const decisionPlans = useEoChildren(
    parentIsAssignment ? (parent?.parent_record_id ?? "") : "",
    1,
    planType?.id,
  ).data?.data;
  const latest = useMemo(
    () =>
      parentIsAssignment
        ? [...(decisionPlans ?? [])]
            .filter((p) => p.record_type_id === planType?.id)
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .at(-1)?.id
        : undefined,
    [parentIsAssignment, decisionPlans, planType?.id],
  );
  const planId = linked || (parentIsPlan ? (parent?.id ?? "") : (latest ?? ""));
  const plan = useEoRecord(planId, { retry: false }).data?.data;
  const states = useEoWorkflowStates(planId ? planType?.workflow_id : undefined)
    .data?.data;
  const code =
    plan && plan.record_type_id === planType?.id
      ? states?.find((st) => st.id === plan.state_id)?.code
      : undefined;
  return { planId, code };
}

export function useEoTasksAcross(
  decisionId: string | undefined,
  assignmentTypeId: string | undefined,
  taskTypeId: string | undefined,
  planId?: string,
): { tasks: EoRecord[]; assignments: EoRecord[]; isLoading: boolean } {
  const enabled = !!decisionId && !!assignmentTypeId && !!taskTypeId;
  const assignmentsQuery = useQuery({
    queryKey: [...eoKeys.lists(), "tasksAcross", decisionId, assignmentTypeId],
    ...eoLiveQuery,
    queryFn: () =>
      eoRecordApi.getChildren(decisionId as string, {
        limit: 100,
        record_type_id: [assignmentTypeId as string],
      }),
    enabled,
  });
  const assignments = assignmentsQuery.data?.data ?? [];
  const taskQueries = useQueries({
    queries: assignments.map((a) => ({
      queryKey: [...eoKeys.lists(), "tasksAcross", a.id, taskTypeId],
      ...eoLiveQuery,
      queryFn: () =>
        eoRecordApi.getChildren(a.id, {
          limit: 100,
          record_type_id: [taskTypeId as string],
        }),
      enabled,
    })),
  });
  const tasks = useMemo(() => {
    const all = taskQueries.flatMap((q) => q.data?.data ?? []);
    const scoped = planId
      ? all.filter((task) => {
          const ref = flattenRecordValues(task).parent_plan;
          const id =
            ref && typeof ref === "object" ? (ref as { id?: unknown }).id : ref;
          return id === planId;
        })
      : all;
    return [...scoped].sort((a, b) =>
      String(a.reference).localeCompare(String(b.reference), undefined, {
        numeric: true,
      }),
    );
  }, [taskQueries, planId]);
  return {
    tasks,
    assignments,
    isLoading:
      enabled &&
      (assignmentsQuery.isLoading || taskQueries.some((q) => q.isLoading)),
  };
}
