import { create } from "zustand";

/**
 * Appearance preference. "system" follows the device's light/dark setting
 * and updates live when it changes. Stored in localStorage under "theme"
 * (older builds stored "light" / "dark" there, which still read correctly).
 */
export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "theme";
const darkQuery =
  typeof window !== "undefined"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

const readPreference = (): ThemePreference => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Storage blocked: fall back to the device setting.
  }
  return "system";
};

const resolve = (
  preference: ThemePreference,
  systemDark: boolean,
): ResolvedTheme =>
  preference === "system" ? (systemDark ? "dark" : "light") : preference;

const applyToDocument = (theme: ResolvedTheme) => {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
};

interface ThemeState {
  preference: ThemePreference;
  systemDark: boolean;
  setPreference: (preference: ThemePreference) => void;
}

/** One app-wide theme state, so every toggle and screen stays in sync. */
export const useThemeStore = create<ThemeState>((set) => ({
  preference: readPreference(),
  systemDark: darkQuery?.matches ?? false,
  setPreference: (preference) => {
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage blocked: the choice still applies for this session.
    }
    set({ preference });
  },
}));

/** Resolved light/dark for the current preference (readable outside React). */
export const getResolvedTheme = (): ResolvedTheme => {
  const { preference, systemDark } = useThemeStore.getState();
  return resolve(preference, systemDark);
};

// Apply once at startup (before React renders) and on every change.
if (typeof document !== "undefined") {
  applyToDocument(getResolvedTheme());
  const unsubscribe = useThemeStore.subscribe(() =>
    applyToDocument(getResolvedTheme()),
  );
  const onSystemChange = (e: MediaQueryListEvent) =>
    useThemeStore.setState({ systemDark: e.matches });
  darkQuery?.addEventListener("change", onSystemChange);
  // Dev only: drop the listeners when this module hot-reloads.
  import.meta.hot?.dispose(() => {
    unsubscribe();
    darkQuery?.removeEventListener("change", onSystemChange);
  });
}

export function useTheme() {
  const preference = useThemeStore((s) => s.preference);
  const systemDark = useThemeStore((s) => s.systemDark);
  const setPreference = useThemeStore((s) => s.setPreference);
  const theme = resolve(preference, systemDark);

  return {
    /** Resolved theme actually shown: "light" or "dark". */
    theme,
    /** What the user chose: "light", "dark" or "system". */
    preference,
    setPreference,
    /** Pick light or dark explicitly (used by the header toggle). */
    setTheme: (next: ResolvedTheme) => setPreference(next),
  };
}
