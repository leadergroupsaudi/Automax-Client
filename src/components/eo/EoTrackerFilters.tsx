import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { EoLoadNotice } from "./EoLoadNotice";
import { Search, X } from "lucide-react";
import { MultiSelect } from "../ui/MultiSelect";
import { MultiTreeSelect } from "../ui/MultiTreeSelect";
import { CalendarDateInput } from "../ui/CalendarDateInput";
import type { TreeNode } from "../ui/HierarchicalTreeSelect";
import {
  useEoDepartmentDirectory,
  useEoRecordTypes,
  useEoUserDirectory,
} from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import {
  eoDepartmentTreeNodes,
  eoUserDisplayName,
  flattenEoDepartments,
} from "../../lib/eoDirectory";
import type { User } from "../../types";
import {
  EO_TRACKER_STATUSES,
  EO_TRACKER_STATUS_I18N,
  hasEoTrackerFilters,
  isEoDueRangeInverted,
} from "../../lib/eoTrackerFilters";
import type {
  EoTrackerListFilter,
  EoTrackerStatus,
} from "../../types/eoTracker";

/** The commitment kinds the tracker lists, in display order. */
const TRACKER_TYPE_KEYS = ["eo_assignment", "eo_task"] as const;
const TRACKER_TYPE_FALLBACK: Record<string, string> = {
  eo_assignment: "Assignment",
  eo_task: "Task",
};

type ArrayKey = "status" | "record_type_key" | "body_id" | "responsible_id";

interface EoTrackerFiltersProps {
  filters: EoTrackerListFilter;
  // eslint-disable-next-line no-unused-vars
  onChange: (next: EoTrackerListFilter) => void;
}

const inputClass =
  "w-full h-[42px] px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none";
const labelClass =
  "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";

/**
 * Filter bar for the Executive Tracker (GET /eo-records/tracker). Mirrors
 * EoRecordFilters' look; the multi-valued filters map 1:1 to the endpoint's
 * repeatable keys. Every change resets to page 1.
 */
export const EoTrackerFilters: React.FC<EoTrackerFiltersProps> = ({
  filters,
  onChange,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const { showDate } = useCalendarDate();

  const typesQuery = useEoRecordTypes();
  const usersQuery = useEoUserDirectory();
  const departmentsQuery = useEoDepartmentDirectory();

  const update = (patch: Partial<EoTrackerListFilter>) =>
    onChange({ ...filters, ...patch, page: 1 });
  const setArray = (key: ArrayKey, values: string[]) =>
    update({ [key]: values.length ? values : undefined });

  const statusLabel = (s: EoTrackerStatus) =>
    t(EO_TRACKER_STATUS_I18N[s].key, EO_TRACKER_STATUS_I18N[s].fallback);

  const statusOptions = EO_TRACKER_STATUSES.map((s) => ({
    value: s,
    label: statusLabel(s),
  }));

  const typeLabel = useMemo(() => {
    const byKey = new Map(
      (typesQuery.data?.data ?? []).map((rt) => [rt.key, rt]),
    );
    return (key: string) => {
      const rt = byKey.get(key);
      return rt
        ? localize(rt as unknown as Record<string, unknown>, "name") || rt.name
        : (TRACKER_TYPE_FALLBACK[key] ?? key);
    };
  }, [typesQuery.data, localize]);
  const typeOptions = TRACKER_TYPE_KEYS.map((k) => ({
    value: k,
    label: typeLabel(k),
  }));

  const users = useMemo(
    () =>
      ((usersQuery.data?.data ?? []) as User[]).filter(
        (u) => u.is_active !== false,
      ),
    [usersQuery.data],
  );
  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.id,
        label: eoUserDisplayName(u),
        description: u.email,
      })),
    [users],
  );

  const departments = useMemo(
    () => departmentsQuery.data?.data ?? [],
    [departmentsQuery.data],
  );
  const departmentTree = useMemo(
    () => eoDepartmentTreeNodes(departments) as unknown as TreeNode[],
    [departments],
  );
  const departmentName = useMemo(() => {
    const byId = new Map(
      flattenEoDepartments(departments).map((d) => [d.id, d]),
    );
    return (id: string) => {
      const d = byId.get(id);
      return d
        ? localize(d as unknown as Record<string, unknown>, "name") || d.name
        : id;
    };
  }, [departments, localize]);
  const userName = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? eoUserDisplayName(u) : id;
  };

  const rangeInverted = isEoDueRangeInverted(filters);
  const active = hasEoTrackerFilters(filters);

  const clearAll = () => onChange({ page: 1, limit: filters.limit });

  // One chip per selected value, so each can be removed on its own.
  type Chip = { id: string; label: string; value: string; remove: () => void };
  const chips: Chip[] = [];
  if (filters.search?.trim()) {
    chips.push({
      id: "search",
      label: t("common.search", "Search"),
      value: filters.search.trim(),
      remove: () => update({ search: undefined }),
    });
  }
  const pushArray = (
    key: ArrayKey,
    label: string,
    // eslint-disable-next-line no-unused-vars
    display: (v: string) => string,
  ) => {
    const values = (filters[key] ?? []) as string[];
    for (const v of values) {
      chips.push({
        id: `${key}:${v}`,
        label,
        value: display(v),
        remove: () =>
          setArray(
            key,
            values.filter((x) => x !== v),
          ),
      });
    }
  };
  pushArray("status", t("eo.tracker.filters.status", "Status"), (v) =>
    statusLabel(v as EoTrackerStatus),
  );
  pushArray("record_type_key", t("eo.tracker.filters.type", "Type"), typeLabel);
  pushArray("body_id", t("eo.tracker.filters.body", "Body"), departmentName);
  pushArray(
    "responsible_id",
    t("eo.tracker.filters.responsible", "Responsible"),
    userName,
  );
  if (filters.due_from) {
    chips.push({
      id: "due_from",
      label: t("eo.tracker.filters.dueFrom", "Due from"),
      value: showDate(filters.due_from, filters.due_from),
      remove: () => update({ due_from: undefined }),
    });
  }
  if (filters.due_to) {
    chips.push({
      id: "due_to",
      label: t("eo.tracker.filters.dueTo", "Due to"),
      value: showDate(filters.due_to, filters.due_to),
      remove: () => update({ due_to: undefined }),
    });
  }

  return (
    <div className="eo-fields rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-start">
        {/* Search */}
        <div className="sm:col-span-2">
          <label htmlFor="eo-tracker-search" className={labelClass}>
            {t("common.search", "Search")}
          </label>
          <div className="relative">
            <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="eo-tracker-search"
              type="text"
              value={filters.search ?? ""}
              onChange={(e) => update({ search: e.target.value || undefined })}
              placeholder={t(
                "eo.tracker.searchPlaceholder",
                "Search by reference or subject…",
              )}
              className={`${inputClass} ltr:pl-10 rtl:pr-10`}
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <span className={labelClass}>
            {t("eo.tracker.filters.status", "Status")}
          </span>
          <MultiSelect
            options={statusOptions}
            value={filters.status ?? []}
            onChange={(v) => setArray("status", v)}
            placeholder={t("eo.tracker.filters.allStatuses", "All statuses")}
            maxTagCount={1}
          />
        </div>

        {/* Type */}
        <div>
          <span className={labelClass}>
            {t("eo.tracker.filters.type", "Type")}
          </span>
          <MultiSelect
            options={typeOptions}
            value={filters.record_type_key ?? []}
            onChange={(v) => setArray("record_type_key", v)}
            placeholder={t("eo.tracker.filters.allTypes", "All types")}
            maxTagCount={1}
          />
          <EoLoadNotice queries={[typesQuery]} />
        </div>

        {/* Body */}
        <div>
          <span className={labelClass}>
            {t("eo.tracker.filters.body", "Body")}
          </span>
          <MultiTreeSelect
            className="[&>button]:min-h-[42px]"
            data={departmentTree}
            selectedIds={filters.body_id ?? []}
            onSelectionChange={(ids) => setArray("body_id", ids)}
            placeholder={t("eo.tracker.filters.allBodies", "All bodies")}
            maxTags={1}
          />
          <EoLoadNotice queries={[departmentsQuery]} />
        </div>

        {/* Responsible */}
        <div>
          <span className={labelClass}>
            {t("eo.tracker.filters.responsible", "Responsible")}
          </span>
          <MultiSelect
            options={userOptions}
            value={filters.responsible_id ?? []}
            onChange={(v) => setArray("responsible_id", v)}
            placeholder={t("eo.tracker.filters.anyone", "Anyone")}
            searchable
            maxTagCount={1}
          />
          <EoLoadNotice queries={[usersQuery]} />
        </div>

        {/* Due date range */}
        <div>
          <label htmlFor="eo-tracker-due-from" className={labelClass}>
            {t("eo.tracker.filters.dueFrom", "Due from")}
          </label>
          <CalendarDateInput
            id="eo-tracker-due-from"
            type="date"
            value={filters.due_from ?? ""}
            max={filters.due_to || undefined}
            onChange={(e) => update({ due_from: e.target.value || undefined })}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="eo-tracker-due-to" className={labelClass}>
            {t("eo.tracker.filters.dueTo", "Due to")}
          </label>
          <CalendarDateInput
            id="eo-tracker-due-to"
            type="date"
            value={filters.due_to ?? ""}
            min={filters.due_from || undefined}
            onChange={(e) => update({ due_to: e.target.value || undefined })}
            className={inputClass}
          />
        </div>
      </div>

      {rangeInverted && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          {t(
            "eo.tracker.filters.invalidRange",
            "“Due from” is after “Due to”, so the date range is ignored.",
          )}
        </p>
      )}

      {(chips.length > 0 || active) && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-700 dark:text-blue-300"
            >
              <span className="opacity-70">{chip.label}:</span>
              {chip.value}
              <button
                type="button"
                onClick={chip.remove}
                className="hover:opacity-70"
                aria-label={t("common.remove", "Remove")}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {active && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-full hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-3 h-3" />
              {t("eo.tracker.filters.clearAll", "Clear all")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default EoTrackerFilters;
