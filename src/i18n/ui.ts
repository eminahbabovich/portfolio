export const locales = ["en", "bs"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

const en = {
  "site.title": "Emin Ahbabović",
  "home.hello": "Hello",
} as const;

type UiKey = keyof typeof en;

// Every locale must define every key; a missing translation is a type error.
export const ui: Record<Locale, Record<UiKey, string>> = {
  en,
  bs: {
    "site.title": "Emin Ahbabović",
    "home.hello": "Zdravo",
  },
};

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
