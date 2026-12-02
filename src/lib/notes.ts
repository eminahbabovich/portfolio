import { getCollection, type CollectionEntry } from "astro:content";
import { localizePath } from "../i18n/utils";
import type { Locale } from "../i18n/ui";

export type Note = CollectionEntry<"notes">;

/**
 * Every note, newest first. A note is written in one language and listed on both
 * versions of the site. Drafts show up in `astro dev` only, so a note can be read
 * on the real page before it is published.
 */
export async function getNotes(): Promise<Note[]> {
  const notes = await getCollection(
    "notes",
    (note) => import.meta.env.DEV || !note.data.draft,
  );
  return notes.sort(
    (a, b) =>
      b.data.date.getTime() - a.data.date.getTime() ||
      a.data.title.localeCompare(b.data.title),
  );
}

/** Where a note lives on one version of the site: /notes/<slug>/ or /bs/notes/<slug>/. */
export function notePath(locale: Locale, note: Note): string {
  return localizePath(locale, `/notes/${note.id}`);
}

/** YYYY-MM-DD of a note's date, for <time datetime> and formatDay. */
export function noteDay(note: Note): string {
  return note.data.date.toISOString().slice(0, 10);
}
