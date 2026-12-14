import React, { useMemo, useState } from "react";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Briefcase,
  CalendarClock,
} from "lucide-react";
import {
  useEoRecordTypes,
  useEoRecords,
  useEoMyAssigned,
  useEoStateMap,
  useEoEffectiveFields,
} from "../../hooks/useEoRecords";
import { usePermissions } from "../../hooks/usePermissions";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { EoRecordFilters } from "../../components/eo/EoRecordFilters";
import { EoStateBadge } from "../../components/eo/EoStateBadge";
import { EoFieldValue } from "../../components/eo/EoFieldValue";
import {
  eoErrorMessage,
  flattenRecordValues,
  registerColumnFields,
} from "../../lib/eoFields";
import type { EoRecord, EoRecordFilter } from "../../types/eoRecord";

const PRIORITY_CLASSES: Record<string, string> = {
  critical:
    "bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30",
  urgent:
    "bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/30",
  high: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30",
  medium:
    "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30",
  low: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/30",
  normal:
    "bg-slate-500/10 text-slate-700 dark:text-slate-300 border border-slate-500/30",
};

const EO_CHILD_ONLY_TYPES = new Set([
  "eo_execution_plan",
  "eo_execution_plan_stage",
  "eo_assignment",
  "eo_task",
]);

/**
 * The EO register.
 *
 * One component serves three routes: /eo/records (every type), /eo/my-assigned
 * (the caller's own), and /eo/:typeKey (one type, with that type's own fields
 * as extra columns). Modelled on admin/GoalsPage.tsx — plain <table> in a
 * bordered card, the same three-state ternary, the same filter-driven pager.
 */
export const EoRecordsPage: React.FC = () => {
  const { t } = useTranslation();
  const { typeKey } = useParams<{ typeKey: string }>();
  const { pathname } = useLocation();
  const { canEoRecordType } = usePermissions();
  const localize = useLocalizedField();
  const [choosingKind, setChoosingKind] = useState(false);

  const isMyAssigned = pathname.endsWith("/my-assigned");

  const typesQuery = useEoRecordTypes();
  const allTypes = useMemo(
    () => typesQuery.data?.data ?? [],
    [typesQuery.data],
  );
  const selectableTypes = useMemo(
    () => allTypes.filter((rt) => !rt.is_abstract && rt.is_active),
    [allTypes],
  );

  /**
   * The subset the caller may actually read. The catalogue is NOT filtered
   * per caller, so `selectableTypes` lists registers this user holds no
   * eo:<key>:view on — offering them in the type dropdown would invite a
   * filter that can only ever return nothing.
   */
  const viewableTypes = useMemo(
    () => selectableTypes.filter((rt) => canEoRecordType(rt.key, "view")),
    [selectableTypes, canEoRecordType],
  );

  const routeType = useMemo(
    () =>
      typeKey ? selectableTypes.find((rt) => rt.key === typeKey) : undefined,
    [selectableTypes, typeKey],
  );

  /** The catalogue has answered, so `routeType` is now a fact and not a wait. */
  const typesSettled = !typesQuery.isLoading;

  /**
   * A /eo/:typeKey deep link the caller cannot use — because the type is not
   * theirs, or because there is no such concrete type at all.
   *
   * The server does not refuse either: the list route is FILTERED, not gated,
   * so a register the caller holds no eo:<key>:view on comes back empty and
   * the page would answer "No records yet" — a different, and false,
   * statement. Said once here rather than left to the empty state.
   */
  const routeTypeForbidden =
    !!typeKey &&
    !isMyAssigned &&
    typesSettled &&
    (!routeType || !canEoRecordType(routeType.key, "view"));

  const [filters, setFilters] = useState<EoRecordFilter>({
    page: 1,
    limit: 10,
    sort_by: "created_at",
    sort_dir: "desc",
  });

  // A /eo/:typeKey route pins record_type_id; the type dropdown is hidden there.
  const effectiveFilters = useMemo<EoRecordFilter>(
    () =>
      routeType ? { ...filters, record_type_id: [routeType.id] } : filters,
    [filters, routeType],
  );

  // ONE register query per page view. Both hooks must be CALLED (hooks are
  // not conditional), but only the route's own is enabled: before this, every
  // render of every register fired GET /eo-records AND GET
  // /eo-records/my-assigned and threw one of the two answers away.
  //
  // A /eo/:typeKey route also waits for the catalogue. `record_type_id` is
  // resolved from it, so firing before it lands asked for the WHOLE register
  // and then asked again, pinned — two full queries for one page view, from
  // the opposite end of the same mistake.
  const allQuery = useEoRecords(effectiveFilters, {
    enabled: !isMyAssigned && !routeTypeForbidden && (!typeKey || !!routeType),
  });
  const mineQuery = useEoMyAssigned(effectiveFilters, {
    enabled: isMyAssigned,
  });
  const {
    data,
    isLoading: listLoading,
    error,
    dataUpdatedAt,
  } = isMyAssigned ? mineQuery : allQuery;
  const daysLate = (due?: string | null) => {
    if (!due) return 0;
    const day = new Date(`${due.slice(0, 10)}T00:00:00`).getTime();
    if (Number.isNaN(day)) return 0;
    return Math.max(1, Math.floor((dataUpdatedAt - day) / 86400000));
  };
  // A disabled query is not "loading", so the catalogue's own wait has to be
  // counted here — otherwise the empty state flashes "No records yet" while
  // the route's record type is still being resolved.
  const isLoading = listLoading || (!!typeKey && !typesSettled);

  const records = data?.data ?? [];
  const total = data?.total_items ?? 0;
  const currentPage = filters.page ?? 1;
  const totalPages = Math.max(1, data?.total_pages ?? 1);

  // Records carry only state_id, so resolve names from every type's workflow.
  const workflowIds = useMemo(
    () =>
      Array.from(
        new Set(
          selectableTypes
            .map((rt) => rt.workflow_id)
            .filter((id): id is string => !!id),
        ),
      ),
    [selectableTypes],
  );
  const stateMap = useEoStateMap(workflowIds);

  const typeById = useMemo(
    () => new Map(allTypes.map((rt) => [rt.id, rt])),
    [allTypes],
  );

  // Extra columns, only on a single-type register where every row shares a shape.
  const { fields: routeTypeFields } = useEoEffectiveFields(routeType?.id);
  const extraColumns = useMemo(
    () => (routeType ? registerColumnFields(routeTypeFields, 2) : []),
    [routeType, routeTypeFields],
  );

  // eo:create AND eo:<key>:create, which is what POST /eo-records asks for.
  // The button only exists on a single-type register, so there is always a
  // key to ask about.
  const canCreate =
    canEoRecordType(routeType?.key, "create") &&
    !EO_CHILD_ONLY_TYPES.has(routeType?.key ?? "");

  const title = routeType
    ? localize(routeType as unknown as Record<string, unknown>, "name") ||
      routeType.name
    : isMyAssigned
      ? t("eo.myAssignedTitle", "My assigned records")
      : t("eo.title", "Executive Office register");

  const formatDate = (v?: string | null) =>
    v
      ? new Date(v).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "-";

  const detailPath = (rec: EoRecord) => {
    const rt = typeById.get(rec.record_type_id);
    return `/eo/${rt?.key ?? "records"}/${rec.id}`;
  };

  const navigate = useNavigate();

  // Whole-row activation. The reference <Link> stays the real anchor (URL on
  // hover, middle-click, new tab); the row is the larger target. Clicks that
  // originate inside any interactive child, or that end a text selection, are
  // left alone so neither double-navigation nor un-copyable subjects occur.
  const INTERACTIVE =
    "a,button,input,select,textarea,label,summary,[role=button],[role=link],[role=menuitem],[contenteditable=true]";
  const openRow = (e: React.MouseEvent<HTMLTableRowElement>, rec: EoRecord) => {
    const target = e.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    if (e.button !== 0) return;
    if (window.getSelection()?.toString()) return;
    if (e.ctrlKey || e.metaKey) {
      window.open(detailPath(rec), "_blank", "noopener");
      return;
    }
    navigate(detailPath(rec));
  };
  const rowKeyDown = (
    e: React.KeyboardEvent<HTMLTableRowElement>,
    rec: EoRecord,
  ) => {
    if (e.target !== e.currentTarget || e.key !== "Enter") return;
    e.preventDefault();
    navigate(detailPath(rec));
  };

  const subjectOf = (rec: EoRecord) =>
    localize(rec as unknown as Record<string, unknown>, "subject") ||
    rec.subject_en ||
    rec.subject_ar ||
    "-";

  if (routeTypeForbidden) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-medium text-amber-800 dark:text-amber-300">
                {t("eo.noTypeAccess", "This register is not available to you")}
              </h3>
              <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">
                {t(
                  "eo.noTypeAccessHint",
                  "You hold access to the Executive Office, but not to this record type. Ask an administrator to grant it.",
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 p-6">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <div>
              <h3 className="text-sm font-medium text-red-800 dark:text-red-300">
                {t("eo.failedToLoad", "Could not load the register")}
              </h3>
              <p className="mt-1 text-sm text-red-700 dark:text-red-400">
                {eoErrorMessage(
                  error,
                  t("eo.unexpectedError", "An unexpected error occurred"),
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const headerCell =
    "px-6 py-3 ltr:text-left rtl:text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10">
            <Briefcase className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {title}
              </h1>
              {!isLoading && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                  {total}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t(
                "eo.subtitle",
                "Directives, correspondence and executive records",
              )}
            </p>
          </div>
        </div>
        {canCreate && routeType && routeType.key === "eo_directive" && (
          <button
            type="button"
            onClick={() => setChoosingKind(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("eo.registerDirective", "Register")}
          </button>
        )}
        {canCreate && routeType && routeType.key !== "eo_directive" && (
          <Link
            to={`/eo/${routeType.key}/new`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("eo.newRecord", "New record")}
          </Link>
        )}
        {choosingKind && routeType && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setChoosingKind(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="eo-register-kind-title"
              className="w-full max-w-md mx-4 rounded-xl bg-white dark:bg-slate-800 shadow-xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h2
                id="eo-register-kind-title"
                className="text-lg font-semibold text-slate-900 dark:text-white"
              >
                {t("eo.registerKind.title", "What do you want to register?")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(["directive", "decision"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() =>
                      navigate(`/eo/${routeType.key}/new?kind=${kind}`)
                    }
                    className="flex flex-col items-start gap-1 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/10 text-start transition-colors"
                  >
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {kind === "directive"
                        ? t("eo.registerKind.directive", "Directive")
                        : t("eo.registerKind.decision", "Decision")}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {kind === "directive"
                        ? t(
                            "eo.registerKind.directiveHint",
                            "Assigned directly, no plan.",
                          )
                        : t(
                            "eo.registerKind.decisionHint",
                            "May need a plan before it is assigned.",
                          )}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setChoosingKind(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {t("common.cancel", "Cancel")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <EoRecordFilters
        filters={filters}
        onChange={setFilters}
        recordTypes={viewableTypes}
        showTypeFilter={!routeType}
      />

      {/* Table card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Briefcase className="w-10 h-10 text-slate-400 dark:text-slate-500 mb-3" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {t("eo.empty", "No records yet")}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-500 mt-1">
              {t(
                "eo.emptyHint",
                "Adjust the filters, or create the first record.",
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800">
                    <th className={headerCell}>
                      {t("eo.table.reference", "Reference")}
                    </th>
                    <th className={headerCell}>
                      {t("eo.table.subject", "Subject")}
                    </th>
                    {!routeType && (
                      <th className={headerCell}>
                        {t("eo.table.type", "Type")}
                      </th>
                    )}
                    <th className={headerCell}>
                      {t("eo.table.state", "State")}
                    </th>
                    <th className={headerCell}>
                      {t("eo.table.priority", "Priority")}
                    </th>
                    <th className={headerCell}>
                      {t("eo.table.dueDate", "Due date")}
                    </th>
                    {extraColumns.map((f) => (
                      <th key={f.key} className={headerCell}>
                        {localize(
                          f as unknown as Record<string, unknown>,
                          "label",
                        ) || f.key}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map((rec) => {
                    const rt = typeById.get(rec.record_type_id);
                    // The extra columns read from the FLATTENED field space,
                    // not from `rec.values`. The 17 fields every type inherits
                    // from eo_base are real COLUMNS on the record
                    // (json:"sensitivity", json:"source", …) and are not keys
                    // in the jsonb bag, and because ancestor fields sort first
                    // those two are the first two extra columns on EVERY type
                    // — so reading `values` alone made every register's extra
                    // columns blank on every row. flattenRecordValues is the
                    // same merge the detail page and the edit form use
                    // (services.eoFlattenStored).
                    const flat = flattenRecordValues(rec);
                    return (
                      <tr
                        key={rec.id}
                        tabIndex={0}
                        onClick={(e) => openRow(e, rec)}
                        onKeyDown={(e) => rowKeyDown(e, rec)}
                        className="cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 border-b border-slate-100 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <Link
                            to={detailPath(rec)}
                            tabIndex={-1}
                            className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                          >
                            {rec.reference || rec.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          {(flat.record_kind === "directive" ||
                            flat.record_kind === "decision") && (
                            <span className="me-2 inline-flex flex-wrap gap-1 align-middle">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                  flat.record_kind === "directive"
                                    ? "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300"
                                    : "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300"
                                }`}
                              >
                                {flat.record_kind === "directive"
                                  ? t("eo.registerKind.directive", "Directive")
                                  : t("eo.registerKind.decision", "Decision")}
                              </span>
                              {flat.record_kind === "decision" &&
                                flat.plan_required === "plan" && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                    {t("eo.registerKind.withPlan", "Plan")}
                                  </span>
                                )}
                            </span>
                          )}
                          <span className="text-sm text-slate-900 dark:text-white">
                            {subjectOf(rec)}
                          </span>
                        </td>
                        {!routeType && (
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-700 dark:text-slate-300">
                              {rt
                                ? localize(
                                    rt as unknown as Record<string, unknown>,
                                    "name",
                                  ) || rt.name
                                : "-"}
                            </span>
                          </td>
                        )}
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <EoStateBadge
                              state={
                                rec.state_id
                                  ? stateMap.get(rec.state_id)
                                  : undefined
                              }
                            />
                            {rec.late && (
                              <span
                                title={t("eo.table.lateTitle", {
                                  date: formatDate(rec.due_date),
                                  defaultValue: "Past its due date ({{date}})",
                                })}
                                className="inline-flex items-center gap-1 rounded-full border border-red-600/40 bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-700 dark:border-red-400/40 dark:text-red-300"
                              >
                                <CalendarClock
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {t("eo.table.late", {
                                  count: daysLate(rec.due_date),
                                  defaultValue: "Late · {{count}}d",
                                })}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              PRIORITY_CLASSES[rec.priority] ??
                              PRIORITY_CLASSES.normal
                            }`}
                          >
                            {t(
                              `eo.priority.${rec.priority}`,
                              rec.priority || "-",
                            )}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            {formatDate(rec.due_date)}
                          </span>
                        </td>
                        {extraColumns.map((f) => (
                          <td key={f.key} className="px-6 py-4">
                            <EoFieldValue
                              field={f}
                              value={flat[f.key]}
                              compact
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t("eo.pageOf", {
                  current: currentPage,
                  total: totalPages,
                  defaultValue: `Page ${currentPage} of ${totalPages}`,
                })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page ?? 1) - 1),
                    }))
                  }
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 rtl:-rotate-180" />
                  {t("common.previous")}
                </button>
                <button
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      page: Math.min(totalPages, (prev.page ?? 1) + 1),
                    }))
                  }
                  disabled={currentPage >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t("common.next")}
                  <ChevronRight className="w-4 h-4 rtl:-rotate-180" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default EoRecordsPage;
