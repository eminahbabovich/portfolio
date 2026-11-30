import type { APIRoute } from "astro";
import { defaultLocale } from "../i18n/ui";
import { getProjects } from "../lib/projects";
import { requireSite, sitemapXml } from "../lib/seo";

// Default-locale paths of every translated page; the e2e test fetches each one.
// The 404 page is left out on purpose.
export const GET: APIRoute = async ({ site }) => {
  const projects = await getProjects(defaultLocale);
  const paths = [
    "/",
    "/projects/",
    ...projects.map((project) => `/projects/${project.slug}/`),
    "/about/",
    "/cv/",
  ];
  return new Response(sitemapXml(requireSite(site), paths), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
