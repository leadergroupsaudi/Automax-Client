import i18n from "i18next";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function hexToHSL(hex: string) {
  let r = 0,
    g = 0,
    b = 0;

  if (hex.length === 7) {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  }

  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }

    h /= 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Return the localized name based on language preference.
 * If `lang` is "ar" and `name_ar` is provided, returns `name_ar`, otherwise returns `name`.
 */
export function getLocalizedName(value: any): string {
  const language = i18n?.language;
  if (!value) return "";
  return language === "ar" && value?.name_ar ? value?.name_ar : value?.name;
}

export function getLocalizedDescription(value: any): string {
  const language = i18n?.language;
  if (!value) return "";
  return language === "ar" && value?.description_ar
    ? value?.description_ar
    : value?.description;
}

//localize any field
export function getLocalizedField(obj: any, field: string): string {
  const language = i18n?.language;
  if (!obj) return "";
  return language === "ar" && obj?.[`${field}_ar`]
    ? obj[`${field}_ar`]
    : (obj?.[field] ?? "");
}

export function getChangeSummary(feedback: any): string {
  if (!feedback) return "";
  if (i18n?.language === "ar") {
    return (
      feedback.change_summary_ar ||
      feedback.changed_summary_ar ||
      feedback.changed_summary ||
      ""
    );
  }
  return feedback.changed_summary ?? "";
}

export const getAvatarName = (name?: string): string => {
  if (!name) return "?";

  const words = name.trim().split(/\s+/);

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
};
