import { saveAs } from "file-saver";
import { loadExcelJS } from "@/utils/loadExcelJS";
import type {
  ColumnVisibilityState,
  DataTableColumn,
  ExportFormat,
  SortingState,
} from "./types";

export function getColumnLabel<T>(column: DataTableColumn<T>): string {
  if (column.exportHeader) return column.exportHeader;
  if (column.label) return column.label;
  if (typeof column.header === "string") return column.header;
  return column.id;
}

export function getDefaultVisibility<T>(
  columns: DataTableColumn<T>[],
): ColumnVisibilityState {
  const visibility: ColumnVisibilityState = {};
  for (const column of columns) {
    visibility[column.id] = !column.defaultHidden;
  }
  return visibility;
}

export function isColumnVisible<T>(
  column: DataTableColumn<T>,
  visibility: ColumnVisibilityState,
): boolean {
  // Columns that cannot be hidden are always shown, even if a stale saved view says otherwise.
  if (column.hideable === false) return true;
  return visibility[column.id] ?? !column.defaultHidden;
}

const collator = (locale?: string) =>
  new Intl.Collator(locale, { numeric: true, sensitivity: "base" });

/** Ascending comparison of raw cell values. Nullish values always sort last. */
export function compareValues(a: unknown, b: unknown, locale?: string): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean")
    return Number(a) - Number(b);

  return collator(locale).compare(String(a), String(b));
}

export function sortRows<T>(
  rows: T[],
  columns: DataTableColumn<T>[],
  sorting: SortingState | null,
  locale?: string,
): T[] {
  if (!sorting) return rows;
  const column = columns.find((c) => c.id === sorting.id);
  if (!column || (!column.sortingFn && !column.accessor)) return rows;

  const direction = sorting.desc ? -1 : 1;
  const accessor = column.accessor;
  // Decorate-sort-undecorate keeps the sort stable and calls the accessor once per row.
  return rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => {
      let result: number;
      if (column.sortingFn) {
        result = column.sortingFn(x.row, y.row) * direction;
      } else {
        const a = accessor!(x.row);
        const b = accessor!(y.row);
        const aEmpty = a === null || a === undefined || a === "";
        const bEmpty = b === null || b === undefined || b === "";
        // Empty values stay at the bottom in both directions.
        result =
          aEmpty || bEmpty
            ? compareValues(a, b, locale)
            : compareValues(a, b, locale) * direction;
      }
      return result !== 0 ? result : x.index - y.index;
    })
    .map(({ row }) => row);
}

/** Next sort state when a header is clicked: asc → desc → none. */
export function nextSorting(
  current: SortingState | null,
  columnId: string,
): SortingState | null {
  if (!current || current.id !== columnId) return { id: columnId, desc: false };
  if (!current.desc) return { id: columnId, desc: true };
  return null;
}

type ExportCell = string | number | boolean | Date | null | undefined;

function toExportCell<T>(column: DataTableColumn<T>, row: T): ExportCell {
  if (column.exportValue) return column.exportValue(row);
  const value = column.accessor?.(row);
  if (value === null || value === undefined) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value instanceof Date
  ) {
    return value;
  }
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    const named = value as { name?: unknown };
    if (typeof named.name === "string") return named.name;
    return JSON.stringify(value);
  }
  return String(value);
}

function csvEscape(value: ExportCell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  const text = value instanceof Date ? value.toISOString() : value;
  // Neutralise spreadsheet formula injection from user-supplied text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function exportFileName(base: string, format: ExportFormat) {
  const date = new Date().toISOString().slice(0, 10);
  return `${base}_${date}.${format}`;
}

export async function exportRows<T>(
  rows: T[],
  columns: DataTableColumn<T>[],
  format: ExportFormat,
  fileName: string,
): Promise<void> {
  const headers = columns.map(getColumnLabel);
  const matrix = rows.map((row) => columns.map((c) => toExportCell(c, row)));

  if (format === "csv") {
    const lines = [headers, ...matrix].map((line) =>
      line.map(csvEscape).join(","),
    );
    // BOM so Excel opens UTF-8 (Arabic) text correctly.
    const blob = new Blob(["﻿" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    saveAs(blob, exportFileName(fileName, format));
    return;
  }

  // exceljs is large; load it only when someone actually exports to Excel.
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(fileName.slice(0, 31) || "Sheet1");
  sheet.addRow(headers).font = { bold: true };
  for (const line of matrix) {
    sheet.addRow(line.map((v) => (v === undefined ? null : v)));
  }
  sheet.columns.forEach((col, i) => {
    const longest = Math.max(
      headers[i]?.length ?? 0,
      ...matrix.slice(0, 200).map((r) => String(r[i] ?? "").length),
    );
    col.width = Math.min(Math.max(longest + 2, 10), 60);
  });
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  saveAs(blob, exportFileName(fileName, format));
}
