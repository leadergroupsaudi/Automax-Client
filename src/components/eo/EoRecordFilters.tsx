import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Search, X } from "lucide-react";
import { MultiSelect } from "../ui/MultiSelect";
import { MultiTreeSelect } from "../ui/MultiTreeSelect";
import type { TreeNode } from "../ui/HierarchicalTreeSelect";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import { useEoDepartmentDirectory } from "../../hooks/useEoRecords";
import { eoDepartmentTreeNodes } from "../../lib/eoDirectory";
import type {
  EoRecordFilter,
  EoRecordType,
  EoWorkflowState,
} from "../../types/eoRecord";

interface EoRecordFiltersProps {
  filters: EoRecordFilter;
  // eslint-disable-next-line no-unused-vars
  onChange: (updated: EoRecordFilter) => void;
  /** Selectable (non-abstract) record types. */
  recordTypes: EoRecordType[];
  /** Hidden when the register is already scoped to one type by its route. */
  showTypeFilter?: boolean;
  states?: EoWorkflowState[];
}

const PRIORITIES = ["critical", "high", "medium", "low"];

const inputClass =
  "w-full h-10 px-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none";

export const EoRecordFilters: React.FC<EoRecordFiltersProps> = ({
  filters,
  onChange,
  recordTypes,
  showTypeFilter = true,
  states = [],
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const departmentsQuery = useEoDepartmentDirectory();
  const departmentTree = useMemo(
    () =>
      eoDepartmentTreeNodes(
        departmentsQuery.data?.data ?? [],
      ) as unknown as TreeNode[],
    [departmentsQuery.data],
  );
  const stateGroups = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const s of states) {
      const label =
        localize(s as unknown as Record<string, unknown>, "name") ||
        s.name ||
        s.code;
      groups.set(label, [...(groups.get(label) ?? []), s.id]);
    }
    return groups;
  }, [states, localize]);
  const selectedStates = new Set(filters.state_id ?? []);
  const stateValue = [...stateGroups.entries()]
    .filter(([, ids]) => ids.some((id) => selectedStates.has(id)))
    .map(([label]) => label);
  const setStates = (labels: string[]) =>
    onChange({
      ...filters,
      page: 1,
      state_id: labels.length
        ? labels.flatMap((label) => stateGroups.get(label) ?? [])
        : undefined,
    });
  const setDepartments = (ids: string[]) =>
    onChange({
      ...filters,
      page: 1,
      department_id: ids.length ? ids : undefined,
    });

  // Every filter change resets to page 1, as GoalFilters does.
  const updateFilter = (key: keyof EoRecordFilter, value?: string) => {
    const next: EoRecordFilter = { ...filters, page: 1 };
    if (key === "search") {
      next.search = value || undefined;
    } else {
      // The array-valued filters each hold a single selection in this UI.
      (next as Record<string, unknown>)[key] = value ? [value] : undefined;
      if (key === "record_type_id") next.state_id = undefined;
    }
    onChange(next);
  };

  const clearFilters = () =>
    onChange({
      page: 1,
      limit: filters.limit,
      record_type_id: filters.record_type_id,
    });

  const typeValue = showTypeFilter ? (filters.record_type_id?.[0] ?? "") : "";
  const priorityValue = filters.priority?.[0] ?? "";

  const hasActiveFilters = !!(
    filters.search ||
    priorityValue ||
    filters.state_id?.length ||
    filters.department_id?.length ||
    (showTypeFilter && typeValue)
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Search */}
      <div className="w-full sm:w-80">
        <label htmlFor="eo-filter-search" className="sr-only">
          {t("common.search")}
        </label>
        <div className="relative">
          <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="eo-filter-search"
            type="text"
            value={filters.search ?? ""}
            onChange={(e) => updateFilter("search", e.target.value)}
            placeholder={t(
              "eo.filters.searchPlaceholder",
              "Reference or subject…",
            )}
            className={`${inputClass} ltr:pl-10 rtl:pr-10`}
          />
        </div>
      </div>

      {/* Record type */}
      {showTypeFilter && (
        <div className="relative min-w-[200px]">
          <label htmlFor="eo-filter-type" className="sr-only">
            {t("eo.filters.recordType", "Type")}
          </label>
          <select
            id="eo-filter-type"
            value={typeValue}
            onChange={(e) => updateFilter("record_type_id", e.target.value)}
            className={`${inputClass} appearance-none ltr:pr-9 rtl:pl-9`}
          >
            <option value="">{t("eo.filters.allTypes", "All types")}</option>
            {recordTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {localize(rt as unknown as Record<string, unknown>, "name") ||
                  rt.name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute ltr:right-3 rtl:left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
            aria-hidden="true"
          />
        </div>
      )}

      <div className="min-w-[180px]">
        <MultiSelect
          options={[...stateGroups.keys()].map((label) => ({
            value: label,
            label,
          }))}
          value={stateValue}
          onChange={setStates}
          placeholder={t("eo.filters.allStatuses", "All statuses")}
          maxTagCount={1}
        />
      </div>

      <div className="min-w-[220px]">
        <MultiTreeSelect
          className="[&>button]:min-h-10"
          data={departmentTree}
          selectedIds={filters.department_id ?? []}
          onSelectionChange={setDepartments}
          placeholder={t("eo.filters.allDepartments", "All departments")}
          maxTags={1}
        />
      </div>

      {/* Priority */}
      <div className="relative min-w-[150px]">
        <label htmlFor="eo-filter-priority" className="sr-only">
          {t("common.priority")}
        </label>
        <select
          id="eo-filter-priority"
          value={priorityValue}
          onChange={(e) => updateFilter("priority", e.target.value)}
          className={`${inputClass} appearance-none ltr:pr-9 rtl:pl-9`}
        >
          <option value="">
            {t("eo.filters.allPriorities", "All priorities")}
          </option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {t(`eo.priority.${p}`, p)}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute ltr:right-3 rtl:left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex items-center gap-1.5 h-10 px-3 text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          <X className="w-4 h-4" />
          {t("common.clear", "Clear")}
        </button>
      )}
    </div>
  );
};

export default EoRecordFilters;
