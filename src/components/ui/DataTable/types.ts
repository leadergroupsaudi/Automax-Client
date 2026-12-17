import type React from "react";

export type SortDirection = "asc" | "desc";

export interface SortingState {
  /** Column id being sorted. */
  id: string;
  desc: boolean;
}

/** Column id → visible. Columns missing from the map fall back to their default. */
export type ColumnVisibilityState = Record<string, boolean>;

export interface DataTableColumn<T> {
  /** Stable, unique id. Used for sorting, visibility, saved views and export. */
  id: string;
  /** Header content. When it is not a string, set `exportHeader` / `label`. */
  header: React.ReactNode;
  /** Plain-text name, used in the column menu and as the export header. */
  label?: string;
  /** Raw value of the cell — used for client-side sorting and as the export fallback. */
  accessor?: (row: T) => unknown;
  /** Custom renderer. Defaults to `String(accessor(row))`. */
  cell?: (row: T, rowIndex: number) => React.ReactNode;

  /** Show a sort toggle in the header. Requires `accessor` or `sortingFn` in client mode. */
  sortable?: boolean;
  /** Custom comparator for client-side sorting (ascending order). */
  sortingFn?: (a: T, b: T) => number;

  /** Allow the user to hide this column. Default true. */
  hideable?: boolean;
  /** Hidden until the user turns it on. Default false. */
  defaultHidden?: boolean;

  /** Include in exports. Default true. */
  exportable?: boolean;
  /** Value written to CSV/XLSX. Defaults to `accessor(row)`. */
  exportValue?: (row: T) => string | number | boolean | Date | null | undefined;
  /** Header written to CSV/XLSX. Defaults to `label`, then `header` when it is a string, then `id`. */
  exportHeader?: string;

  align?: "start" | "center" | "end";
  /** Applied to every <td> of this column. */
  className?: string;
  /** Applied to the <th> of this column. */
  headerClassName?: string;
  /** Fixed width, e.g. "120px" or "10rem". */
  width?: string;
}

export interface DataTablePagination {
  /** 1-based current page. */
  page: number;
  pageSize: number;
  /**
   * Total number of rows across all pages. Set it for server-side pagination:
   * the table then renders `data` as the current page instead of slicing it.
   */
  totalItems?: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  /** Options for the rows-per-page select. Hidden when omitted or when `onPageSizeChange` is missing. */
  pageSizeOptions?: number[];
}

export type ExportFormat = "csv" | "xlsx";

export interface DataTableExportContext<T> {
  format: ExportFormat;
  /** Visible, exportable columns in display order. */
  columns: DataTableColumn<T>[];
  /** Selected rows, when any are selected. */
  selectedRows: T[];
  sorting: SortingState | null;
}

export interface DataTableExportOptions<T> {
  /** File name without extension. A date suffix is appended. */
  fileName: string;
  /** Default ["csv", "xlsx"]. */
  formats?: ExportFormat[];
  /**
   * Replace the built-in export, e.g. to call a backend export endpoint.
   * When set, the built-in file generation is skipped entirely.
   */
  onExport?: (ctx: DataTableExportContext<T>) => void | Promise<void>;
  /**
   * For server-paginated tables: load every row matching the current filters
   * so the export is not limited to the visible page. Ignored when rows are selected.
   */
  fetchAllRows?: () => Promise<T[]>;
}

/** State captured by a saved view. `filters` is opaque to the table. */
export interface DataTableViewState<F = unknown> {
  sorting: SortingState | null;
  columnVisibility: ColumnVisibilityState;
  pageSize?: number;
  filters?: F;
}

export interface DataTableSavedView<F = unknown> {
  id: string;
  name: string;
  state: DataTableViewState<F>;
  createdAt: string;
}

export interface DataTableSavedViewsOptions<F = unknown> {
  /** localStorage key; must be unique per table, e.g. "errorLogs.views". */
  storageKey: string;
  /** Current page filters, stored with each view. */
  filters?: F;
  /** Called with the stored filters when a view is applied. */
  onApplyFilters?: (filters: F | undefined) => void;
  /**
   * Apply a view's filters and page size in a single update. Use it when both
   * live in one store that can't take two back-to-back updates, e.g. URL search
   * params (React Router's `setSearchParams(prev => …)` does not queue, so a
   * second call overwrites the first). When set, the table does not call
   * `onApplyFilters` or `pagination.onPageSizeChange` for the view; `pageSize`
   * is the saved page size, or undefined when the view has none.
   */
  onApplyView?: (view: { filters: F | undefined; pageSize?: number }) => void;
}

export interface DataTableEmptyState {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}
