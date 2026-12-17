import { useCallback, useEffect, useState } from "react";
import type { DataTableSavedView, DataTableViewState } from "./types";

const MAX_VIEWS = 20;

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isSavedView(v: unknown): v is DataTableSavedView {
  if (!v || typeof v !== "object") return false;
  const view = v as Partial<DataTableSavedView>;
  return (
    typeof view.id === "string" &&
    typeof view.name === "string" &&
    typeof view.createdAt === "string" &&
    !!view.state &&
    typeof view.state === "object" &&
    !!view.state.columnVisibility &&
    typeof view.state.columnVisibility === "object"
  );
}

function read<F>(storageKey: string): DataTableSavedView<F>[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed.filter(isSavedView) as DataTableSavedView<F>[])
      : [];
  } catch {
    return [];
  }
}

function write<F>(storageKey: string, views: DataTableSavedView<F>[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(views));
  } catch {
    /* localStorage unavailable or full — views simply won't persist */
  }
}

/**
 * Saved table views (sorting, visible columns, page size and optional filters),
 * persisted per table in localStorage. No backend dependency.
 */
export function useDataTableViews<F = unknown>(storageKey: string) {
  const [views, setViews] = useState<DataTableSavedView<F>[]>(() =>
    read<F>(storageKey),
  );

  // Re-read when the table switches storage key (e.g. the same page component
  // reused for two routes).
  const [loadedKey, setLoadedKey] = useState(storageKey);
  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setViews(read<F>(storageKey));
  }

  // Keep other tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) setViews(read<F>(storageKey));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey]);

  const saveView = useCallback(
    (
      name: string,
      state: DataTableViewState<F>,
    ): DataTableSavedView<F> | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const view: DataTableSavedView<F> = {
        id: generateId(),
        name: trimmed,
        state,
        createdAt: new Date().toISOString(),
      };
      setViews((prev) => {
        // Saving under an existing name overwrites that view.
        const next = [...prev.filter((v) => v.name !== trimmed), view].slice(
          -MAX_VIEWS,
        );
        write(storageKey, next);
        return next;
      });
      return view;
    },
    [storageKey],
  );

  const deleteView = useCallback(
    (id: string) => {
      setViews((prev) => {
        const next = prev.filter((v) => v.id !== id);
        write(storageKey, next);
        return next;
      });
    },
    [storageKey],
  );

  return { views, saveView, deleteView };
}
