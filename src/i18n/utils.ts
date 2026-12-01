import { defaultLocale, locales, type Locale } from "./ui";

/** Static paths for pages under src/pages/[...lang]/: en has no prefix, bs lives under /bs/. */
export function localeStaticPaths() {
  return locales.map((locale) => ({
    params: { lang: locale === defaultLocale ? undefined : locale },
    props: { locale },
  }));
}

export interface LocaleProps {
  locale: Locale;
}

/** Prefix a site path for a locale and end it with a slash, the form the asset server serves without a redirect. */
export function localizePath(locale: Locale, path: string): string {
  const clean = `/${path.replace(/^\/+|\/+$/g, "")}`;
  const prefixed =
    locale === defaultLocale
      ? clean
      : `/${locale}${clean === "/" ? "" : clean}`;
  return prefixed === "/" ? prefixed : `${prefixed}/`;
}

/** The locale a site path belongs to, from its prefix. */
export function localeOfPath(pathname: string): Locale {
  const first = pathname.split("/").filter(Boolean)[0];
  return (
    locales.find((locale) => locale !== defaultLocale && locale === first) ??
    defaultLocale
  );
}

/** The same page in another locale: drops the current locale prefix, then applies the target's. */
export function switchLocalePath(pathname: string, target: Locale): string {
  const segments = pathname.split("/").filter(Boolean);
  const [first, ...rest] = segments;
  const isPrefixed = locales.some(
    (locale) => locale !== defaultLocale && locale === first,
  );
  return localizePath(target, (isPrefixed ? rest : segments).join("/"));
}

// Month names by hand: pages are prerendered in workerd, whose ICU has no Bosnian data.
const months: Record<Locale, readonly string[]> = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  // Genitive, as in "10. novembra 2026."
  bs: [
    "januara",
    "februara",
    "marta",
    "aprila",
    "maja",
    "juna",
    "jula",
    "augusta",
    "septembra",
    "oktobra",
    "novembra",
    "decembra",
  ],
};

interface DateParts {
  day: number;
  month: string;
  year: number;
}

function parts(locale: Locale, date: Date): DateParts {
  return {
    day: date.getUTCDate(),
    month: months[locale][date.getUTCMonth()] ?? "",
    year: date.getUTCFullYear(),
  };
}

/** A date range for the case study meta row: "10–28 November 2026" or "10–28. novembra 2026." */
export function formatDateRange(
  locale: Locale,
  start: Date,
  end: Date,
): string {
  const a = parts(locale, start);
  const b = parts(locale, end);
  const sameYear = a.year === b.year;
  const sameMonth = sameYear && a.month === b.month;

  if (locale === "bs") {
    if (sameMonth) return `${a.day}–${b.day}. ${b.month} ${b.year}.`;
    const from = sameYear
      ? `${a.day}. ${a.month}`
      : `${a.day}. ${a.month} ${a.year}.`;
    return `${from} – ${b.day}. ${b.month} ${b.year}.`;
  }
  if (sameMonth) return `${a.day}–${b.day} ${b.month} ${b.year}`;
  const from = sameYear
    ? `${a.day} ${a.month}`
    : `${a.day} ${a.month} ${a.year}`;
  return `${from} – ${b.day} ${b.month} ${b.year}`;
}

const monthsNominative: Record<Locale, readonly string[]> = {
  en: months.en,
  bs: [
    "januar",
    "februar",
    "mart",
    "april",
    "maj",
    "juni",
    "juli",
    "august",
    "septembar",
    "oktobar",
    "novembar",
    "decembar",
  ],
};

/** "November 2026" / "novembar 2026." */
export function formatMonthYear(locale: Locale, date: Date): string {
  const month = monthsNominative[locale][date.getUTCMonth()] ?? "";
  const year = date.getUTCFullYear();
  return locale === "bs" ? `${month} ${year}.` : `${month} ${year}`;
}

/** Noon UTC of a YYYY-MM-DD day, so UTC getters read that same day. */
function noonOf(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

/** A day from the history explorer: "14 November 2026" / "14. novembra 2026." */
export function formatDay(locale: Locale, day: string): string {
  const { day: number, month, year } = parts(locale, noonOf(day));
  return locale === "bs"
    ? `${number}. ${month} ${year}.`
    : `${number} ${month} ${year}`;
}

/** The same day in a commit row: "14 Nov" / "14. 11." */
export function formatDayShort(locale: Locale, day: string): string {
  const date = noonOf(day);
  if (locale === "bs") {
    return `${date.getUTCDate()}. ${date.getUTCMonth() + 1}.`;
  }
  return `${date.getUTCDate()} ${months.en[date.getUTCMonth()]?.slice(0, 3) ?? ""}`;
}
