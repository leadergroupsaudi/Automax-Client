import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  Check,
  Columns3,
  Download,
  FileSpreadsheet,
  FileText,
  Trash2,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { Button } from "../Button";
import type {
  ColumnVisibilityState,
  DataTableColumn,
  DataTableSavedView,
  ExportFormat,
} from "./types";
import { getColumnLabel, isColumnVisible } from "./utils";

const menuItemClass =
  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-start text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] disabled:opacity-50 disabled:pointer-events-none";

// ---------------------------------------------------------------------------
// Column visibility
// ---------------------------------------------------------------------------

interface ColumnVisibilityMenuProps<T> {
  columns: DataTableColumn<T>[];
  visibility: ColumnVisibilityState;
  onChange: (visibility: ColumnVisibilityState) => void;
  onReset: () => void;
}

export function ColumnVisibilityMenu<T>({
  columns,
  visibility,
  onChange,
  onReset,
}: ColumnVisibilityMenuProps<T>) {
  const { t } = useTranslation();
  const hideable = columns.filter((c) => c.hideable !== false);
  const visibleCount = columns.filter((c) =>
    isColumnVisible(c, visibility),
  ).length;

  if (hideable.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Columns3 className="w-4 h-4" />}
        >
          {t("common.columns", "Columns")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-1.5 gap-0">
        <div className="px-2 py-1.5 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
          {t("common.toggleColumnVisibility", "Toggle column visibility")}
        </div>
        <div className="max-h-72 overflow-y-auto">
          {hideable.map((column) => {
            const checked = isColumnVisible(column, visibility);
            // Never let the user hide the last visible column.
            const locked = checked && visibleCount <= 1;
            return (
              <label
                key={column.id}
                className={`${menuItemClass} cursor-pointer ${locked ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[hsl(var(--primary))]"
                  checked={checked}
                  disabled={locked}
                  onChange={(e) =>
                    onChange({ ...visibility, [column.id]: e.target.checked })
                  }
                />
                <span className="truncate">{getColumnLabel(column)}</span>
              </label>
            );
          })}
        </div>
        <div className="border-t border-[hsl(var(--border))] mt-1 pt-1">
          <button type="button" className={menuItemClass} onClick={onReset}>
            {t("common.resetToDefaults", "Reset to defaults")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// Saved views
// ---------------------------------------------------------------------------

interface SavedViewsMenuProps<F> {
  views: DataTableSavedView<F>[];
  activeViewId: string | null;
  onApply: (view: DataTableSavedView<F>) => void;
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
}

export function SavedViewsMenu<F>({
  views,
  activeViewId,
  onApply,
  onSave,
  onDelete,
}: SavedViewsMenuProps<F>) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const activeView = views.find((v) => v.id === activeViewId);

  const save = () => {
    if (!name.trim()) return;
    onSave(name);
    setName("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Bookmark className="w-4 h-4" />}
        >
          <span className="max-w-40 truncate">
            {activeView?.name ?? t("dataTable.views", "Views")}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1.5 gap-0">
        <div className="px-2 py-1.5 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
          {t("dataTable.savedViews", "Saved views")}
        </div>
        {views.length === 0 ? (
          <p className="px-2 py-2 text-sm text-[hsl(var(--muted-foreground))]">
            {t("dataTable.noSavedViews", "No saved views yet")}
          </p>
        ) : (
          <div className="max-h-60 overflow-y-auto">
            {views.map((view) => (
              <div key={view.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => {
                    onApply(view);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`w-4 h-4 shrink-0 ${view.id === activeViewId ? "text-[hsl(var(--primary))]" : "invisible"}`}
                  />
                  <span className="truncate">{view.name}</span>
                </button>
                <button
                  type="button"
                  aria-label={t("common.delete", "Delete")}
                  title={t("common.delete", "Delete")}
                  className="p-1.5 rounded-md text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] hover:bg-[hsl(var(--muted))] opacity-0 group-hover:opacity-100 focus:opacity-100"
                  onClick={async () => {
                    if (
                      await confirm(
                        t("dataTable.deleteViewConfirm", {
                          name: view.name,
                          defaultValue: 'Delete the view "{{name}}"?',
                        }),
                      )
                    ) {
                      onDelete(view.id);
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="border-t border-[hsl(var(--border))] mt-1 pt-2 px-1 pb-1 flex gap-2">
          <input
            type="text"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
            }}
            placeholder={t("dataTable.viewNamePlaceholder", "Name this view")}
            className="flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded-md bg-[hsl(var(--background))] border border-[hsl(var(--border))] text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--primary)/0.2)] focus:border-[hsl(var(--primary))]"
          />
          <Button size="xs" onClick={save} disabled={!name.trim()}>
            {t("common.save", "Save")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

interface ExportMenuProps {
  formats: ExportFormat[];
  selectedCount: number;
  isExporting: boolean;
  onExport: (format: ExportFormat) => void;
}

const FORMAT_META: Record<
  ExportFormat,
  { icon: typeof FileText; key: string; fallback: string }
> = {
  csv: { icon: FileText, key: "dataTable.exportCsv", fallback: "CSV (.csv)" },
  xlsx: {
    icon: FileSpreadsheet,
    key: "dataTable.exportXlsx",
    fallback: "Excel (.xlsx)",
  },
};

export function ExportMenu({
  formats,
  selectedCount,
  isExporting,
  onExport,
}: ExportMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const trigger = (
    <Button
      variant="outline"
      size="sm"
      isLoading={isExporting}
      leftIcon={!isExporting ? <Download className="w-4 h-4" /> : undefined}
      onClick={formats.length === 1 ? () => onExport(formats[0]) : undefined}
    >
      {isExporting
        ? t("common.exporting", "Exporting...")
        : selectedCount > 0
          ? t("dataTable.exportSelected", {
              count: selectedCount,
              defaultValue: "Export ({{count}})",
            })
          : t("common.export", "Export")}
    </Button>
  );

  if (formats.length === 1) return trigger;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={isExporting}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-48 p-1.5 gap-0">
        {formats.map((format) => {
          const { icon: Icon, key, fallback } = FORMAT_META[format];
          return (
            <button
              key={format}
              type="button"
              className={menuItemClass}
              onClick={() => {
                setOpen(false);
                onExport(format);
              }}
            >
              <Icon className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              {t(key, fallback)}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
