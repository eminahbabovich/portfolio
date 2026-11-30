import type { APIRoute } from "astro";
import { defaultLocale } from "../i18n/ui";
import { pageCards } from "../lib/pages";
import { requireSite, sitemapXml } from "../lib/seo";

export const GET: APIRoute = async ({ site }) => {
  const paths = (await pageCards(defaultLocale)).map((card) => card.path);
  return new Response(sitemapXml(requireSite(site), paths), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
