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
