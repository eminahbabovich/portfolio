import type { APIRoute } from "astro";
import { defaultLocale, t } from "../i18n/ui";
import { localizePath } from "../i18n/utils";
import { getNotes, notePath } from "../lib/notes";
import { rssXml } from "../lib/rss";
import { requireSite } from "../lib/seo";

/** One feed for every note, each linking to the version in its own language. */
export const GET: APIRoute = async ({ site }) => {
  const base = requireSite(site);
  const notes = await getNotes();
  const xml = rssXml({
    title: `${t(defaultLocale, "notes.title")} · ${t(defaultLocale, "site.title")}`,
    description: t(defaultLocale, "meta.notes"),
    link: new URL(localizePath(defaultLocale, "/notes"), base).href,
    self: new URL("/rss.xml", base).href,
    items: notes.map((note) => ({
      title: note.data.title,
      description: note.data.description,
      url: new URL(notePath(note.data.lang, note), base).href,
      date: note.data.date,
      lang: note.data.lang,
    })),
  });
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
