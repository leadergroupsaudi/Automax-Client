import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { useAddEoComment, useEoRecordComments } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { eoErrorMessage } from "../../lib/eoFields";
import type { EoRecordComment, EoRecordType } from "../../types/eoRecord";

interface EoRecordCommentsProps {
  recordId: string;
  canComment: boolean;
  typeById: Map<string, EoRecordType>;
}

const MAX_LENGTH = 5000;

export const EoRecordComments: React.FC<EoRecordCommentsProps> = ({
  recordId,
  canComment,
  typeById,
}) => {
  const { t, i18n } = useTranslation();
  const localize = useLocalizedField();
  const { showDate } = useCalendarDate();
  const [text, setText] = useState("");
  const query = useEoRecordComments(recordId);
  const add = useAddEoComment(recordId);
  const comments: EoRecordComment[] = query.data?.data ?? [];

  const submit = () => {
    const body = text.trim();
    if (!body || add.isPending) return;
    add.mutate(body, {
      onSuccess: () => setText(""),
      onError: (err) =>
        toast.error(
          eoErrorMessage(
            err,
            t("eo.detail.comments.failed", "Could not add the comment."),
          ),
        ),
    });
  };

  const kindLabel = (kind: EoRecordComment["kind"]) =>
    kind === "transition"
      ? t("eo.detail.comments.kindTransition", "Step comment")
      : kind === "change_reason"
        ? t("eo.detail.comments.kindChangeReason", "Change reason")
        : undefined;

  const when = (iso: string) => {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return "";
    return showDate(
      at.toLocaleString(i18n.language, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      iso,
      true,
    );
  };

  return (
    <div className="space-y-4">
      {canComment && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/60 p-3.5 space-y-3">
          <textarea
            rows={3}
            maxLength={MAX_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            className="w-full bg-transparent text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none"
            placeholder={t(
              "eo.detail.comments.placeholder",
              "Write a comment…",
            )}
          />
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-700/60">
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim() || add.isPending}
              className="px-3.5 py-1.5 bg-linear-to-r rtl:bg-linear-to-l from-primary to-accent text-primary-foreground rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
            >
              {add.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {t("eo.detail.comments.add", "Add comment")}
            </button>
          </div>
        </div>
      )}

      {query.isLoading ? (
        <div className="py-6 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t("common.loading", "Loading…")}
        </div>
      ) : query.isError ? (
        <p className="text-center text-sm text-rose-600 py-6">
          {t("eo.detail.comments.loadFailed", "Could not load the comments.")}
        </p>
      ) : comments.length === 0 ? (
        <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-6">
          {t("eo.detail.comments.empty", "No comments yet.")}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {comments.map((c) => {
            const type = typeById.get(c.record_type_id);
            const typeName = type
              ? localize(type as unknown as Record<string, unknown>, "name")
              : "";
            const own = c.record_id === recordId;
            const kind = kindLabel(c.kind);
            const author = c.author_name || "—";
            return (
              <li
                key={c.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-linear-to-br from-primary to-accent flex items-center justify-center text-primary-foreground font-bold text-xs shrink-0">
                      {author.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {author}
                        </span>
                        {kind && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                            {kind}
                          </span>
                        )}
                        {!own && type && (
                          <Link
                            to={`/eo/${type.key}/${c.record_id}`}
                            className="text-[11px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:underline"
                          >
                            {typeName}
                            {c.record_reference
                              ? ` · ${c.record_reference}`
                              : ""}
                          </Link>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 whitespace-pre-wrap break-words">
                        {c.body}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {when(c.created_at)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
