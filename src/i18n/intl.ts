/**
 * Locale for Intl formatters. Chromium accepts "bs" but formats it with root data
 * ("-2 h", "yesterday", "1,377"); Croatian gives the same ijekavian forms Bosnian uses
 * ("prije 2 sata", "jučer", "1.377").
 */
export function intlLocale(locale: string): string {
  return locale === "bs" ? "hr" : locale;
}
