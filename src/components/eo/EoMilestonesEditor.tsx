import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { CalendarDateInput } from "../ui/CalendarDateInput";
import { TreeSelect } from "../ui/TreeSelect";
import { useEoDepartmentDirectory } from "../../hooks/useEoRecords";
import { useCalendarDate } from "../../hooks/useCalendarDate";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import {
  eoDepartmentTreeNodes,
  flattenEoDepartments,
} from "../../lib/eoDirectory";

interface EoStageRow {
  name: string;
  date: string;
  weeks: string;
  body: string;
  output: string;
}

const inputClasses =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all disabled:opacity-60";

const emptyRow = (): EoStageRow => ({
  name: "",
  date: "",
  weeks: "",
  body: "",
  output: "",
});

const clean = (text: string) => text.replace(/[|\n\r]/g, " ");

const eoParseStageRows = (value: unknown): EoStageRow[] =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .map((line) => {
          const [name = "", date = "", weeks = "", body = "", output = ""] =
            line.split("|").map((p) => p.trim());
          return { name, date, weeks, body, output };
        })
    : [];

const serialize = (rows: EoStageRow[]): string =>
  rows
    .filter((r) => r.name.trim() !== "")
    .map((r) => {
      const cols = [r.name, r.date, r.weeks, r.body, r.output].map((c) =>
        clean(c).trim(),
      );
      while (cols.length > 1 && cols[cols.length - 1] === "") cols.pop();
      return cols.join(" | ");
    })
    .join("\n");

const totalWeeksOf = (rows: EoStageRow[]) =>
  rows.reduce((sum, r) => {
    const n = Number(r.weeks);
    return Number.isFinite(n) && n > 0 ? sum + n : sum;
  }, 0);

const Header: React.FC<{ editable: boolean }> = ({ editable }) => {
  const { t } = useTranslation();
  return (
    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
      <tr>
        <th className="px-3 py-2 text-start font-medium min-w-[180px]">
          {t("eo.plan.stages.name", "Stage name")}
        </th>
        <th className="px-3 py-2 text-start font-medium w-40">
          {t("eo.plan.stages.date", "Target date")}
        </th>
        <th className="px-3 py-2 text-start font-medium w-28">
          {t("eo.plan.stages.weeks", "Duration (weeks)")}
        </th>
        <th className="px-3 py-2 text-start font-medium min-w-[200px]">
          {t("eo.plan.stages.body", "Owning body")}
        </th>
        <th className="px-3 py-2 text-start font-medium min-w-[200px]">
          {t("eo.plan.stages.output", "Expected output")}
        </th>
        {editable && <th className="w-10" />}
      </tr>
    </thead>
  );
};

const TotalRow: React.FC<{ total: number; editable: boolean }> = ({
  total,
  editable,
}) => {
  const { t } = useTranslation();
  return (
    <tr className="border-t border-[hsl(var(--border))] bg-slate-50 dark:bg-slate-900/40">
      <td colSpan={2} className="px-3 py-2 font-semibold">
        {t("eo.plan.stages.total", "Total duration")}
      </td>
      <td
        colSpan={editable ? 4 : 3}
        className="px-3 py-2 font-semibold text-blue-600 dark:text-blue-400"
      >
        {t("eo.plan.stages.weeksValue", {
          count: total,
          defaultValue: "{{count}} weeks",
        })}
      </td>
    </tr>
  );
};

interface EoMilestonesEditorProps {
  label: string;
  required?: boolean;
  value: unknown;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export const EoMilestonesEditor: React.FC<EoMilestonesEditorProps> = ({
  label,
  required,
  value,
  onChange,
  error,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<EoStageRow[]>(() => {
    const parsed = eoParseStageRows(value);
    return parsed.length ? parsed : [emptyRow()];
  });
  const departmentsQuery = useEoDepartmentDirectory();
  const departmentTree = useMemo(
    () => eoDepartmentTreeNodes(departmentsQuery.data?.data ?? []),
    [departmentsQuery.data],
  );

  const commit = (next: EoStageRow[]) => {
    setRows(next);
    onChange(serialize(next));
  };
  const update = (index: number, patch: Partial<EoStageRow>) =>
    commit(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    commit(next.length ? next : [emptyRow()]);
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 shadow-xs p-4 lg:p-5 space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
          {label}
          {required && <span className="text-red-500 ms-0.5">*</span>}
        </h3>
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {t(
            "eo.plan.stages.hint",
            "Add one row per stage. The total duration is calculated automatically.",
          )}
        </p>
      </div>

      <div
        className={`overflow-x-auto rounded-lg border ${error ? "border-red-400" : "border-[hsl(var(--border))]"}`}
      >
        <table className="w-full text-sm">
          <Header editable />
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className="border-t border-[hsl(var(--border))] align-top"
              >
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={row.name}
                    disabled={disabled}
                    onChange={(e) => update(i, { name: clean(e.target.value) })}
                    placeholder={t(
                      "eo.plan.stages.namePlaceholder",
                      "e.g. Process mapping",
                    )}
                    className={inputClasses}
                  />
                </td>
                <td className="px-3 py-2">
                  <CalendarDateInput
                    type="date"
                    value={row.date}
                    disabled={disabled}
                    onChange={(e) => update(i, { date: e.target.value })}
                    className={inputClasses}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={row.weeks}
                    disabled={disabled}
                    onChange={(e) => update(i, { weeks: e.target.value })}
                    placeholder={t("eo.plan.stages.weeksPlaceholder", "e.g. 2")}
                    className={inputClasses}
                  />
                </td>
                <td className="px-3 py-2">
                  <TreeSelect
                    data={departmentTree}
                    value={row.body}
                    onChange={(id) => update(i, { body: id })}
                    disabled={disabled || departmentsQuery.isLoading}
                    placeholder={t(
                      "eo.plan.stages.bodyPlaceholder",
                      "Select a body",
                    )}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="text"
                    value={row.output}
                    disabled={disabled}
                    onChange={(e) =>
                      update(i, { output: clean(e.target.value) })
                    }
                    placeholder={t(
                      "eo.plan.stages.outputPlaceholder",
                      "e.g. Signed process map",
                    )}
                    className={inputClasses}
                  />
                </td>
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={disabled}
                    title={t("eo.plan.stages.remove", "Remove stage")}
                    aria-label={t("eo.plan.stages.remove", "Remove stage")}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-t border-[hsl(var(--border))]">
              <td colSpan={6} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setRows([...rows, emptyRow()])}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {t("eo.plan.stages.add", "Add stage")}
                </button>
              </td>
            </tr>
            <TotalRow total={totalWeeksOf(rows)} editable />
          </tbody>
        </table>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};

export const EoStagesTable: React.FC<{ value: unknown }> = ({ value }) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const { showDate } = useCalendarDate();
  const rows = eoParseStageRows(value);
  const departmentsQuery = useEoDepartmentDirectory(rows.some((r) => r.body));
  const bodyName = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of flattenEoDepartments(departmentsQuery.data?.data ?? []))
      m.set(
        d.id,
        localize(d as unknown as Record<string, unknown>, "name") || d.name,
      );
    return m;
  }, [departmentsQuery.data, localize]);
  if (rows.length === 0)
    return (
      <span className="text-sm text-slate-400 dark:text-slate-500">—</span>
    );
  return (
    <div className="overflow-x-auto rounded-lg border border-[hsl(var(--border))]">
      <table className="w-full text-sm">
        <Header editable={false} />
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[hsl(var(--border))]">
              <td className="px-3 py-2 text-slate-900 dark:text-white">
                {r.name}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {showDate(r.date, r.date) || "—"}
              </td>
              <td className="px-3 py-2 tabular-nums">
                {r.weeks
                  ? t("eo.plan.stages.weeksValue", {
                      count: Number(r.weeks),
                      defaultValue: "{{count}} weeks",
                    })
                  : "—"}
              </td>
              <td className="px-3 py-2">
                {r.body ? (bodyName.get(r.body) ?? r.body) : "—"}
              </td>
              <td className="px-3 py-2">{r.output || "—"}</td>
            </tr>
          ))}
          <TotalRow total={totalWeeksOf(rows)} editable={false} />
        </tbody>
      </table>
    </div>
  );
};

export default EoMilestonesEditor;
