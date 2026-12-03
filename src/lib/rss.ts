import type { Locale } from "../i18n/ui";
import { escapeXml } from "./seo";

export interface FeedItem {
  title: string;
  description: string;
  /** Absolute URL of the note in the language it is written in. */
  url: string;
  date: Date;
  lang: Locale;
}

export interface Feed {
  title: string;
  description: string;
  /** Absolute URL of the page the feed belongs to. */
  link: string;
  /** Absolute URL of the feed itself. */
  self: string;
  /** Newest first. */
  items: readonly FeedItem[];
}

/**
 * An RSS 2.0 feed. Notes come in both languages, so each item names its own with
 * dc:language instead of the channel naming one. lastBuildDate is the newest note,
 * not the build time, so the file only changes when a note does.
 */
export function rssXml(feed: Feed): string {
  const newest = feed.items[0]?.date;
  const items = feed.items.map((item) =>
    [
      `    <item>`,
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(item.url)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(item.url)}</guid>`,
      `      <pubDate>${item.date.toUTCString()}</pubDate>`,
      `      <description>${escapeXml(item.description)}</description>`,
      `      <dc:language>${item.lang}</dc:language>`,
      `    </item>`,
    ].join("\n"),
  );

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">`,
    `  <channel>`,
    `    <title>${escapeXml(feed.title)}</title>`,
    `    <link>${escapeXml(feed.link)}</link>`,
    `    <description>${escapeXml(feed.description)}</description>`,
    `    <atom:link href="${escapeXml(feed.self)}" rel="self" type="application/rss+xml"/>`,
    ...(newest
      ? [`    <lastBuildDate>${newest.toUTCString()}</lastBuildDate>`]
      : []),
    ...items,
    `  </channel>`,
    `</rss>`,
    ``,
  ].join("\n");
}
