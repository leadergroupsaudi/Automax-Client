// Hijri (Umm al-Qura) helpers. The browser's Intl does the calendar maths for
// Gregorian -> Hijri. For Hijri -> Gregorian we guess with the plain Islamic
// calendar and then walk a few days until Intl agrees.
//
// Dates here are "YYYY-MM-DD" strings, the same shape <input type="date"> uses.

export interface HijriDate {
  year: number;
  month: number; // 1-12
  day: number;
}

const DAY_MS = 86_400_000;

const hijriNumbers = new Intl.DateTimeFormat(
  "en-u-ca-islamic-umalqura-nu-latn",
  { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" },
);

const pad = (n: number) => String(n).padStart(2, "0");

const toYmd = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

const ymdToMs = (ymd: string): number | null => {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const hijriAt = (ms: number): HijriDate => {
  const parts = hijriNumbers.formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
};

const compareHijri = (a: HijriDate, b: HijriDate) =>
  a.year - b.year || a.month - b.month || a.day - b.day;

export function toHijri(ymd: string): HijriDate | null {
  const ms = ymdToMs(ymd);
  return ms === null ? null : hijriAt(ms);
}

/** Returns "" when the day doesn't exist, e.g. the 30th of a 29-day month. */
export function fromHijri({ year, month, day }: HijriDate): string {
  // Days from 1970-01-01 in the plain Islamic calendar. Umm al-Qura is never
  // more than a couple of days away from it.
  const guess =
    day +
    Math.ceil(29.5 * (month - 1)) +
    (year - 1) * 354 +
    Math.floor((3 + 11 * year) / 30) -
    492149;
  let ms = guess * DAY_MS;
  for (let i = 0; i < 6; i++) {
    const diff = compareHijri(hijriAt(ms), { year, month, day });
    if (diff === 0) return toYmd(ms);
    ms += diff > 0 ? -DAY_MS : DAY_MS;
  }
  return "";
}

export function hijriMonthLength(year: number, month: number): number {
  return fromHijri({ year, month, day: 30 }) ? 30 : 29;
}

const intlLocale = (language: string) =>
  `${language.startsWith("ar") ? "ar-SA" : "en-GB"}-u-ca-islamic-umalqura`;

/** "2026-12-20" -> "11 Rajab 1448" (Arabic: "١١ رجب ١٤٤٨"). */
export function formatHijri(ymd: string, language: string): string {
  const ms = ymdToMs(ymd);
  if (ms === null) return "";
  return new Intl.DateTimeFormat(intlLocale(language), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .formatToParts(new Date(ms))
    .filter((p) => p.type !== "era")
    .map((p) => p.value)
    .join("")
    .trim()
    .replace("-", "\u2011"); // so a line never breaks inside "Dhuʻl-Hijjah"
}

/** Month heading for the Hijri calendar, e.g. "Rajab 1448". */
export function formatHijriMonth(
  year: number,
  month: number,
  language: string,
): string {
  const first = ymdToMs(fromHijri({ year, month, day: 1 }));
  if (first === null) return "";
  return new Intl.DateTimeFormat(intlLocale(language), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
    .formatToParts(new Date(first))
    .filter((p) => p.type !== "era")
    .map((p) => p.value)
    .join("")
    .trim();
}

/** Day of the week for a "YYYY-MM-DD" date, 0 = Sunday. */
export function weekdayOf(ymd: string): number {
  const ms = ymdToMs(ymd);
  return ms === null ? 0 : new Date(ms).getUTCDay();
}

/** Today in the user's own time zone, as "YYYY-MM-DD". */
export function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The calendar day a stored value falls on for this user. "2026-12-20" stays as
 * it is; a full timestamp is read in the user's own time zone, the same way the
 * Gregorian text next to it is.
 */
export function localYmd(value: string | Date): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
