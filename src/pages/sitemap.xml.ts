import type { APIRoute } from "astro";
import { sitemapPages } from "../lib/pages";
import { requireSite, sitemapXml } from "../lib/seo";

export const GET: APIRoute = async ({ site }) =>
  new Response(sitemapXml(requireSite(site), await sitemapPages()), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
