import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { settingsApi } from "../api/settings";
import type { Settings } from "../types";
import { hexToHSL } from "@/lib/utils";
import { publicUrl, resolveBrandingImage } from "../utils/publicUrl";
import { THEME_CONFIG_NAME, parseThemeConfig } from "../api/themeConfig";
import { applyThemeConfig } from "../utils/applyThemeConfig";
import { AppSplash } from "../components/common/AppSplash";
import { API_URL } from "../api/client";

// Last settings response, kept in localStorage so a page refresh shows the
// right theme and branding at once instead of waiting for the API. Settings
// are public branding (the login page shows them before sign-in). Keyed by
// API URL so deployments sharing an origin never read each other's copy.
const SETTINGS_CACHE_KEY = `automax.settings.v1:${API_URL}`;
const SETTINGS_STALE_TIME = 5 * 60 * 1000; // 5 minutes
// How long the splash takes to fade out (matches .app-splash--leaving).
const SPLASH_FADE_MS = 300;
// If settings are slow or the API is down on a first visit, stop waiting and
// show the app with default branding (it updates when settings arrive).
const SPLASH_MAX_WAIT_MS = 4000;

type SettingsResponse = Awaited<ReturnType<typeof settingsApi.get>>;
interface CachedSettings {
  savedAt: number;
  response: SettingsResponse;
}

const readCachedSettings = (): CachedSettings | undefined => {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return undefined;
    const cached = JSON.parse(raw) as CachedSettings;
    if (typeof cached?.savedAt === "number" && cached.response?.data) {
      return cached;
    }
  } catch {
    // Corrupt or blocked storage: fall back to fetching.
  }
  return undefined;
};

const writeCachedSettings = (cached: CachedSettings) => {
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(cached));
  } catch {
    // Storage full or blocked: the app still works, it just refetches.
  }
};

interface SettingsContextType {
  settings: Settings | null;
  isLoading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  // Read once on mount. With a cached copy the app renders straight away
  // (no splash, no waiting), and the provider always re-checks the server in
  // the background on page load, so admin changes such as TOTP or
  // forgot-password show up on the next refresh. Other screens reading
  // ["settings"] reuse that result for SETTINGS_STALE_TIME.
  const [cached] = useState(readCachedSettings);

  const { data, isLoading, dataUpdatedAt } = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsApi.get(),
    staleTime: SETTINGS_STALE_TIME,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    initialData: cached?.response,
    initialDataUpdatedAt: cached?.savedAt,
  });

  // Save every fresh response (including admin saves that invalidate or
  // set the ["settings"] query) for the next page load.
  useEffect(() => {
    if (!data?.data || dataUpdatedAt === cached?.savedAt) return;
    writeCachedSettings({ savedAt: dataUpdatedAt, response: data });
  }, [data, dataUpdatedAt, cached]);

  // Splash only on a first visit (no cached settings), until they load or
  // SPLASH_MAX_WAIT_MS passes, whichever comes first.
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setTimeout(
      () => setWaitedTooLong(true),
      SPLASH_MAX_WAIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isLoading]);
  const splashCanLeave = !isLoading || waitedTooLong;

  const [splashDone, setSplashDone] = useState(() => Boolean(cached));
  const splashLeaving = !splashDone && splashCanLeave;
  useEffect(() => {
    if (!splashLeaving) return;
    const timer = window.setTimeout(() => setSplashDone(true), SPLASH_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [splashLeaving]);

  const settings = data?.data || null;

  // Brand theme (settings.modules.theme); null when no theme is saved, so
  // the legacy settings colours / index.css apply.
  const storedTheme = settings?.modules?.[THEME_CONFIG_NAME];
  const themeConfig = useMemo(
    () => parseThemeConfig(storedTheme),
    [storedTheme],
  );

  // Layout effects: apply the theme before the first paint, so the default
  // index.css colours never flash.
  useLayoutEffect(() => {
    if (!settings) return;

    const root = document.documentElement;

    if (themeConfig) {
      // Inline styles would beat the theme's stylesheet, so drop them.
      root.style.removeProperty("--primary");
      root.style.removeProperty("--secondary");
      root.style.removeProperty("--accent");
    } else {
      root.style.setProperty("--primary", hexToHSL(settings.primary_color));
      root.style.setProperty("--secondary", hexToHSL(settings.secondary_color));
      root.style.setProperty("--accent", hexToHSL(settings.accent_color));
    }
  }, [settings, themeConfig]);

  useLayoutEffect(() => {
    applyThemeConfig(themeConfig);
  }, [themeConfig]);

  // Favicon from settings (uploaded attachment, file name in public/ or full
  // URL); falls back to the bundled favicon when unset.
  const faviconHref =
    resolveBrandingImage(settings, "favicon_url") ?? publicUrl("favicon.svg");
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.removeAttribute("type");
    link.href = faviconHref;
  }, [faviconHref]);

  return (
    <SettingsContext.Provider value={{ settings, isLoading }}>
      {/* The app mounts straight away (router, auth redirects, toasts) under
          the splash, which covers it until settings load or the wait ends. */}
      {children}
      {!splashDone && <AppSplash leaving={splashLeaving} />}
    </SettingsContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};

/** Shared resolved branding URLs and safe application defaults. */
// eslint-disable-next-line react-refresh/only-export-components
export const useAppBranding = () => {
  const { settings } = useSettings();
  return {
    settings,
    mainLogo:
      resolveBrandingImage(settings, "logo_url") ?? publicUrl("epm-logo.png"),
    smallLogo:
      resolveBrandingImage(settings, "logo_small_url") ??
      publicUrl("epm-logo.png"),
    favicon: resolveBrandingImage(settings, "favicon_url"),
    logoAlt: settings?.logo_alt_text || settings?.app_name || "Automax",
  };
};
