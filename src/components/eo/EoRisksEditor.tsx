import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";

interface EoRiskRow {
  risk: string;
  impact: string;
  handling: string;
}

const emptyRow = (): EoRiskRow => ({ risk: "", impact: "", handling: "" });

const clean = (text: string) =>
  text.replace(/[|\n\r]/g, " ").replace(/\s+/g, " ");

const eoParseRiskRows = (value: unknown): EoRiskRow[] =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .map((line) => {
          const [risk = "", impact = "", ...rest] = line
            .split("|")
            .map((p) => p.trim());
          return { risk, impact, handling: rest.join(" ").trim() };
        })
    : [];

const serialize = (rows: EoRiskRow[]): string =>
  rows
    .filter((r) => r.risk.trim() || r.impact.trim() || r.handling.trim())
    .map((r) => {
      const cols = [r.risk, r.impact, r.handling].map((c) => clean(c).trim());
      while (cols.length > 1 && cols[cols.length - 1] === "") cols.pop();
      return cols.join(" | ");
    })
    .join("\n");

const inputClasses =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))] transition-all disabled:opacity-60";

const columns: { key: keyof EoRiskRow; label: string; fallback: string }[] = [
  { key: "risk", label: "eo.plan.risks.risk", fallback: "Risk Item" },
  { key: "impact", label: "eo.plan.risks.impact", fallback: "Impact" },
  {
    key: "handling",
    label: "eo.plan.risks.handling",
    fallback: "Risk Management",
  },
];

const Header: React.FC<{ editable: boolean }> = ({ editable }) => {
  const { t } = useTranslation();
  return (
    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
      <tr>
        <th className="w-10 ps-3 py-2" />
        {columns.map((c) => (
          <th
            key={c.key}
            className="px-3 py-2 text-start font-medium min-w-[160px]"
          >
            {t(c.label, c.fallback)}
          </th>
        ))}
        {editable && <th className="w-12" />}
      </tr>
    </thead>
  );
};

interface EoRisksEditorProps {
  label: string;
  required?: boolean;
  value: unknown;
  // eslint-disable-next-line no-unused-vars
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

export const EoRisksEditor: React.FC<EoRisksEditorProps> = ({
  label,
  required,
  value,
  onChange,
  error,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const [rows, setRows] = useState<EoRiskRow[]>(() => {
    const parsed = eoParseRiskRows(value);
    return parsed.length ? parsed : [emptyRow()];
  });

  const commit = (next: EoRiskRow[]) => {
    setRows(next);
    onChange(serialize(next));
  };
  const update = (index: number, key: keyof EoRiskRow, text: string) =>
    commit(rows.map((r, i) => (i === index ? { ...r, [key]: text } : r)));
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
          {t("eo.plan.risks.hint", "Add one row per risk.")}
        </p>
      </div>

      <div
        className={`overflow-x-auto rounded-lg border ${error ? "border-red-400" : "border-[hsl(var(--border))]"}`}
      >
        <table className="w-full text-sm">
          <Header editable />
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-[hsl(var(--border))]">
                <td className="w-10 ps-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">
                  {i + 1}
                </td>
                {columns.map((c) => (
                  <td key={c.key} className="px-3 py-2">
                    <input
                      type="text"
                      value={row[c.key]}
                      disabled={disabled}
                      aria-label={`${t(c.label, c.fallback)} ${i + 1}`}
                      onChange={(e) => update(i, c.key, e.target.value)}
                      className={inputClasses}
                    />
                  </td>
                ))}
                <td className="w-12 px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    disabled={disabled}
                    title={t("eo.plan.risks.remove", "Remove risk")}
                    aria-label={t("eo.plan.risks.remove", "Remove risk")}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="border-t border-[hsl(var(--border))]">
              <td colSpan={5} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setRows([...rows, emptyRow()])}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {t("eo.plan.risks.add", "Add risk")}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
};

export const EoRisksTable: React.FC<{ value: unknown }> = ({ value }) => {
  const rows = eoParseRiskRows(value);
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
              <td className="w-10 ps-3 py-2 text-slate-500 dark:text-slate-400 tabular-nums">
                {i + 1}
              </td>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className="px-3 py-2 break-words text-[hsl(var(--foreground))]"
                >
                  {r[c.key] || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default EoRisksEditor;
