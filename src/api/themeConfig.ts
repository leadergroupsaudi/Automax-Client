import client from "./client";
import type { ApiResponse } from "../types";

// Brand theme, stored as a public config in the "settings" module (name
// "theme"). GET /settings returns every public "settings" config under
// `modules`, so the app reads it from settings.modules.theme, before login
// too. One palette per colour mode; every value is a #RRGGBB hex:
//   {
//     "light": {
//       "primary_color": "#2E6A50", "secondary_color": "#BDD3BF",
//       "accent_color": "#3C7B60", "sidebar_color": "#1F4F39",
//       "background_color": "#F5F7F6", "card_color": "#FFFFFF",
//       "text_color": "#1E2622"
//     },
//     "dark": { ...same keys }
//   }
// Text colours drawn on top of the brand colours are picked automatically for
// contrast. Older rows held one flat palette; it is read as the light one.
export interface ThemePalette {
  /** Buttons, links and focus rings. */
  primary_color: string;
  /** Soft surfaces: secondary buttons, light badges and chips. */
  secondary_color: string;
  /** Active menu item and highlights. */
  accent_color: string;
  /** Sidebar background. */
  sidebar_color: string;
  /** Page background. */
  background_color: string;
  /** Cards, dialogs and menus. */
  card_color: string;
  /** Main text; borders and muted text are derived from it. */
  text_color: string;
}

export type ThemeMode = "light" | "dark";

export const THEME_MODES: ThemeMode[] = ["light", "dark"];

export type ThemeConfig = Record<ThemeMode, ThemePalette>;

export interface ThemeConfigRow {
  id: string;
  version: number;
  value: unknown;
}

// Public "settings" configs are returned by GET /settings as modules.<name>.
// GET /settings returns public configs of module "settings" as modules.<name>.
const MODULE = "settings";
/** Key of the theme in settings.modules. */
export const THEME_CONFIG_NAME = "theme";
const NAME = THEME_CONFIG_NAME;

/** Admin read of the row, used by the settings form. */
export const THEME_CONFIG_ADMIN_QUERY_KEY = ["configs", MODULE, NAME, "admin"];

export const THEME_PALETTE_KEYS: (keyof ThemePalette)[] = [
  "primary_color",
  "secondary_color",
  "accent_color",
  "sidebar_color",
  "background_color",
  "card_color",
  "text_color",
];

/**
 * The built-in theme: the existing brand colours (primary #2563EB, secondary
 * #7C3AED, accent #059669) with the index.css surfaces. The "Default" palette,
 * offered in the admin form until a theme is saved.
 */
export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  light: {
    primary_color: "#2563EB",
    secondary_color: "#7C3AED",
    accent_color: "#059669",
    sidebar_color: "#0F172A",
    background_color: "#F1F5F9",
    card_color: "#FFFFFF",
    text_color: "#0F172A",
  },
  dark: {
    primary_color: "#2563EB",
    secondary_color: "#7C3AED",
    accent_color: "#059669",
    sidebar_color: "#0C1322",
    background_color: "#0F1729",
    card_color: "#1E293B",
    text_color: "#F8FAFC",
  },
};

const HEX = /^#[0-9a-f]{6}$/i;

export const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && HEX.test(value.trim());

/** One palette; missing colours use `defaults`. Null if nothing usable. */
const parsePalette = (
  value: unknown,
  defaults: ThemePalette,
): ThemePalette | null => {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!THEME_PALETTE_KEYS.some((key) => isHexColor(v[key]))) return null;
  const palette = { ...defaults };
  for (const key of THEME_PALETTE_KEYS) {
    const colour = v[key];
    if (isHexColor(colour)) palette[key] = colour.trim().toUpperCase();
  }
  // Themes saved before the sidebar had its own colour used the primary.
  if (!isHexColor(v.sidebar_color) && isHexColor(v.primary_color))
    palette.sidebar_color = palette.primary_color;
  return palette;
};

/**
 * Reads a stored theme; invalid or missing colours fall back to the default
 * palettes. A flat (older) palette is read as the light one. Returns null when
 * nothing usable is stored.
 */
export const parseThemeConfig = (value: unknown): ThemeConfig | null => {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const light = parsePalette(v.light, DEFAULT_THEME_CONFIG.light);
  const dark = parsePalette(v.dark, DEFAULT_THEME_CONFIG.dark);
  if (light || dark)
    return {
      light: light ?? DEFAULT_THEME_CONFIG.light,
      dark: dark ?? DEFAULT_THEME_CONFIG.dark,
    };
  const flat = parsePalette(v, DEFAULT_THEME_CONFIG.light);
  return flat ? { light: flat, dark: DEFAULT_THEME_CONFIG.dark } : null;
};

const isNotFound = (err: unknown) =>
  (err as { response?: { status?: number } })?.response?.status === 404;

// Admin read; null when the row doesn't exist yet.
const fetchRow = async (): Promise<ThemeConfigRow | null> => {
  try {
    const response = await client.get<ApiResponse<ThemeConfigRow>>(
      `/admin/configs/${MODULE}/${NAME}`,
    );
    return response.data.data ?? null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
};

// When a write answers without the row, read it back.
const requireRow = async (): Promise<ThemeConfigRow> => {
  const row = await fetchRow();
  if (!row) throw new Error("Theme config was not saved");
  return row;
};

const createRow = async (value: ThemeConfig): Promise<ThemeConfigRow> => {
  const response = await client.post<ApiResponse<ThemeConfigRow>>(
    // Plain configs are created on POST /admin/configs; module and name go in the body.
    `/admin/configs`,
    {
      module: MODULE,
      name: NAME,
      value,
      value_type: "json",
      visibility: "public",
      description: "Brand theme (primary, secondary and accent colours)",
    },
  );
  return response.data.data ?? requireRow();
};

const updateRow = async (
  row: ThemeConfigRow,
  value: ThemeConfig,
): Promise<ThemeConfigRow> => {
  // version: the server answers 409 if someone else saved in the meantime.
  const response = await client.put<ApiResponse<ThemeConfigRow>>(
    `/admin/configs/${row.id}`,
    { value, version: row.version },
  );
  return response.data.data ?? requireRow();
};

export const themeConfigApi = {
  /** The admin row, or null when no theme is saved yet. */
  getRow: fetchRow,

  /** Updates the row, or creates it on the first save. */
  save: async (
    existing: ThemeConfigRow | null,
    value: ThemeConfig,
  ): Promise<ThemeConfigRow> => {
    if (existing?.id) return updateRow(existing, value);
    try {
      return await createRow(value);
    } catch (err) {
      // Created elsewhere since the form loaded: update that row instead.
      const row = await fetchRow().catch(() => null);
      if (row) return updateRow(row, value);
      throw err;
    }
  },
};
