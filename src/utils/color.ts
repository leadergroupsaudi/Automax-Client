/** Colour helpers for theme contrast checks (WCAG 2.x). Hex in #RRGGBB. */

export const LIGHT_TEXT = "#FFFFFF";
export const DARK_TEXT = "#1A1A1A";

const channel = (hex: string, i: number) =>
  parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;

/** Relative luminance, 0 (black) to 1 (white). */
export const luminance = (hex: string) => {
  const [r, g, b] = [0, 1, 2].map((i) => {
    const c = channel(hex, i);
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Contrast ratio between two colours, 1 to 21. */
export const contrastRatio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** White or near-black, whichever reads better on the background. */
export const readableTextOn = (background: string) =>
  contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;

/** Mixes `hex` toward `toward` by `amount` (0 to 1); like CSS `colour / alpha` on a ground. */
export const mix = (hex: string, toward: string, amount: number) => {
  const out = [0, 1, 2].map((i) => {
    const v = channel(hex, i) * (1 - amount) + channel(toward, i) * amount;
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${out.join("")}`.toUpperCase();
};
