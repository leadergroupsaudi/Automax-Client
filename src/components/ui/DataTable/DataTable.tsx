import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronsUpDown,
  Inbox,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AppPagination } from "../AppPagination";
import {
  ColumnVisibilityMenu,
  ExportMenu,
  SavedViewsMenu,
} from "./DataTableToolbarMenus";
import { useDataTableViews } from "./useDataTableViews";
import type {
  ColumnVisibilityState,
  DataTableColumn,
  DataTableEmptyState,
  DataTableExportOptions,
  DataTablePagination,
  DataTableSavedView,
  DataTableSavedViewsOptions,
  DataTableViewState,
  ExportFormat,
  SortingState,
} from "./types";
import {
  exportRows,
  getDefaultVisibility,
  isColumnVisible,
  nextSorting,
  sortRows,
} from "./utils";

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_EXPORT_FORMATS: ExportFormat[] = ["csv", "xlsx"];

export interface DataTableBulkActionsContext<T> {
  selectedRows: T[];
  selectedIds: string[];
  clearSelection: () => void;
}

export interface DataTableProps<T, F = unknown> {
  data: T[] | undefined;
  columns: DataTableColumn<T>[];
  /** Defaults to `row.id`. Required for selection when rows have no `id`. */
  getRowId?: (row: T, index: number) => string;

  // --- Loading / empty -----------------------------------------------------
  /** First load: shows skeleton rows instead of data. */
  isLoading?: boolean;
  /** Background refetch: keeps the rows on screen, slightly dimmed. */
  isFetching?: boolean;
  /** Number of skeleton rows. Defaults to the page size, capped at 10. */
  skeletonRows?: number;
  emptyState?: DataTableEmptyState;

  // --- Sorting -------------------------------------------------------------
  /** Controlled sort state. Omit to let the table manage it. */
  sorting?: SortingState | null;
  defaultSorting?: SortingState | null;
  onSortingChange?: (sorting: SortingState | null) => void;
  /** The server sorts `data`; the table only reports sort changes. */
  manualSorting?: boolean;

  // --- Pagination ----------------------------------------------------------
  /**
   * Controlled pagination. Set `totalItems` for server-side pagination.
   * Omit for built-in client-side pagination; `false` disables it.
   */
  pagination?: DataTablePagination | false;
  /** Page size for built-in pagination. Default 10. */
  defaultPageSize?: number;
  /** Rows-per-page options for built-in pagination. */
  pageSizeOptions?: number[];

  // --- Column visibility ---------------------------------------------------
  columnVisibility?: ColumnVisibilityState;
  onColumnVisibilityChange?: (visibility: ColumnVisibilityState) => void;
  /** Show the "Columns" menu. Default true. */
  enableColumnVisibility?: boolean;

  // --- Row selection -------------------------------------------------------
  /** `true` for every row, or a predicate to allow only some rows. */
  enableRowSelection?: boolean | ((row: T) => boolean);
  /** Controlled selection. Ids persist across pages. */
  selectedRowIds?: string[];
  onSelectedRowIdsChange?: (ids: string[], rows: T[]) => void;
  /** Rendered in the toolbar while at least one row is selected. */
  bulkActions?: (ctx: DataTableBulkActionsContext<T>) => React.ReactNode;

  // --- Saved views / export ------------------------------------------------
  savedViews?: DataTableSavedViewsOptions<F>;
  export?: DataTableExportOptions<T>;

  // --- Rows / layout -------------------------------------------------------
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;

  // --- Expandable rows -----------------------------------------------------
  /**
   * Content of a full-width detail row shown under an expanded row. Adds a
   * chevron column at the end; clicking the row toggles it unless `onRowClick` is set.
   */
  renderExpandedRow?: (row: T) => React.ReactNode;
  /** Limit which rows can expand. Default: every row. */
  getRowCanExpand?: (row: T) => boolean;
  /** Controlled expanded row ids. Omit to let the table manage it. */
  expandedRowIds?: string[];
  onExpandedRowIdsChange?: (ids: string[]) => void;
  /** Left side of the toolbar, e.g. a search box or filter buttons. */
  toolbar?: React.ReactNode;
  /** Accessible table caption (visually hidden). */
  caption?: string;
  className?: string;
}

/** Internal state that falls back to a local value when the prop is not controlled. */
function useControllable<V>(
  controlled: V | undefined,
  initial: V,
  onChange?: (value: V) => void,
): [V, (value: V) => void] {
  const [local, setLocal] = useState<V>(initial);
  const isControlled = controlled !== undefined;
  const value = isControlled ? controlled : local;
  const setValue = useCallback(
    (next: V) => {
      if (!isControlled) setLocal(next);
      onChange?.(next);
    },
    [isControlled, onChange],
  );
  return [value, setValue];
}

const defaultGetRowId = <T,>(row: T, index: number): string => {
  const id = (row as { id?: unknown })?.id;
  return id === undefined || id === null ? String(index) : String(id);
};

const alignClass = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
};

export function DataTable<T, F = unknown>({
  data,
  columns,
  getRowId = defaultGetRowId,
  isLoading = false,
  isFetching = false,
  skeletonRows,
  emptyState,
  sorting: sortingProp,
  defaultSorting = null,
  onSortingChange,
  manualSorting = false,
  pagination,
  defaultPageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  columnVisibility: visibilityProp,
  onColumnVisibilityChange,
  enableColumnVisibility = true,
  enableRowSelection = false,
  selectedRowIds: selectedProp,
  onSelectedRowIdsChange,
  bulkActions,
  savedViews,
  export: exportOptions,
  onRowClick,
  rowClassName,
  renderExpandedRow,
  getRowCanExpand,
  expandedRowIds: expandedProp,
  onExpandedRowIdsChange,
  toolbar,
  caption,
  className,
}: DataTableProps<T, F>) {
  const { t, i18n } = useTranslation();
  const rows = useMemo(() => data ?? [], [data]);

  // --- Sorting -------------------------------------------------------------
  const [sorting, setSorting] = useControllable<SortingState | null>(
    sortingProp,
    defaultSorting,
    onSortingChange,
  );

  // --- Column visibility ---------------------------------------------------
  const defaultVisibility = useMemo(
    () => getDefaultVisibility(columns),
    [columns],
  );
  const [visibility, setVisibility] = useControllable<ColumnVisibilityState>(
    visibilityProp,
    defaultVisibility,
    onColumnVisibilityChange,
  );
  const visibleColumns = useMemo(
    () => columns.filter((c) => isColumnVisible(c, visibility)),
    [columns, visibility],
  );

  // --- Pagination ----------------------------------------------------------
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(defaultPageSize);
  const paginationEnabled = pagination !== false;
  const controlledPagination = pagination || null;
  const isServerPaginated = controlledPagination?.totalItems !== undefined;
  const pageSize = controlledPagination?.pageSize ?? localPageSize;
  const requestedPage = controlledPagination?.page ?? localPage;

  const setPage = (page: number) => {
    if (controlledPagination) controlledPagination.onPageChange(page);
    else setLocalPage(page);
  };
  const setPageSize = (size: number) => {
    if (controlledPagination) {
      controlledPagination.onPageSizeChange?.(size);
    } else {
      setLocalPageSize(size);
      setLocalPage(1);
    }
  };
  const canChangePageSize = controlledPagination
    ? !!controlledPagination.onPageSizeChange
    : true;
  const sizeOptions =
    controlledPagination?.pageSizeOptions ??
    (controlledPagination ? undefined : pageSizeOptions);

  // --- Derived rows --------------------------------------------------------
  const sortedRows = useMemo(
    () =>
      manualSorting ? rows : sortRows(rows, columns, sorting, i18n.language),
    [rows, columns, sorting, manualSorting, i18n.language],
  );

  const totalItems = isServerPaginated
    ? controlledPagination!.totalItems!
    : sortedRows.length;
  const totalPages = paginationEnabled
    ? Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)))
    : 1;
  // Clamp so a shrinking dataset never leaves the user on an empty page.
  const page = Math.min(Math.max(1, requestedPage), totalPages);

  // The clamp above only fixes what is displayed. With server pagination the
  // rows still belong to `requestedPage`, so an out-of-range page (e.g. the
  // last row of the last page was deleted) must be pushed back to its owner to
  // fetch the right rows. Wait for a settled response: callers report
  // `totalItems: 0` while loading, which would otherwise bounce users to page 1.
  const onPageChange = controlledPagination?.onPageChange;
  React.useEffect(() => {
    if (!paginationEnabled || isLoading || isFetching) return;
    if (requestedPage === page) return;
    if (onPageChange) onPageChange(page);
    else setLocalPage(page);
    // onPageChange is usually an inline closure; re-running only when the page
    // values change is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginationEnabled, isLoading, isFetching, requestedPage, page]);

  const pageRows = useMemo(() => {
    if (!paginationEnabled || isServerPaginated) return sortedRows;
    const start = (page - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, paginationEnabled, isServerPaginated, page, pageSize]);

  const rowIds = useMemo(
    () => pageRows.map((row, i) => getRowId(row, (page - 1) * pageSize + i)),
    [pageRows, getRowId, page, pageSize],
  );

  // --- Selection -----------------------------------------------------------
  const selectionEnabled = enableRowSelection !== false;
  const canSelect = useCallback(
    (row: T) =>
      typeof enableRowSelection === "function"
        ? enableRowSelection(row)
        : enableRowSelection,
    [enableRowSelection],
  );
  const [localSelected, setLocalSelected] = useState<string[]>([]);
  const selectedIds = selectedProp ?? localSelected;
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  // Rows seen while selected, so selections survive server-side page changes.
  const [knownRows, setKnownRows] = useState<Map<string, T>>(() => new Map());

  const selectedRows = useMemo(() => {
    const current = new Map<string, T>();
    pageRows.forEach((row, i) => current.set(rowIds[i], row));
    return selectedIds
      .map((id) => current.get(id) ?? knownRows.get(id))
      .filter((row): row is T => row !== undefined);
  }, [selectedIds, pageRows, rowIds, knownRows]);

  const updateSelection = (ids: string[], addRows: [string, T][] = []) => {
    const nextKnown = new Map(knownRows);
    for (const [id, row] of addRows) nextKnown.set(id, row);
    for (const id of nextKnown.keys()) {
      if (!ids.includes(id)) nextKnown.delete(id);
    }
    setKnownRows(nextKnown);
    if (selectedProp === undefined) setLocalSelected(ids);
    onSelectedRowIdsChange?.(
      ids,
      ids
        .map((id) => nextKnown.get(id))
        .filter((row): row is T => row !== undefined),
    );
  };

  const toggleRow = (id: string, row: T) => {
    if (selectedSet.has(id)) {
      updateSelection(selectedIds.filter((x) => x !== id));
    } else {
      updateSelection([...selectedIds, id], [[id, row]]);
    }
  };

  const selectablePageEntries = pageRows
    .map((row, i) => [rowIds[i], row] as [string, T])
    .filter(([, row]) => canSelect(row));
  const pageSelectedCount = selectablePageEntries.filter(([id]) =>
    selectedSet.has(id),
  ).length;
  const allPageSelected =
    selectablePageEntries.length > 0 &&
    pageSelectedCount === selectablePageEntries.length;

  const togglePage = () => {
    const pageIds = new Set(selectablePageEntries.map(([id]) => id));
    if (allPageSelected) {
      updateSelection(selectedIds.filter((id) => !pageIds.has(id)));
    } else {
      const merged = Array.from(new Set([...selectedIds, ...pageIds]));
      updateSelection(merged, selectablePageEntries);
    }
  };

  const clearSelection = () => updateSelection([]);

  // --- Expandable rows -----------------------------------------------------
  const expansionEnabled = !!renderExpandedRow;
  const [expandedIds, setExpandedIds] = useControllable<string[]>(
    expandedProp,
    [],
    onExpandedRowIdsChange,
  );
  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);
  const canExpand = (row: T) =>
    expansionEnabled && (getRowCanExpand ? getRowCanExpand(row) : true);
  const toggleExpanded = (id: string) =>
    setExpandedIds(
      expandedSet.has(id)
        ? expandedIds.filter((x) => x !== id)
        : [...expandedIds, id],
    );

  // --- Saved views ---------------------------------------------------------
  const { views, saveView, deleteView } = useDataTableViews<F>(
    savedViews?.storageKey ?? "dataTable.views.__unused__",
  );

  const normalizedVisibility = useMemo(() => {
    const full: ColumnVisibilityState = {};
    for (const c of columns) full[c.id] = isColumnVisible(c, visibility);
    return full;
  }, [columns, visibility]);

  const currentViewState: DataTableViewState<F> = {
    sorting,
    columnVisibility: normalizedVisibility,
    pageSize: paginationEnabled ? pageSize : undefined,
    filters: savedViews?.filters,
  };

  const activeViewId = useMemo(() => {
    if (!savedViews) return null;
    const key = (s: DataTableViewState<F>) => {
      const vis: ColumnVisibilityState = {};
      for (const c of columns)
        vis[c.id] = isColumnVisible(c, s.columnVisibility);
      return JSON.stringify([
        s.sorting ?? null,
        vis,
        paginationEnabled ? (s.pageSize ?? null) : null,
        s.filters ?? null,
      ]);
    };
    const current = key(currentViewState);
    return views.find((v) => key(v.state) === current)?.id ?? null;
    // currentViewState is rebuilt every render; depend on its parts instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    views,
    columns,
    sorting,
    normalizedVisibility,
    pageSize,
    paginationEnabled,
    savedViews?.filters,
  ]);

  const applyView = (view: DataTableSavedView<F>) => {
    const { state } = view;
    // Merge so columns added after the view was saved keep their defaults.
    setVisibility({ ...defaultVisibility, ...state.columnVisibility });
    setSorting(state.sorting ?? null);
    if (savedViews?.onApplyView) {
      // The owner applies filters and page size together (one URL update).
      savedViews.onApplyView({
        filters: state.filters,
        pageSize: paginationEnabled ? state.pageSize : undefined,
      });
      return;
    }
    if (
      paginationEnabled &&
      state.pageSize &&
      state.pageSize !== pageSize &&
      canChangePageSize
    ) {
      setPageSize(state.pageSize);
    } else if (!controlledPagination) {
      setLocalPage(1);
    }
    savedViews?.onApplyFilters?.(state.filters);
  };

  // --- Export --------------------------------------------------------------
  const [isExporting, setIsExporting] = useState(false);
  const handleExport = async (format: ExportFormat) => {
    if (!exportOptions) return;
    const exportColumns = visibleColumns.filter((c) => c.exportable !== false);
    setIsExporting(true);
    try {
      if (exportOptions.onExport) {
        await exportOptions.onExport({
          format,
          columns: exportColumns,
          selectedRows,
          sorting,
        });
        return;
      }
      let exportData: T[];
      if (selectedRows.length > 0) {
        exportData = selectedRows;
      } else if (exportOptions.fetchAllRows) {
        const all = await exportOptions.fetchAllRows();
        exportData = manualSorting
          ? all
          : sortRows(all, columns, sorting, i18n.language);
      } else {
        // Client-side: every row (all pages). Server-side: the loaded page only.
        exportData = sortedRows;
      }
      if (exportData.length === 0) {
        toast.error(t("common.noDataToExport", "No data to export"));
        return;
      }
      await exportRows(
        exportData,
        exportColumns,
        format,
        exportOptions.fileName,
      );
      toast.success(t("common.exported", "Exported"));
    } catch {
      toast.error(t("dataTable.exportFailed", "Export failed"));
    } finally {
      setIsExporting(false);
    }
  };

  // --- Render --------------------------------------------------------------
  const showToolbar =
    !!toolbar ||
    !!savedViews ||
    !!exportOptions ||
    (enableColumnVisibility && columns.some((c) => c.hideable !== false)) ||
    (selectionEnabled && selectedIds.length > 0);

  const colSpan =
    visibleColumns.length +
    (selectionEnabled ? 1 : 0) +
    (expansionEnabled ? 1 : 0);
  const skeletonCount = skeletonRows ?? Math.min(pageSize || 10, 10);
  const isEmpty = !isLoading && pageRows.length === 0;

  const headerCheckboxRef = (el: HTMLInputElement | null) => {
    if (el) el.indeterminate = pageSelectedCount > 0 && !allPageSelected;
  };

  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = isServerPaginated
    ? Math.min(from + pageRows.length - 1, totalItems)
    : Math.min(page * pageSize, totalItems);

  return (
    <div
      className={cn(
        // `relative` keeps absolutely-positioned descendants (e.g. the sr-only
        // caption) inside the card. Without it they are positioned against the
        // viewport and, when the table starts below the fold, stretch the
        // document and add a second, page-level scrollbar.
        "relative bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] overflow-hidden shadow-sm",
        className,
      )}
    >
      {showToolbar && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 border-b border-[hsl(var(--border))]">
          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
            {selectionEnabled && selectedIds.length > 0 ? (
              <>
                <span className="text-sm font-medium text-[hsl(var(--foreground))]">
                  {t("dataTable.selectedCount", {
                    count: selectedIds.length,
                    defaultValue: "{{count}} selected",
                  })}
                </span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-sm text-[hsl(var(--primary))] hover:underline"
                >
                  {t("dataTable.clearSelection", "Clear selection")}
                </button>
                {bulkActions?.({ selectedRows, selectedIds, clearSelection })}
              </>
            ) : (
              toolbar
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {savedViews && (
              <SavedViewsMenu
                views={views}
                activeViewId={activeViewId}
                onApply={applyView}
                onSave={(name) => {
                  if (saveView(name, currentViewState))
                    toast.success(t("dataTable.viewSaved", "View saved"));
                }}
                onDelete={deleteView}
              />
            )}
            {enableColumnVisibility && (
              <ColumnVisibilityMenu
                columns={columns}
                visibility={visibility}
                onChange={setVisibility}
                onReset={() => setVisibility(defaultVisibility)}
              />
            )}
            {exportOptions && (
              <ExportMenu
                formats={exportOptions.formats ?? DEFAULT_EXPORT_FORMATS}
                selectedCount={selectedRows.length}
                isExporting={isExporting}
                onExport={handleExport}
              />
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full" aria-busy={isLoading || isFetching}>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)]">
              {selectionEnabled && (
                <th className="w-10 px-4 py-3 text-start">
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    className="w-4 h-4 align-middle cursor-pointer accent-[hsl(var(--primary))]"
                    aria-label={t(
                      "dataTable.selectPage",
                      "Select all rows on this page",
                    )}
                    checked={allPageSelected}
                    disabled={isLoading || selectablePageEntries.length === 0}
                    onChange={togglePage}
                  />
                </th>
              )}
              {visibleColumns.map((column) => {
                const sortedHere = sorting?.id === column.id ? sorting : null;
                const ariaSort = sortedHere
                  ? sortedHere.desc
                    ? "descending"
                    : "ascending"
                  : column.sortable
                    ? "none"
                    : undefined;
                const label = (
                  <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                    {column.header}
                  </span>
                );
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={ariaSort}
                    style={column.width ? { width: column.width } : undefined}
                    className={cn(
                      "px-4 py-3 whitespace-nowrap",
                      alignClass[column.align ?? "start"],
                      column.headerClassName,
                    )}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSorting(nextSorting(sorting, column.id));
                          if (!controlledPagination) setLocalPage(1);
                        }}
                        className="group inline-flex items-center gap-1 rounded hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary)/0.4)]"
                      >
                        {label}
                        {sortedHere ? (
                          sortedHere.desc ? (
                            <ArrowDown className="w-3.5 h-3.5 text-[hsl(var(--primary))]" />
                          ) : (
                            <ArrowUp className="w-3.5 h-3.5 text-[hsl(var(--primary))]" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] opacity-40 group-hover:opacity-100" />
                        )}
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                );
              })}
              {expansionEnabled && (
                <th className="w-10 px-4 py-3">
                  <span className="sr-only">
                    {t("dataTable.expandRow", "Show details")}
                  </span>
                </th>
              )}
            </tr>
          </thead>

          <tbody
            className={cn(
              "divide-y divide-[hsl(var(--border))] transition-opacity",
              isFetching && !isLoading && "opacity-60",
            )}
          >
            {isLoading ? (
              Array.from({ length: skeletonCount }).map((_, r) => (
                <tr key={`skeleton-${r}`} aria-hidden="true">
                  {selectionEnabled && (
                    <td className="px-4 py-4">
                      <div className="w-4 h-4 rounded bg-[hsl(var(--muted))] animate-pulse" />
                    </td>
                  )}
                  {visibleColumns.map((column, c) => (
                    <td key={column.id} className="px-4 py-4">
                      <div
                        className="h-4 rounded bg-[hsl(var(--muted))] animate-pulse"
                        // Vary widths so the skeleton doesn't look like a grid of bars.
                        style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%` }}
                      />
                    </td>
                  ))}
                  {expansionEnabled && <td className="w-10 px-4 py-4" />}
                </tr>
              ))
            ) : isEmpty ? (
              <tr>
                <td colSpan={colSpan} className="p-12">
                  <div className="flex flex-col items-center text-center gap-2">
                    <div className="p-3 rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]">
                      {emptyState?.icon ?? <Inbox className="w-6 h-6" />}
                    </div>
                    <p className="text-[hsl(var(--foreground))] font-medium">
                      {emptyState?.title ??
                        t("dataTable.emptyTitle", "No records found")}
                    </p>
                    {emptyState?.description && (
                      <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-md">
                        {emptyState.description}
                      </p>
                    )}
                    {emptyState?.action && (
                      <div className="mt-2">{emptyState.action}</div>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((row, r) => {
                const id = rowIds[r];
                const selected = selectedSet.has(id);
                const selectable = selectionEnabled && canSelect(row);
                const expandable = canExpand(row);
                const expanded = expandable && expandedSet.has(id);
                // Row click navigates when onRowClick is set, otherwise it toggles the detail row.
                const activate = onRowClick
                  ? () => onRowClick(row)
                  : expandable
                    ? () => toggleExpanded(id)
                    : undefined;
                return (
                  <React.Fragment key={id}>
                    <tr
                      aria-selected={selectionEnabled ? selected : undefined}
                      aria-expanded={expandable ? expanded : undefined}
                      tabIndex={activate ? 0 : undefined}
                      onClick={activate}
                      onKeyDown={
                        activate
                          ? (e) => {
                              if (
                                e.key === "Enter" &&
                                e.target === e.currentTarget
                              )
                                activate();
                            }
                          : undefined
                      }
                      className={cn(
                        "transition-colors hover:bg-[hsl(var(--muted)/0.5)]",
                        activate &&
                          "cursor-pointer focus-visible:outline-none focus-visible:bg-[hsl(var(--muted)/0.5)]",
                        selected && "bg-[hsl(var(--primary)/0.06)]",
                        rowClassName?.(row),
                      )}
                    >
                      {selectionEnabled && (
                        <td
                          className="w-10 px-4 py-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="w-4 h-4 align-middle cursor-pointer accent-[hsl(var(--primary))] disabled:cursor-not-allowed"
                            aria-label={t("dataTable.selectRow", "Select row")}
                            checked={selected}
                            disabled={!selectable}
                            onChange={() => toggleRow(id, row)}
                          />
                        </td>
                      )}
                      {visibleColumns.map((column) => (
                        <td
                          key={column.id}
                          className={cn(
                            "px-4 py-4 text-sm text-[hsl(var(--foreground))]",
                            alignClass[column.align ?? "start"],
                            column.className,
                          )}
                        >
                          {column.cell
                            ? column.cell(row, (page - 1) * pageSize + r)
                            : formatCell(column.accessor?.(row))}
                        </td>
                      ))}
                      {expansionEnabled && (
                        <td
                          className="w-10 px-4 py-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {expandable && (
                            <button
                              type="button"
                              aria-expanded={expanded}
                              aria-label={t(
                                "dataTable.expandRow",
                                "Show details",
                              )}
                              onClick={() => toggleExpanded(id)}
                              className="p-1 rounded-md text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary)/0.4)]"
                            >
                              <ChevronDown
                                className={cn(
                                  "w-4 h-4 transition-transform",
                                  expanded && "rotate-180",
                                )}
                              />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                    {expanded && (
                      <tr className="bg-[hsl(var(--muted)/0.2)]">
                        <td colSpan={colSpan} className="px-4 pb-4 pt-2">
                          {renderExpandedRow!(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {paginationEnabled && !isLoading && totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[hsl(var(--border))]">
          <div className="flex items-center gap-4 text-sm text-[hsl(var(--muted-foreground))]">
            <span>
              {t("dataTable.showingRange", {
                from,
                to,
                total: totalItems,
                defaultValue: "Showing {{from}}–{{to}} of {{total}}",
              })}
            </span>
            {canChangePageSize && sizeOptions && sizeOptions.length > 0 && (
              <label className="flex items-center gap-2">
                <span>{t("dataTable.rowsPerPage", "Rows per page")}</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="px-2 py-1 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-md text-sm text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)]"
                >
                  {Array.from(new Set([...sizeOptions, pageSize]))
                    .sort((a, b) => a - b)
                    .map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          <AppPagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

function formatCell(value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") return "-";
  if (value instanceof Date) return value.toLocaleString();
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default DataTable;
