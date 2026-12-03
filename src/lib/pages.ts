import { profile } from "../data/profile";
import { logRepos } from "../data/repos";
import { status } from "../data/status";
import { defaultLocale, t, type Locale } from "../i18n/ui";
import { getNotes } from "./notes";
import { getProjects } from "./projects";
import type { SitemapPage } from "./seo";

/** What the share image of a page says. */
export interface PageCard {
  /** Default-locale path, the key the sitemap and the share images are built from. */
  path: string;
  title: string;
  description: string;
  /** Short label in an inverse pill above the title. */
  kicker?: string;
  /** A project's branch: the share image draws it off main, in its colour. */
  branch?: string;
  slug?: string;
}

/**
 * Every translated page of the site in one locale. The sitemap, the share images and the
 * assistant's list of pages come from it, so a new page needs one line here. The 404 page
 * and the notes are left out (see shareCards).
 */
export async function pageCards(locale: Locale): Promise<PageCard[]> {
  const projects = await getProjects(locale);
  return [
    {
      path: "/",
      title: profile.name,
      description: t(locale, "hero.role"),
      kicker: status.available ? t(locale, "status.open") : undefined,
    },
    {
      path: "/projects/",
      title: t(locale, "projects.title"),
      description: t(locale, "meta.projects"),
    },
    ...projects.map((project) => ({
      path: `/projects/${project.slug}/`,
      title: project.data.title,
      description: project.data.summary,
      kicker: t(locale, "project.caseStudy"),
      branch: project.data.branch,
      slug: project.slug,
    })),
    ...logRepos.map((repo) => ({
      path: `/log/${repo.slug}/`,
      title: repo.title[locale],
      description: repo.description[locale],
      kicker: t(locale, "log.history"),
      // This site's own history is main, not a branch off it.
      ...(repo.caseStudy ? { branch: repo.branch, slug: repo.slug } : {}),
    })),
    {
      path: "/about/",
      title: t(locale, "about.title"),
      description: t(locale, "meta.about"),
    },
    {
      path: "/cv/",
      title: t(locale, "cv.title"),
      description: t(locale, "meta.cv"),
    },
  ];
}

/**
 * Every page with a share image in one locale: the pages above, the notes list and the
 * notes written in this locale. A note has one share image, in its own language, which
 * both versions of its page use.
 */
export async function shareCards(locale: Locale): Promise<PageCard[]> {
  const [pages, notes] = await Promise.all([pageCards(locale), getNotes()]);
  return [
    ...pages,
    {
      path: "/notes/",
      title: t(locale, "notes.title"),
      description: t(locale, "meta.notes"),
    },
    ...notes
      .filter((note) => note.data.lang === locale)
      .map((note) => ({
        path: `/notes/${note.id}/`,
        title: note.data.title,
        description: note.data.description,
        kicker: t(locale, "notes.kicker"),
      })),
  ];
}

/** Every page for the sitemap. A note is listed once, at the version in its language. */
export async function sitemapPages(): Promise<SitemapPage[]> {
  const [pages, notes] = await Promise.all([
    pageCards(defaultLocale),
    getNotes(),
  ]);
  return [
    ...pages.map(({ path }) => ({ path })),
    { path: "/notes/" },
    ...notes.map((note) => ({
      path: `/notes/${note.id}/`,
      locale: note.data.lang,
    })),
  ];
}
