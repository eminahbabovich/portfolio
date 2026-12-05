import { getCollection, type CollectionEntry } from "astro:content";
import { defaultLocale, locales, type Locale } from "../i18n/ui";

export type ProjectEntry = CollectionEntry<"projects">;

export interface Project {
  slug: string;
  locale: Locale;
  data: ProjectEntry["data"];
  entry: ProjectEntry;
}

/** Fields that describe the project itself and must match across translations. */
const sharedFields = [
  "title",
  "started",
  "finished",
  "commitCount",
  "branch",
  "stack",
  "live",
  "repo",
  "order",
  "home",
] as const;

function split(entry: ProjectEntry): Project {
  const [locale, slug] = entry.id.split("/");
  if (!slug || !locales.includes(locale as Locale)) {
    throw new Error(
      `Project "${entry.id}" must live in src/content/projects/<locale>/<slug>.md`,
    );
  }
  return { slug, locale: locale as Locale, data: entry.data, entry };
}

/** A project's commits without the translated message, for comparing languages. */
function commitFacts(data: ProjectEntry["data"]) {
  return data.commits.map(({ type, hash, added, removed, date }) => ({
    type,
    hash,
    added,
    removed,
    date,
  }));
}

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Every project in one locale, in display order. Fails the build when a translation is
 * missing or when the two language files disagree on a shared fact.
 */
export async function getProjects(locale: Locale): Promise<Project[]> {
  const all = (await getCollection("projects")).map(split);
  const reference = all.filter((project) => project.locale === defaultLocale);

  for (const base of reference) {
    for (const other of locales) {
      const translated = all.find(
        (project) => project.locale === other && project.slug === base.slug,
      );
      if (!translated) {
        throw new Error(`Project "${base.slug}" has no ${other} version`);
      }
      if (!same(commitFacts(base.data), commitFacts(translated.data))) {
        throw new Error(
          `Project "${base.slug}": "commits" differ between ${defaultLocale} and ${other} (only the message may)`,
        );
      }
      for (const field of sharedFields) {
        if (!same(base.data[field], translated.data[field])) {
          throw new Error(
            `Project "${base.slug}": "${field}" differs between ${defaultLocale} and ${other}`,
          );
        }
      }
    }
  }

  return all
    .filter((project) => project.locale === locale)
    .sort((a, b) => a.data.order - b.data.order);
}

export async function getProject(
  locale: Locale,
  slug: string,
): Promise<Project> {
  const project = (await getProjects(locale)).find((p) => p.slug === slug);
  if (!project) throw new Error(`Unknown project "${slug}"`);
  return project;
}
