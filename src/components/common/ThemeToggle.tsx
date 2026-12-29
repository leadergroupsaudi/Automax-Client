import { useTranslation } from "react-i18next";
import { useTheme } from "@/hooks/useTheme";
import { Sun, Moon } from "lucide-react";

/**
 * Header light/dark switch. Saves the choice as the appearance preference,
 * the same one shown in Settings › Appearance.
 */
export default function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const label =
    theme === "dark"
      ? t("settings.themeLight", "Light")
      : t("settings.themeDark", "Dark");

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="p-2 hover:bg-primary/10 rounded-xl transition-colors"
      aria-label={label}
      title={label}
    >
      {theme === "dark" ? (
        <Sun className="h-5 w-5 text-yellow-400" />
      ) : (
        <Moon className="h-5 w-5 text-slate-800" />
      )}
    </button>
  );
}
