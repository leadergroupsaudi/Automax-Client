import React from "react";
import { useTranslation } from "react-i18next";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  Cog,
  FolderX,
  MessageSquare,
  Pencil,
  Plus,
  RotateCw,
} from "lucide-react";
import {
  eoHistoryActor,
  eoHistoryStep,
  eoHistoryTime,
  type EoHistoryState,
} from "../../lib/eoHistory";
import type {
  EoFieldDefinition,
  EoHistoryChange,
  EoRecordHistoryResponse,
} from "../../types/eoRecord";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { EoFieldValue } from "./EoFieldValue";

interface EoRecordHistoryProps {
  query: UseQueryResult<EoRecordHistoryResponse, unknown>;
  page: number;
  onPageChange: (page: number) => void;
  fields?: EoFieldDefinition[];
}

/**
 * The audit trail of one record: who did what to it, when, and what they said.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * "NOTHING HAS HAPPENED" AND "WE COULD NOT ASK" ARE DIFFERENT SENTENCES
 * ────────────────────────────────────────────────────────────────────────────
 * This register is statutory. An officer who is shown an empty trail will
 * conclude that the record has not been touched — so a failed read must never
 * borrow that wording, which is what the children tab beside it still does
 * (`children.length === 0` after an error renders "This record has no
 * children", permanently, with nothing to press). One of those sentences is a
 * fact about the record; the other is a fact about the network. They are
 * branched apart here, the failure is announced as an alert, and it carries
 * the retry the empty state has no need of.
 *
 * A failure that arrives on top of rows already on screen keeps the rows AND
 * says so, rather than replacing a trail the officer is reading with a panel.
 */
const TONES = {
  created: {
    dot: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  moved: {
    dot: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  },
  edited: {
    dot: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  },
  system: {
    dot: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  },
  warn: {
    dot: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

const StatePill: React.FC<{ strong?: boolean; children: React.ReactNode }> = ({
  strong,
  children,
}) => (
  <bdi
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
      strong
        ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200"
        : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
    }`}
  >
    {children}
  </bdi>
);

const folderNote = (comment: string) =>
  comment.trim().startsWith("documenta folder not created");

export const EoRecordHistory: React.FC<EoRecordHistoryProps> = ({
  query,
  page,
  onPageChange,
  fields = [],
}) => {
  const { t, i18n } = useTranslation();
  const { showDate, showDatesIn } = useCalendarDate();
  const fieldFor = (c: EoHistoryChange): EoFieldDefinition =>
    fields.find((f) => f.key === c.key) ??
    ({
      key: c.key,
      label: c.label,
      label_ar: c.label_ar,
      kind: c.kind,
    } as unknown as EoFieldDefinition);
  const changeLabel = (c: EoHistoryChange) =>
    (lang.startsWith("ar") ? c.label_ar : c.label) || c.label || c.key;
  const lang = i18n.language;

  const entries = query.data?.data ?? [];
  const pages = Math.max(1, query.data?.total_pages ?? 1);

  /**
   * ────────────────────────────────────────────────────────────────────────
   * "THIS PAGE IS EMPTY" IS NOT "THIS RECORD HAS NO HISTORY"
   * ────────────────────────────────────────────────────────────────────────
   * The empty sentence is keyed on the SERVER'S TOTAL, never on the length of
   * the array on screen. A successful read can return an empty array with a
   * non-zero total: eoClampPaging clamps `page` to >= 1 and never to
   * `total_pages`, so a page past the end answers 200 with
   * `{data: [], total_items: 5, total_pages: 1}` (verified against the live
   * route at ?page=9). Keyed on `entries.length` this panel printed "Nothing
   * has been recorded against this record yet." next to a tab badge reading 5
   * — the same lie as the error state's, through a second door, and with the
   * pager inside the non-empty branch there was no control left to escape by.
   *
   * So: `total === 0` is an empty trail. An empty page with a non-zero total
   * is a position, it says so, and it carries its own way back.
   *
   * AND A SUCCESSFUL READ THAT CARRIES NEITHER ROWS NOR A TOTAL IS NEITHER.
   * `trailIsEmpty` and `pastTheEnd` both need a NUMBER, and `entries.length >
   * 0` is false, so an envelope without `total_items` — "an older server, or
   * a shape that changes under us", the case this file's badge rule already
   * contemplates — rendered NOTHING AT ALL: no sentence, no alert, no pager.
   * A blank panel in a statutory register reads as an empty trail, which is
   * the very lie the two guards above exist to prevent, told in silence. It
   * is unreachable against this backend; it is closed anyway, because this is
   * the one panel whose whole job is never to render a misleading nothing.
   */
  const total = query.data?.total_items;
  const trailIsEmpty = total === 0;
  const pastTheEnd =
    entries.length === 0 && typeof total === "number" && total > 0;
  const unreadable = entries.length === 0 && typeof total !== "number";

  if (query.isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
      </div>
    );
  }

  /** "—" for a state the server could not name. Never an empty gap. */
  const stateText = (state: EoHistoryState) =>
    state.name || t("eo.table.unknownState", "—");

  const locale = lang.startsWith("ar") ? "ar" : "en";
  const dayLabel = (iso: string) => {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return "";
    const today = new Date(query.dataUpdatedAt || iso);
    const startOf = (d: Date) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((startOf(today) - startOf(at)) / 86400000);
    if (diff === 0) return t("eo.detail.history.today", "Today");
    if (diff === 1) return t("eo.detail.history.yesterday", "Yesterday");
    return showDate(
      at.toLocaleDateString(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      iso,
    );
  };
  const relative = (iso: string) => {
    const at = new Date(iso).getTime();
    if (Number.isNaN(at)) return "";
    const secs = Math.round((at - (query.dataUpdatedAt || at)) / 1000);
    const abs = Math.abs(secs);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    if (abs < 60) return rtf.format(secs, "second");
    if (abs < 3600) return rtf.format(Math.round(secs / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(secs / 3600), "hour");
    if (abs < 7 * 86400) return rtf.format(Math.round(secs / 86400), "day");
    return "";
  };

  return (
    // The id is the stable hook the driven spec scopes to, in the same spirit
    // as #eo-no-moves-reason and #eo-transition-comment on this page.
    <div id="eo-history-panel">
      {query.isError && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-4 mb-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="w-5 h-5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                {t(
                  "eo.detail.history.failed",
                  "The history could not be loaded",
                )}
              </h3>
              <p className="mt-1 text-sm text-red-700 dark:text-red-200">
                {entries.length > 0
                  ? t(
                      "eo.detail.history.failedStale",
                      "What is shown below was read earlier and may be out of date.",
                    )
                  : t(
                      "eo.detail.history.failedHint",
                      "This is a problem reaching the server — it does not mean nothing has happened to this record.",
                    )}
              </p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                disabled={query.isFetching}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-600 dark:border-red-400 text-sm font-medium text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <RotateCw
                  className={`w-4 h-4 ${query.isFetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          </div>
        </div>
      )}

      {trailIsEmpty && !query.isError && (
        // Only ever reached on a SUCCESSFUL read whose TOTAL is zero: an empty
        // trail is `{data: [], total_items: 0}`, never a 404.
        <p className="text-sm text-slate-600 dark:text-slate-300 py-6 text-center">
          {t(
            "eo.detail.history.empty",
            "Nothing has been recorded against this record yet.",
          )}
        </p>
      )}

      {pastTheEnd && !query.isError && (
        // A position, not a verdict on the record — and a way back out of it.
        <div className="py-6 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t(
              "eo.detail.history.pastTheEnd",
              "This page is past the end of the history. The record's entries are on the earlier pages.",
            )}
          </p>
          <button
            type="button"
            onClick={() => onPageChange(1)}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-500 dark:border-slate-400 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <ChevronLeft
              className="w-4 h-4 rtl:-rotate-180"
              aria-hidden="true"
            />
            {t("eo.detail.history.firstPage", "Go to the first page")}
          </button>
        </div>
      )}

      {unreadable && !query.isError && (
        // The read succeeded and said nothing this panel can interpret.
        // Nothing about the record follows from it — so it must not borrow
        // the empty sentence, and must not be a blank panel either.
        <div
          role="alert"
          className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="w-5 h-5 mt-0.5 text-amber-700 dark:text-amber-400 flex-shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm text-amber-900 dark:text-amber-200">
                {t(
                  "eo.detail.history.unreadable",
                  "The server's answer could not be read, so this page cannot say what has happened to this record.",
                )}
              </p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                disabled={query.isFetching}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-700 dark:border-amber-400 text-sm font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <RotateCw
                  className={`w-4 h-4 ${query.isFetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <>
          <ol className="relative">
            {entries.map((row, index) => {
              const actor = eoHistoryActor(row);
              const step = eoHistoryStep(row, lang);
              const when = eoHistoryTime(row.created_at, lang);
              const whenText = showDate(when.readable, row.created_at, true);
              const day = dayLabel(row.created_at);
              const showDay =
                index === 0 || dayLabel(entries[index - 1].created_at) !== day;
              const isLast = index === entries.length - 1;
              const changes = row.changes ?? [];
              const isFolder = folderNote(row.comment);
              const isSystemNote =
                row.is_system_action || actor.kind === "system";
              const actorName =
                actor.kind === "person"
                  ? actor.name
                  : actor.kind === "system"
                    ? t("eo.detail.history.bySystem", "Automatic action")
                    : actor.kind === "removed"
                      ? t(
                          "eo.detail.history.byRemovedUser",
                          "A user who is no longer in the system",
                        )
                      : t("eo.detail.history.byUnknown", "Actor not recorded");
              const tone = isFolder
                ? TONES.warn
                : actor.kind === "system" && step.kind === "noted"
                  ? TONES.system
                  : step.kind === "created"
                    ? TONES.created
                    : step.kind === "noted"
                      ? TONES.edited
                      : TONES.moved;
              const Icon = isFolder
                ? FolderX
                : actor.kind === "system" && step.kind === "noted"
                  ? Cog
                  : step.kind === "created"
                    ? Plus
                    : step.kind === "noted"
                      ? Pencil
                      : ArrowRightLeft;
              const commentTag =
                isFolder || isSystemNote
                  ? {
                      label: t("eo.detail.history.tagSystem", "System note"),
                      cls: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
                    }
                  : step.kind === "noted"
                    ? {
                        label: t(
                          "eo.detail.history.tagChangeReason",
                          "Change reason",
                        ),
                        cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
                      }
                    : {
                        label: t("eo.detail.history.tagComment", "Comment"),
                        cls: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200",
                      };
              const summary =
                step.kind === "created"
                  ? t("eo.detail.history.sumCreated", "created the record")
                  : step.kind === "moved" || step.kind === "left"
                    ? t("eo.detail.history.sumMoved", "changed the status")
                    : isFolder
                      ? t(
                          "eo.detail.history.folderTitle",
                          "Attachments folder not ready",
                        )
                      : changes.length > 0
                        ? t("eo.detail.history.sumUpdated", {
                            count: changes.length,
                            defaultValue: "updated {{count}} field(s)",
                          })
                        : t("eo.detail.history.noted", "Details updated");

              return (
                <li key={row.id} className="relative">
                  {showDay && (
                    <div className="flex items-center gap-3 pt-2 pb-3 first:pt-0">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {day}
                      </span>
                      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    </div>
                  )}
                  <div className="relative flex gap-3 pb-5">
                    {!isLast && (
                      <span
                        className="absolute top-9 bottom-0 start-[15px] w-px bg-slate-200 dark:bg-slate-700"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-10 mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ring-4 ring-white dark:ring-slate-800 ${tone.dot}`}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                              actor.kind === "person"
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                            }`}
                            aria-hidden="true"
                          >
                            {actor.kind === "person" ? (
                              initials(actorName)
                            ) : (
                              <Cog className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <p className="min-w-0 text-sm text-slate-700 dark:text-slate-300">
                            <bdi className="font-semibold text-slate-900 dark:text-white">
                              {actorName}
                            </bdi>{" "}
                            <span>{summary}</span>
                            {actor.automatic && actor.kind === "person" && (
                              <span className="ms-2 inline-flex items-center gap-1 rounded-md bg-slate-500/10 px-1.5 py-0.5 align-middle text-xs font-medium text-slate-700 dark:text-slate-200">
                                <Cog className="h-3 w-3" aria-hidden="true" />
                                {t("eo.detail.history.automatic", "automatic")}
                              </span>
                            )}
                          </p>
                        </div>
                        {when.machine ? (
                          <time
                            dateTime={when.machine}
                            title={whenText}
                            className="text-xs tabular-nums text-slate-500 dark:text-slate-400"
                          >
                            {relative(row.created_at) || whenText}
                          </time>
                        ) : (
                          <span className="whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {when.readable}
                          </span>
                        )}
                      </div>

                      <div className="space-y-3 px-4 pb-3 pt-2">
                        {step.kind === "moved" && (
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <StatePill>{stateText(step.from)}</StatePill>
                            <ArrowRight
                              className="h-4 w-4 flex-shrink-0 text-slate-400 rtl:-rotate-180"
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              {t("eo.detail.history.toState", "to")}
                            </span>
                            <StatePill strong>{stateText(step.to)}</StatePill>
                          </div>
                        )}
                        {step.kind === "created" && (
                          <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                            {t("eo.detail.history.createdIn", "Created in")}
                            <StatePill strong>{stateText(step.to)}</StatePill>
                          </p>
                        )}
                        {step.kind === "left" && (
                          <p className="text-sm text-slate-700 dark:text-slate-300">
                            {t("eo.detail.history.left", {
                              state: stateText(step.from),
                              defaultValue: "Left {{state}}",
                            })}
                          </p>
                        )}

                        {changes.length > 0 && (
                          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                            <div className="hidden grid-cols-[minmax(8rem,14rem)_1fr_1fr] bg-slate-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-900/40 dark:text-slate-400 sm:grid">
                              <span>
                                {t("eo.detail.history.colField", "Field")}
                              </span>
                              <span>
                                {t("eo.detail.history.colBefore", "Before")}
                              </span>
                              <span>
                                {t("eo.detail.history.colAfter", "After")}
                              </span>
                            </div>
                            <dl className="divide-y divide-slate-100 dark:divide-slate-700/60">
                              {changes.map((c) => (
                                <div
                                  key={c.key}
                                  className="grid grid-cols-1 gap-1 px-3 py-2 text-sm sm:grid-cols-[minmax(8rem,14rem)_1fr_1fr] sm:gap-3"
                                >
                                  <dt className="font-medium text-slate-700 dark:text-slate-300">
                                    <bdi>{changeLabel(c)}</bdi>
                                  </dt>
                                  <dd className="min-w-0 rounded-md bg-red-50 px-2 py-1 text-red-800 dark:bg-red-900/20 dark:text-red-200">
                                    <span className="sr-only">
                                      {t(
                                        "eo.detail.history.colBefore",
                                        "Before",
                                      )}
                                      :{" "}
                                    </span>
                                    <EoFieldValue
                                      field={fieldFor(c)}
                                      value={c.old}
                                      recordId={row.record_id}
                                    />
                                  </dd>
                                  <dd className="min-w-0 rounded-md bg-emerald-50 px-2 py-1 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
                                    <span className="sr-only">
                                      {t("eo.detail.history.colAfter", "After")}
                                      :{" "}
                                    </span>
                                    <EoFieldValue
                                      field={fieldFor(c)}
                                      value={c.new}
                                      recordId={row.record_id}
                                    />
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        )}

                        {row.comment.trim() &&
                          !(
                            step.kind === "created" &&
                            row.comment.trim() === "record created"
                          ) && (
                            <div
                              className={`flex gap-2 rounded-lg px-3 py-2 text-sm ${
                                isFolder
                                  ? "bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-100"
                                  : "bg-slate-50 text-slate-700 dark:bg-slate-900/40 dark:text-slate-300"
                              }`}
                            >
                              <MessageSquare
                                className="mt-0.5 h-4 w-4 flex-shrink-0 opacity-60"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <span
                                  className={`mb-1 inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${commentTag.cls}`}
                                >
                                  {commentTag.label}
                                </span>
                                <p className="whitespace-pre-wrap break-words">
                                  <bdi>
                                    {isFolder
                                      ? t(
                                          "eo.detail.history.folderNote",
                                          "The folder for this record's attachments could not be created when the record was saved. It will be created automatically the first time someone attaches a file. If attaching a file still fails, contact the system administrator.",
                                        )
                                      : isSystemNote
                                        ? showDatesIn(row.comment)
                                        : row.comment}
                                  </bdi>
                                </p>
                              </div>
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {pages > 1 && (
            <div className="flex items-center justify-between gap-3 px-1 pt-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t("eo.detail.historyPageOf", {
                  current: page,
                  total: pages,
                  defaultValue: "Page {{current}} of {{total}}",
                })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPageChange(Math.max(1, page - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 rtl:-rotate-180" />
                  {t("common.previous", "Previous")}
                </button>
                <button
                  type="button"
                  onClick={() => onPageChange(Math.min(pages, page + 1))}
                  disabled={page >= pages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t("common.next", "Next")}
                  <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default EoRecordHistory;
