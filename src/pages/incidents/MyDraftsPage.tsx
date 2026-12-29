import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Card, TreeSelect } from "@/components/ui";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import type { TreeSelectNode } from "@/components/ui";
import { DeleteDraftDialog } from "@/components/incidents/drafts";
import { cn } from "@/lib/utils";
import {
  DEFAULT_DRAFT_SETTINGS,
  INCIDENT_DRAFTS_QUERY_KEY,
  incidentDraftApi,
  type IncidentDraftFilter,
  type IncidentDraftListItem,
} from "@/api/incidentDrafts";
import { classificationApi } from "@/api/admin";
import { useDebounce } from "@/hooks/useDebounce";
import { draftPath, draftPublishPath } from "@/hooks/useIncidentDraft";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const PAGE_SIZE = 10;
type Sort = NonNullable<IncidentDraftFilter["sort"]>;

const selectClass =
  "h-10 w-full px-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-sm focus:ring-2 focus:ring-primary focus:border-transparent";

/** My Drafts: the current user's saved forms; visible to nobody else. */
export function MyDraftsPage() {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const isArabic = i18n.language === "ar";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [classificationId, setClassificationId] = useState("");
  const [sort, setSort] = useState<Sort>("updated_desc");
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<IncidentDraftListItem | null>(null);
  const debouncedSearch = useDebounce(search, 350);

  const { data, isLoading, isError } = useQuery({
    queryKey: [
      ...INCIDENT_DRAFTS_QUERY_KEY,
      "list",
      debouncedSearch,
      classificationId,
      sort,
      page,
    ],
    queryFn: () =>
      incidentDraftApi.list({
        search: debouncedSearch,
        classification_id: classificationId || undefined,
        sort,
        page,
        limit: PAGE_SIZE,
      }),
    placeholderData: keepPreviousData,
  });

  const { data: settings = DEFAULT_DRAFT_SETTINGS } = useQuery({
    queryKey: [...INCIDENT_DRAFTS_QUERY_KEY, "settings"],
    queryFn: incidentDraftApi.settings,
    staleTime: 5 * 60_000,
  });

  const { data: classificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree", "incident"],
    queryFn: async () => {
      const [incidentRes, allRes] = await Promise.all([
        classificationApi.getTree("incident"),
        classificationApi.getTree("all"),
      ]);
      const combined = [...(incidentRes.data || []), ...(allRes.data || [])];
      const unique = combined.filter(
        (item, index, self) =>
          index === self.findIndex((c) => c.id === item.id),
      );
      return { success: true, data: unique };
    },
  });
  const classificationTree = useMemo(
    () => (classificationsData?.data || []) as unknown as TreeSelectNode[],
    [classificationsData?.data],
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) => incidentDraftApi.remove(id),
    onSuccess: () => {
      toast.success(t("drafts.deleted", "Draft deleted"));
      setToDelete(null);
      // Step back if the last row of the last page went.
      if (drafts.length === 1 && page > 1) setPage(page - 1);
      queryClient.invalidateQueries({ queryKey: INCIDENT_DRAFTS_QUERY_KEY });
    },
    onError: (error: any) =>
      toast.error(
        error?.response?.data?.error ||
          t("drafts.deleteFailed", "The draft could not be deleted"),
      ),
  });

  const drafts = data?.data || [];
  const totalItems = data?.total_items ?? 0;
  const totalPages = Math.max(1, data?.total_pages ?? 1);
  const filtered = !!debouncedSearch.trim() || !!classificationId;
  const firstRow = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, totalItems);

  // "Today, 10:42", "Yesterday, 16:05", "12 days ago".
  const formatUpdated = (iso: string) => {
    const date = new Date(iso);
    const time = date.toLocaleTimeString(i18n.language, {
      hour: "2-digit",
      minute: "2-digit",
    });
    const startOfDay = (d: Date) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round(
      (startOfDay(new Date()) - startOfDay(date)) / 86_400_000,
    );
    if (days <= 0)
      return t("drafts.todayAt", { time, defaultValue: "Today, {{time}}" });
    if (days === 1)
      return t("drafts.yesterdayAt", {
        time,
        defaultValue: "Yesterday, {{time}}",
      });
    return t("drafts.daysAgo", {
      count: days,
      defaultValue: "{{count}} days ago",
    });
  };

  const muted = "text-[hsl(var(--muted-foreground))]";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {t("drafts.title", "My Drafts")}
          </h1>
          <p className={muted}>
            {t(
              "drafts.subtitle",
              "Drafts are saved only for you. They are not incidents yet and do not appear in status counts or workflows.",
            )}
          </p>
        </div>
        <Button size="xl" onClick={() => navigate("/incidents/new")}>
          {t("sidebar.newIncident")}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_200px] gap-3">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t(
              "drafts.searchPlaceholder",
              "Search by draft ID, caller name or phone",
            )}
            className={`${selectClass} ps-9`}
          />
        </div>
        <TreeSelect
          data={classificationTree}
          value={classificationId}
          onChange={(id) => {
            setClassificationId(id);
            setPage(1);
          }}
          placeholder={t("drafts.allClassifications", "All classifications")}
        />
        <Select
          value={sort}
          onChange={(v) => {
            setSort(v as Sort);
            setPage(1);
          }}
          aria-label={t("drafts.sort", "Sort")}
          options={[
            {
              value: "updated_desc",
              label: t("drafts.sortNewest", "Last updated: newest"),
            },
            {
              value: "updated_asc",
              label: t("drafts.sortOldest", "Last updated: oldest"),
            },
          ]}
        />
      </div>
      {classificationId && (
        <button
          type="button"
          className="-mt-3 text-xs text-primary hover:underline"
          onClick={() => {
            setClassificationId("");
            setPage(1);
          }}
        >
          {t("drafts.clearFilter", "Clear filter")}
        </button>
      )}

      <Card className="p-0 overflow-hidden">
        {isError ? (
          <div className="p-8 text-center text-red-600">
            {t("drafts.loadFailed", "Drafts could not be loaded")}
          </div>
        ) : isLoading ? (
          <div className={`p-8 text-center ${muted}`}>
            {t("common.loading", "Loading...")}
          </div>
        ) : drafts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="font-medium">
              {filtered
                ? t("drafts.noMatches", "No drafts match your search")
                : t("drafts.empty", "You have no drafts")}
            </p>
            {!filtered && (
              <p className={`text-sm ${muted}`}>
                {t(
                  "drafts.emptyHint",
                  "Use “Save as Draft” on the Create Incident form to finish an incident later.",
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead
                className={`border-b border-[hsl(var(--border))] text-xs uppercase tracking-wide ${muted}`}
              >
                <tr>
                  <th className="px-6 py-4 text-start font-semibold">
                    {t("drafts.draftId", "Draft ID")}
                  </th>
                  <th className="px-4 py-4 text-start font-semibold">
                    {t(
                      "drafts.classificationLocation",
                      "Classification / Location",
                    )}
                  </th>
                  <th className="px-4 py-4 text-start font-semibold">
                    {t("drafts.caller", "Caller")}
                  </th>
                  <th className="px-4 py-4 text-start font-semibold">
                    {t("drafts.lastUpdated", "Last Updated")}
                  </th>
                  <th className="px-4 py-4 text-start font-semibold">
                    {t("drafts.completion", "Completion")}
                  </th>
                  <th className="px-6 py-4 text-start font-semibold">
                    {t("common.actions", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]">
                {drafts.map((d) => {
                  const classification =
                    (isArabic && d.classification_name_ar) ||
                    d.classification_name;
                  const location =
                    (isArabic && d.location_name_ar) || d.location_name;
                  const { filled, required, missing } = d.completion;
                  const complete = required > 0 && filled >= required;
                  const percent =
                    required > 0 ? Math.round((filled / required) * 100) : 0;
                  return (
                    <tr key={d.id} className="hover:bg-[hsl(var(--muted)/0.3)]">
                      <td className="px-6 py-5 font-bold whitespace-nowrap">
                        {d.draft_number}
                      </td>
                      <td className="px-4 py-5">
                        <div>
                          {classification ||
                            t(
                              "drafts.noClassification",
                              "Classification not selected",
                            )}
                        </div>
                        <div className={`text-xs ${muted}`}>
                          {location ||
                            t("drafts.noLocation", "Location not selected")}
                        </div>
                      </td>
                      <td className="px-4 py-5">
                        <div>
                          {d.caller_name ||
                            t("drafts.noCaller", "Caller not added")}
                        </div>
                        <div className={`text-xs ${muted}`} dir="ltr">
                          {d.caller_phone || t("drafts.noPhone", "No phone")}
                        </div>
                      </td>
                      <td className="px-4 py-5 whitespace-nowrap">
                        <div
                          title={showDate(
                            new Date(d.updated_at).toLocaleString(
                              i18n.language,
                            ),
                            d.updated_at,
                            true,
                          )}
                        >
                          {formatUpdated(d.updated_at)}
                        </div>
                        {d.days_to_expiry !== null && (
                          <div className="text-xs font-medium text-amber-600 dark:text-amber-400">
                            {t("drafts.expiresIn", {
                              count: d.days_to_expiry,
                              defaultValue: "Expires in {{count}} days",
                            })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-5 min-w-[170px]">
                        {required > 0 ? (
                          <div
                            title={
                              missing.length ? missing.join(", ") : undefined
                            }
                          >
                            <div
                              className={`text-xs mb-1.5 ${complete ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                            >
                              {t("drafts.completionShort", {
                                filled,
                                required,
                                defaultValue:
                                  "{{filled}} of {{required}} required",
                              })}
                            </div>
                            <div className="h-1.5 rounded-full bg-[hsl(var(--muted))] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${complete ? "bg-emerald-500" : "bg-amber-500"}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className={muted}>—</span>
                        )}
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex gap-2">
                          <Button
                            size="lg"
                            variant="outline"
                            onClick={() => navigate(draftPath(d.id))}
                          >
                            {t("drafts.continue", "Continue")}
                          </Button>
                          <Button
                            size="lg"
                            onClick={() => navigate(draftPublishPath(d.id))}
                          >
                            {t("drafts.publish", "Publish")}
                          </Button>
                          <Button
                            size="lg"
                            variant="outline"
                            className="border-red-400/70 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                            onClick={() => setToDelete(d)}
                          >
                            {t("drafts.delete", "Delete")}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination (same as the incident list) */}
        {drafts.length > 0 && (
          <div className="px-6 py-4 border-t border-[hsl(var(--border))] flex flex-col sm:flex-row items-center justify-between gap-4 bg-[hsl(var(--muted)/0.3)]">
            <p className={`text-sm ${muted}`}>
              {t("common.showing")}{" "}
              <span className="font-semibold text-[hsl(var(--foreground))]">
                {firstRow}
              </span>{" "}
              {t("common.to")}{" "}
              <span className="font-semibold text-[hsl(var(--foreground))]">
                {lastRow}
              </span>{" "}
              {t("common.of")}{" "}
              <span className="font-semibold text-[hsl(var(--foreground))]">
                {totalItems}
              </span>{" "}
              {t("drafts.draftsLower", "drafts")}
            </p>

            <div dir="ltr" className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                aria-label={t("common.previous", "Previous")}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) pageNum = i + 1;
                  else if (page <= 3) pageNum = i + 1;
                  else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
                  else pageNum = page - 2 + i;
                  return (
                    <button
                      type="button"
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={cn(
                        "w-10 h-10 rounded-lg text-sm font-semibold transition-all",
                        page === pageNum
                          ? "bg-linear-to-br from-primary to-accent text-[hsl(var(--primary-foreground))] shadow-lg shadow-[hsl(var(--primary)/0.3)]"
                          : "text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] hover:border-[hsl(var(--border))] border border-transparent",
                      )}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                aria-label={t("common.next", "Next")}
                className="p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </Card>

      {settings.ttl_days > 0 && (
        <p className={`text-sm ${muted}`}>
          {t("drafts.retentionNote", {
            count: settings.ttl_days,
            defaultValue:
              "Drafts not updated for {{count}} days are removed automatically.",
          })}
        </p>
      )}

      <DeleteDraftDialog
        isOpen={!!toDelete}
        isDeleting={deleteMutation.isPending}
        draftNumber={toDelete?.draft_number}
        onConfirm={() => toDelete && deleteMutation.mutate(toDelete.id)}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}

export default MyDraftsPage;
