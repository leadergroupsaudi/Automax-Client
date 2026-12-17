import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Eye,
  FileText,
  Home,
  Loader2,
  Moon,
  Palette,
  RotateCcw,
  Settings as SettingsIcon,
  Sun,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui";
import {
  DEFAULT_THEME_CONFIG,
  THEME_CONFIG_ADMIN_QUERY_KEY,
  THEME_CONFIG_NAME,
  THEME_MODES,
  THEME_PALETTE_KEYS,
  isHexColor,
  parseThemeConfig,
  themeConfigApi,
  type ThemeConfig,
  type ThemeMode,
  type ThemePalette,
} from "@/api/themeConfig";
import { useSettings } from "@/contexts/SettingsContext";
import type { Settings } from "@/types";

const SETTINGS_QUERY_KEY = ["settings"];
import { mix, readableTextOn } from "@/utils/color";

type Key = keyof ThemePalette;

const MODE_LABELS: Record<
  ThemeMode,
  { icon: typeof Sun; label: [string, string] }
> = {
  light: { icon: Sun, label: ["settings.theme.mode.light", "Light mode"] },
  dark: { icon: Moon, label: ["settings.theme.mode.dark", "Dark mode"] },
};

/** Preset swatches: the brand colours. */
const SWATCH_KEYS: Key[] = [
  "primary_color",
  "secondary_color",
  "accent_color",
  "sidebar_color",
];

/** Label and where each colour is used: [i18n key, English fallback]. */
const FIELDS: Record<Key, { label: [string, string]; hint: [string, string] }> =
  {
    primary_color: {
      label: ["settings.theme.primary", "Primary"],
      hint: [
        "settings.theme.primaryHint",
        "Buttons, links and active menu item",
      ],
    },
    secondary_color: {
      label: ["settings.theme.secondary", "Secondary"],
      hint: ["settings.theme.secondaryHint", "Secondary buttons and badges"],
    },
    accent_color: {
      label: ["settings.theme.accent", "Accent"],
      hint: [
        "settings.theme.accentHint",
        "Active menu item gradient and highlights",
      ],
    },
    sidebar_color: {
      label: ["settings.theme.sidebar", "Sidebar"],
      hint: ["settings.theme.sidebarHint", "Sidebar background"],
    },
    background_color: {
      label: ["settings.theme.background", "Background"],
      hint: ["settings.theme.backgroundHint", "Page background"],
    },
    card_color: {
      label: ["settings.theme.card", "Card"],
      hint: ["settings.theme.cardHint", "Cards, dialogs and menus"],
    },
    text_color: {
      label: ["settings.theme.text", "Text"],
      hint: ["settings.theme.textHint", "Main text; borders follow it"],
    },
  };

const GROUPS: {
  id: string;
  label: [string, string];
  hint?: [string, string];
  keys: Key[];
}[] = [
  {
    id: "brand",
    label: ["settings.theme.groups.brand", "Brand"],
    keys: ["primary_color", "secondary_color", "accent_color", "sidebar_color"],
  },
  {
    id: "pages",
    label: ["settings.theme.groups.pages", "Pages"],
    keys: ["background_color", "card_color", "text_color"],
  },
];

const PRESETS: { id: string; label: [string, string]; theme: ThemeConfig }[] = [
  {
    id: "default",
    label: ["settings.theme.presets.default", "Default"],
    theme: DEFAULT_THEME_CONFIG,
  },
  {
    id: "forest",
    label: ["settings.theme.presets.forest", "Forest"],
    theme: {
      light: {
        primary_color: "#2E6A50",
        secondary_color: "#BDD3BF",
        accent_color: "#3C7B60",
        sidebar_color: "#1F4F39",
        background_color: "#F5F7F6",
        card_color: "#FFFFFF",
        text_color: "#1E2622",
      },
      dark: {
        primary_color: "#4FA37D",
        secondary_color: "#2A3D33",
        accent_color: "#3C7B60",
        sidebar_color: "#11241B",
        background_color: "#0E1512",
        card_color: "#17201B",
        text_color: "#E4EBE7",
      },
    },
  },
  {
    id: "navy",
    label: ["settings.theme.presets.navy", "Navy"],
    theme: {
      light: {
        primary_color: "#2F5C9E",
        secondary_color: "#CFDDF3",
        accent_color: "#3D6FB8",
        sidebar_color: "#1B2A4A",
        background_color: "#F4F6FA",
        card_color: "#FFFFFF",
        text_color: "#1F2430",
      },
      dark: {
        primary_color: "#5B8DEF",
        secondary_color: "#24324D",
        accent_color: "#3D6FB8",
        sidebar_color: "#0F1A30",
        background_color: "#0C1220",
        card_color: "#151D2E",
        text_color: "#E3E8F2",
      },
    },
  },
  {
    id: "charcoal",
    label: ["settings.theme.presets.charcoal", "Charcoal"],
    theme: {
      light: {
        primary_color: "#2F80ED",
        secondary_color: "#DDE1E6",
        accent_color: "#474D55",
        sidebar_color: "#24272B",
        background_color: "#F5F5F5",
        card_color: "#FFFFFF",
        text_color: "#202124",
      },
      dark: {
        primary_color: "#4C93F5",
        secondary_color: "#2E3237",
        accent_color: "#474D55",
        sidebar_color: "#141619",
        background_color: "#101113",
        card_color: "#1A1C1F",
        text_color: "#E8EAED",
      },
    },
  },
  {
    id: "burgundy",
    label: ["settings.theme.presets.burgundy", "Burgundy"],
    theme: {
      light: {
        primary_color: "#8C2F3E",
        secondary_color: "#EDD3D7",
        accent_color: "#7A3440",
        sidebar_color: "#4A1C24",
        background_color: "#F8F5F5",
        card_color: "#FFFFFF",
        text_color: "#2A1F21",
      },
      dark: {
        primary_color: "#C25467",
        secondary_color: "#3D2328",
        accent_color: "#7A3440",
        sidebar_color: "#2A0F15",
        background_color: "#140D0F",
        card_color: "#1F1518",
        text_color: "#F0E6E8",
      },
    },
  },
];

const sameTheme = (a: ThemeConfig, b: ThemeConfig) =>
  THEME_MODES.every((mode) =>
    THEME_PALETTE_KEYS.every(
      (key) => a[mode][key].toUpperCase() === b[mode][key].toUpperCase(),
    ),
  );

/** Brand theme (config theme/theme_config), with a live preview. */
export function ThemeConfigCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { settings, isLoading: settingsLoading } = useSettings();
  const row = useQuery({
    queryKey: THEME_CONFIG_ADMIN_QUERY_KEY,
    queryFn: themeConfigApi.getRow,
    refetchOnWindowFocus: false,
  });
  const isLoading = settingsLoading || row.isLoading;

  const stored = useMemo(
    () => parseThemeConfig(row.data?.value),
    [row.data?.value],
  );
  // Until a theme is saved the form starts from the legacy settings colours,
  // or the default palette when those are not set either.
  const saved = useMemo(
    () =>
      stored ??
      parseThemeConfig({
        primary_color: settings?.primary_color,
        secondary_color: settings?.secondary_color,
        accent_color: settings?.accent_color,
      }) ??
      DEFAULT_THEME_CONFIG,
    [
      stored,
      settings?.primary_color,
      settings?.secondary_color,
      settings?.accent_color,
    ],
  );
  const [draft, setDraft] = useState<ThemeConfig>(saved);
  // Which palette is being edited; starts on the mode the app is in.
  const [mode, setMode] = useState<ThemeMode>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  // Reset the form when the saved theme changes (load, save).
  const [shownSaved, setShownSaved] = useState(saved);
  if (shownSaved !== saved && !sameTheme(shownSaved, saved)) {
    setShownSaved(saved);
    setDraft(saved);
  }

  const invalidIn = (m: ThemeMode) =>
    THEME_PALETTE_KEYS.some((key) => !isHexColor(draft[m][key]));
  const allValid = THEME_MODES.every((m) => !invalidIn(m));
  // The preview uses the last valid colour while a hex is being typed.
  const shown = useMemo(() => {
    const out: ThemeConfig = {
      light: { ...saved.light },
      dark: { ...saved.dark },
    };
    for (const m of THEME_MODES)
      for (const key of THEME_PALETTE_KEYS)
        if (isHexColor(draft[m][key]))
          out[m][key] = draft[m][key].trim().toUpperCase();
    return out;
  }, [draft, saved]);

  // Without the row a save could not tell create from update.
  const loadFailed = row.isError;
  const notSaved = !isLoading && !loadFailed && !stored;
  const dirty = notSaved || !sameTheme(draft, saved);
  const isDefault = sameTheme(draft, DEFAULT_THEME_CONFIG);

  const save = useMutation({
    mutationFn: () => themeConfigApi.save(row.data ?? null, { ...shown }),
    onSuccess: (saved) => {
      queryClient.setQueryData(THEME_CONFIG_ADMIN_QUERY_KEY, saved);
      // SettingsContext reads settings.modules.theme: put the saved value
      // there so the app picks up the theme at once, then refetch.
      queryClient.setQueryData<{ data?: Settings } | undefined>(
        SETTINGS_QUERY_KEY,
        (old) =>
          old?.data
            ? {
                ...old,
                data: {
                  ...old.data,
                  modules: {
                    ...old.data.modules,
                    [THEME_CONFIG_NAME]: saved.value,
                  },
                },
              }
            : old,
      );
      void queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY });
      toast.success(t("settings.theme.saved", "Theme saved."));
    },
    onError: (error: {
      response?: { status?: number; data?: { error?: string } };
    }) => {
      if (error?.response?.status === 409) {
        // Saved by someone else meanwhile: load theirs (resets the form).
        void queryClient.invalidateQueries({
          queryKey: THEME_CONFIG_ADMIN_QUERY_KEY,
        });
        toast.error(
          t(
            "settings.theme.conflict",
            "Someone else changed the theme. Their colours are loaded; make your changes again.",
          ),
        );
        return;
      }
      toast.error(
        error?.response?.data?.error ||
          t("settings.saveFailed", "Failed to update settings"),
      );
    },
  });

  const setColour = (key: Key, value: string) =>
    setDraft((prev) => ({ ...prev, [mode]: { ...prev[mode], [key]: value } }));
  const busy = isLoading || save.isPending;

  const status = notSaved
    ? {
        text: t("settings.theme.status.notSaved", "Not saved yet"),
        className:
          "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
      }
    : dirty
      ? {
          text: t("settings.theme.status.unsaved", "Unsaved changes"),
          className:
            "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
        }
      : null;

  return (
    <div className="bg-[hsl(var(--card))] rounded-xl shadow-sm border border-[hsl(var(--border))]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 p-6 border-b border-[hsl(var(--border))]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-[hsl(var(--foreground))]">
              {t("settings.theme.title", "Brand theme")}
            </h2>
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              {t(
                "settings.theme.description",
                "Brand and page colours for light and dark mode.",
              )}
            </p>
          </div>
        </div>
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]" />
        ) : (
          status && (
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded-full ${status.className}`}
            >
              {status.text}
            </span>
          )
        )}
      </div>

      <div className="p-6 space-y-6">
        {/* Palettes and colour mode */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[hsl(var(--foreground))] mb-2">
              {t("settings.theme.presets.title", "Start from a palette")}
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => {
                const active = sameTheme(draft, preset.theme);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busy}
                    aria-pressed={active}
                    onClick={() => setDraft(preset.theme)}
                    className={`flex items-center gap-2 ps-1.5 pe-3 py-1.5 rounded-lg border text-sm transition-colors disabled:opacity-60 ${
                      active
                        ? "border-primary bg-primary/5 text-[hsl(var(--foreground))]"
                        : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]"
                    }`}
                  >
                    <span className="flex -space-x-1.5 rtl:space-x-reverse">
                      {SWATCH_KEYS.map((key) => (
                        <span
                          key={key}
                          className="w-4 h-4 rounded-full ring-2 ring-[hsl(var(--card))]"
                          style={{ backgroundColor: preset.theme[mode][key] }}
                        />
                      ))}
                    </span>
                    {t(...preset.label)}
                  </button>
                );
              })}
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={t("settings.theme.mode.title", "Colour mode")}
            className="inline-flex shrink-0 p-1 rounded-lg bg-[hsl(var(--muted))]"
          >
            {THEME_MODES.map((m) => {
              const { icon: Icon, label } = MODE_LABELS[m];
              const active = m === mode;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMode(m)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] shadow-sm"
                      : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t(...label)}
                  {invalidIn(m) && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--destructive))]"
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] gap-6 items-start">
          {/* Colours */}
          <div className="space-y-6 min-w-0">
            {GROUPS.map((group) => (
              <fieldset key={group.id} className="min-w-0">
                <legend className="flex items-baseline gap-2 text-sm font-semibold text-[hsl(var(--foreground))] mb-3">
                  {t(...group.label)}
                  {group.hint && (
                    <span className="text-xs font-normal text-[hsl(var(--muted-foreground))]">
                      {t(...group.hint)}
                    </span>
                  )}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.keys.map((key) => {
                    const label = t(...FIELDS[key].label);
                    const valid = isHexColor(draft[mode][key]);
                    const changed =
                      valid &&
                      draft[mode][key].toUpperCase() !== saved[mode][key];
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] min-w-0"
                      >
                        <div className="flex items-center gap-3">
                          <label
                            className="relative w-11 h-11 shrink-0 rounded-md cursor-pointer ring-1 ring-black/10 dark:ring-white/15 overflow-hidden"
                            style={{ backgroundColor: shown[mode][key] }}
                          >
                            <input
                              type="color"
                              aria-label={label}
                              value={shown[mode][key]}
                              disabled={busy}
                              onChange={(e) =>
                                setColour(key, e.target.value.toUpperCase())
                              }
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                            />
                          </label>
                          <div className="min-w-0 flex-1">
                            <label
                              htmlFor={`theme-${mode}-${key}`}
                              className="flex items-center gap-1.5 text-sm font-medium text-[hsl(var(--foreground))] truncate"
                            >
                              {label}
                              {changed && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                                  aria-hidden
                                />
                              )}
                            </label>
                            <input
                              id={`theme-${mode}-${key}`}
                              type="text"
                              value={draft[mode][key]}
                              disabled={busy}
                              maxLength={7}
                              spellCheck={false}
                              aria-invalid={!valid}
                              onChange={(e) => setColour(key, e.target.value)}
                              className={`mt-0.5 w-full bg-transparent font-mono text-sm uppercase text-[hsl(var(--foreground))] outline-none border-b ${
                                valid
                                  ? "border-transparent focus:border-primary"
                                  : "border-[hsl(var(--destructive))]"
                              }`}
                            />
                          </div>
                        </div>
                        <p
                          className={`mt-2 text-xs ${
                            valid
                              ? "text-[hsl(var(--muted-foreground))]"
                              : "text-[hsl(var(--destructive))]"
                          }`}
                        >
                          {valid
                            ? t(...FIELDS[key].hint)
                            : t(
                                "settings.theme.invalid",
                                "Enter a colour as #RRGGBB",
                              )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          {/* Preview, level with the first group */}
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-[hsl(var(--foreground))] mb-3">
              <Eye className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              {t("settings.theme.preview", "Preview")}
            </p>
            <div className="flex h-56">
              <ThemePreview palette={shown[mode]} />
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted))]/40 rounded-b-xl">
        <p className="text-xs text-[hsl(var(--muted-foreground))]">
          {loadFailed
            ? t(
                "settings.theme.loadFailed",
                "Couldn't load the saved theme. Reload the page to try again.",
              )
            : notSaved
              ? t(
                  "settings.theme.notSaved",
                  "No theme is saved yet. Save to apply these colours for everyone.",
                )
              : t(
                  "settings.theme.appliesToAll",
                  "Saved colours apply for every user.",
                )}
        </p>
        <div className="flex flex-wrap gap-2">
          {!isDefault && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setDraft(DEFAULT_THEME_CONFIG)}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              {t("settings.theme.resetDefault", "Reset to default")}
            </Button>
          )}
          {dirty && !notSaved && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setDraft(saved)}
            >
              {t("common.cancel")}
            </Button>
          )}
          <Button
            type="button"
            disabled={!dirty || !allValid || isLoading || loadFailed}
            isLoading={save.isPending}
            onClick={() => save.mutate()}
          >
            {t("settings.theme.save", "Save theme")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * A small app mock drawn from the draft colours (not the applied theme).
 */
function ThemePreview({ palette }: { palette: ThemePalette }) {
  const { t } = useTranslation();
  const {
    primary_color,
    secondary_color,
    accent_color,
    sidebar_color,
    background_color,
    card_color,
    text_color,
  } = palette;
  const mutedText = mix(text_color, card_color, 0.4);
  const border = mix(text_color, card_color, 0.88);
  const track = mix(text_color, background_color, 0.9);
  const sidebarText = readableTextOn(sidebar_color);
  // Active menu item: primary-to-accent gradient, as in the app sidebars.
  const activeText = readableTextOn(primary_color);
  const activeBg = `linear-gradient(to right, ${primary_color}, ${accent_color})`;
  const menuText = mix(sidebarText, sidebar_color, 0.1);
  const labelText = mix(sidebarText, sidebar_color, 0.25);
  const lines = mix(sidebarText, sidebar_color, 0.9);

  const item = (Icon: typeof Home, text: string, active = false) => {
    const style: CSSProperties = active
      ? { backgroundImage: activeBg, color: activeText }
      : { color: menuText };
    return (
      <div
        className="relative flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] font-medium"
        style={style}
      >
        {active && (
          <span
            className="absolute start-0 top-1/2 -translate-y-1/2 w-0.5 h-3.5 rounded-e-full"
            style={{ backgroundColor: activeText }}
          />
        )}
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{text}</span>
      </div>
    );
  };

  return (
    <div
      className="flex flex-1 rounded-lg overflow-hidden border border-[hsl(var(--border))] shadow-sm"
      aria-hidden
    >
      <div
        className="w-[42%] flex flex-col p-2 gap-1"
        style={{ backgroundColor: sidebar_color }}
      >
        <div
          className="flex items-center gap-1.5 px-1 pb-2 mb-1 border-b"
          style={{ borderColor: lines }}
        >
          <span
            className="w-4 h-4 rounded"
            style={{ backgroundColor: accent_color }}
          />
          <span
            className="text-[11px] font-bold truncate"
            style={{ color: sidebarText }}
          >
            Automax
          </span>
        </div>
        <p
          className="px-2 pt-1 text-[9px] font-semibold uppercase tracking-wider"
          style={{ color: labelText }}
        >
          {t("settings.theme.previewMenu", "Menu")}
        </p>
        {item(Home, t("settings.theme.previewDashboard", "Dashboard"), true)}
        {item(FileText, t("settings.theme.previewRequests", "Requests"))}
        {item(Users, t("settings.theme.previewUsers", "Users"))}
        {item(SettingsIcon, t("settings.theme.previewSettings", "Settings"))}
      </div>
      <div
        className="flex-1 p-3 min-w-0"
        style={{ backgroundColor: background_color }}
      >
        <div
          className="h-full rounded-md border p-3 flex flex-col gap-2.5"
          style={{ backgroundColor: card_color, borderColor: border }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-xs font-semibold truncate"
              style={{ color: text_color }}
            >
              {t("settings.theme.previewTitle", "Request #1042")}
            </span>
            <span
              className="text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0"
              style={{
                backgroundColor: secondary_color,
                color: readableTextOn(secondary_color),
              }}
            >
              {t("settings.theme.previewBadge", "Open")}
            </span>
          </div>
          <p className="text-[10px] leading-snug" style={{ color: mutedText }}>
            {t(
              "settings.theme.previewBody",
              "Assigned to the support team. Due in 2 days.",
            )}
          </p>
          <div>
            <div
              className="flex justify-between text-[10px] mb-1"
              style={{ color: mutedText }}
            >
              <span>{t("settings.theme.previewProgress", "Progress")}</span>
              <span>65%</span>
            </div>
            <div
              className="h-1.5 rounded-full"
              style={{ backgroundColor: track }}
            >
              <div
                className="h-full w-[65%] rounded-full"
                style={{ backgroundColor: accent_color }}
              />
            </div>
          </div>
          <div
            className="mt-auto pt-2 border-t flex justify-end gap-1.5"
            style={{ borderColor: border }}
          >
            <span
              className="text-[10px] font-medium px-2.5 py-1 rounded-md"
              style={{
                backgroundColor: secondary_color,
                color: readableTextOn(secondary_color),
              }}
            >
              {t("settings.theme.previewCancel", "Cancel")}
            </span>
            <span
              className="text-[10px] font-medium px-2.5 py-1 rounded-md"
              style={{
                backgroundColor: primary_color,
                color: readableTextOn(primary_color),
              }}
            >
              {t("settings.theme.previewButton", "Save")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
