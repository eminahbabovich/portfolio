import { about } from "../data/about";
import { links } from "../data/links";
import { profile } from "../data/profile";
import { defaultLocale, locales, t, type Locale } from "../i18n/ui";
import { localizePath, switchLocalePath } from "../i18n/utils";

/** Astro.site, which every absolute URL needs. Fails the build instead of guessing a domain. */
export function requireSite(site: URL | undefined): URL {
  if (!site) throw new Error("Set `site` in astro.config.ts");
  return site;
}

/** Open Graph wants language_TERRITORY. */
export const ogLocale: Record<Locale, string> = {
  en: "en_US",
  bs: "bs_BA",
};

/** Share images are 1200×630, the size LinkedIn and most other sites crop to. */
export const ogImageSize = { width: 1200, height: 630 } as const;

export function ogKey(pathname: string): string {
  const neutral = switchLocalePath(pathname, defaultLocale);
  return neutral.split("/").filter(Boolean).join("-") || "home";
}

/** Where the share image of a page lives: /og/bs/projects-slotbook.jpg. Made by `npm run og`. */
export function ogImagePath(pathname: string, locale: Locale): string {
  return `/og/${locale}/${ogKey(pathname)}.jpg`;
}

/** The page `npm run og` photographs for that image. */
export function ogTemplatePath(pathname: string, locale: Locale): string {
  return `/og-template/${locale}/${ogKey(pathname)}/`;
}

export interface Alternate {
  hreflang: Locale | "x-default";
  href: string;
}

/** The page in every locale, plus x-default pointing at the default locale. */
export function alternatesFor(pathname: string, site: URL): Alternate[] {
  const href = (locale: Locale) =>
    new URL(switchLocalePath(pathname, locale), site).href;
  return [
    ...locales.map((locale) => ({ hreflang: locale, href: href(locale) })),
    { hreflang: "x-default", href: href(defaultLocale) },
  ];
}

/** schema.org Person for the home page, built only from src/data. */
export function personJsonLd(locale: Locale, site: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: new URL(localizePath(locale, "/"), site).href,
    description: t(locale, "hero.role"),
    affiliation: {
      "@type": "CollegeOrUniversity",
      name: about.education.school[locale],
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: profile.city,
      addressCountry: "BA",
    },
    sameAs: [links.github, links.linkedin].filter(
      (link): link is string => link !== null,
    ),
  };
}

/** JSON for an inline script: "<" is escaped so the content can never close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * A sitemap with one entry per page and locale. `paths` are the default-locale paths;
 * each entry lists all its translations, as Google asks for multilingual sitemaps.
 */
export function sitemapXml(site: URL, paths: readonly string[]): string {
  const urls = paths.flatMap((path) => {
    const alternates = alternatesFor(path, site)
      .map(
        ({ hreflang, href }) =>
          `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(href)}"/>`,
      )
      .join("\n");
    return locales.map((locale) => {
      const loc = new URL(switchLocalePath(path, locale), site).href;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${alternates}\n  </url>`;
    });
  });

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">`,
    ...urls,
    `</urlset>`,
    ``,
  ].join("\n");
}
