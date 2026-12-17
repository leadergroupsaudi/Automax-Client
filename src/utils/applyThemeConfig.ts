import { hexToHSL } from "@/lib/utils";
import type { ThemeConfig, ThemePalette } from "@/api/themeConfig";
import { mix, readableTextOn } from "./color";

const STYLE_ID = "app-theme-config";

/** White or near-black (as HSL), whichever reads better on the colour. */
const readableOn = (hex: string) => hexToHSL(readableTextOn(hex));

/** CSS custom properties for one palette. */
const paletteVars = (p: ThemePalette) => {
  const primary = hexToHSL(p.primary_color);
  const onPrimary = readableOn(p.primary_color);
  const accent = hexToHSL(p.accent_color);
  const onAccent = readableOn(p.accent_color);
  const text = hexToHSL(p.text_color);
  const card = hexToHSL(p.card_color);
  // Derived from text over the card, so they follow the chosen colours.
  const mutedText = hexToHSL(mix(p.text_color, p.card_color, 0.4));
  const border = hexToHSL(mix(p.text_color, p.card_color, 0.88));
  const muted = hexToHSL(mix(p.text_color, p.background_color, 0.95));

  return `  --primary: ${primary};
  --primary-foreground: ${onPrimary};
  --ring: ${primary};
  --secondary: ${hexToHSL(p.secondary_color)};
  --secondary-foreground: ${readableOn(p.secondary_color)};
  --accent: ${accent};
  --accent-foreground: ${onAccent};
  --sidebar-background: ${hexToHSL(p.sidebar_color)};
  --sidebar-foreground: ${readableOn(p.sidebar_color)};
  --sidebar-primary: ${accent};
  --sidebar-primary-foreground: ${onAccent};
  --sidebar-accent: ${accent};
  --sidebar-accent-foreground: ${onAccent};
  --sidebar-border: ${accent};
  --sidebar-ring: ${accent};
  --background: ${hexToHSL(p.background_color)};
  --foreground: ${text};
  --card: ${card};
  --card-foreground: ${text};
  --popover: ${card};
  --popover-foreground: ${text};
  --muted: ${muted};
  --muted-foreground: ${mutedText};
  --border: ${border};
  --input: ${border};`;
};

/** CSS for the theme config: the light palette, and the dark one under .dark. */
export const themeConfigCss = (theme: ThemeConfig) =>
  // Unlayered, so it wins over index.css (@layer base) in both modes.
  `:root:not(.dark) {
${paletteVars(theme.light)}
}
:root.dark {
${paletteVars(theme.dark)}
}`;

/** Applies the theme config, or removes it (back to index.css) when null. */
export const applyThemeConfig = (theme: ThemeConfig | null) => {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!theme) {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = themeConfigCss(theme);
};
