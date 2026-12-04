import { cv } from "../data/cv";
import { links } from "../data/links";
import { profile } from "../data/profile";
import { raceProject } from "../data/race";
import { logRepos } from "../data/repos";
import { locales, t, type Locale, type UiKey } from "../i18n/ui";
import { localizePath, switchLocalePath } from "../i18n/utils";
import type { ThemePreference } from "./theme";

/** What choosing an item does. Plain data, so the page can embed it as JSON. */
export type PaletteRun =
  | { type: "navigate"; href: string }
  | { type: "download"; href: string }
  | { type: "external"; href: string }
  | { type: "copy-email"; email: string }
  | { type: "theme"; preference: ThemePreference }
  | { type: "terminal" }
  /** Plays the race demo here if the page has it, otherwise opens it in the case study. */
  | { type: "race"; href: string }
  /** Opens the job ad comparison: here on the home page, otherwise on it. */
  | { type: "match"; href: string }
  | { type: "chat" };

export interface PaletteItem {
  id: string;
  label: string;
  /** Extra search words: the label in the other languages, so both work everywhere. */
  keywords: string[];
  run: PaletteRun;
}

export interface PaletteGroup {
  id: "pages" | "projects" | "actions" | "profiles";
  heading: string;
  items: PaletteItem[];
}

export interface PaletteData {
  label: string;
  placeholder: string;
  empty: string;
  /** Key hints in the footer, like an editor's command palette. */
  keys: { move: string; open: string; close: string };
  groups: PaletteGroup[];
  toasts: {
    emailCopied: string;
    copyBlocked: string;
    theme: Record<ThemePreference, string>;
  };
}

export interface PaletteInput {
  locale: Locale;
  /** Path of the page the palette sits on, for the language switch. */
  pathname: string;
  /** False on pages without a translation (the 404): no language switch then. */
  translated: boolean;
  projects: readonly { slug: string; title: string }[];
  /** The notes page is listed once a note is published, as in the header. */
  hasNotes: boolean;
}

export function buildPaletteData({
  locale,
  pathname,
  translated,
  projects,
  hasNotes,
}: PaletteInput): PaletteData {
  const others = locales.filter((other) => other !== locale);
  const inOtherLanguages = (key: UiKey) => others.map((o) => t(o, key));
  const item = (
    id: string,
    key: UiKey,
    run: PaletteRun,
    extra: readonly string[] = [],
  ): PaletteItem => ({
    id,
    label: t(locale, key),
    keywords: [...inOtherLanguages(key), ...extra],
    run,
  });
  // "tema" or "theme" finds all three theme items, whatever the inflection in the label.
  const themeWords = locales.map((l) => t(l, "palette.themeWord"));
  const page = (id: string, key: UiKey, path: string) =>
    item(id, key, { type: "navigate", href: localizePath(locale, path) });

  const languageItems: PaletteItem[] = translated
    ? others.map((other) => ({
        id: `lang-${other}`,
        label: t(locale, "palette.switchLanguage"),
        keywords: [
          t(other, "lang.name"),
          ...locales.map((l) => t(l, "palette.languageWord")),
        ],
        run: { type: "navigate", href: switchLocalePath(pathname, other) },
      }))
    : [];

  const profileItems: PaletteItem[] = [
    item("github", "palette.github", { type: "external", href: links.github }),
  ];
  if (links.linkedin) {
    profileItems.push(
      item("linkedin", "palette.linkedin", {
        type: "external",
        href: links.linkedin,
      }),
    );
  }

  return {
    label: t(locale, "palette.label"),
    placeholder: t(locale, "palette.placeholder"),
    empty: t(locale, "palette.empty"),
    keys: {
      move: t(locale, "palette.keys.move"),
      open: t(locale, "palette.keys.open"),
      close: t(locale, "palette.keys.close"),
    },
    groups: [
      {
        id: "pages",
        heading: t(locale, "palette.pages"),
        items: [
          page("home", "nav.home", "/"),
          page("projects", "nav.projects", "/projects"),
          page("about", "nav.about", "/about"),
          page("cv", "nav.cv", "/cv"),
          ...(hasNotes ? [page("notes", "nav.notes", "/notes")] : []),
        ],
      },
      {
        id: "projects",
        heading: t(locale, "nav.projects"),
        items: projects.map((project) => ({
          id: `project-${project.slug}`,
          label: project.title,
          keywords: locales.map((l) => t(l, "nav.projects")),
          run: {
            type: "navigate",
            href: localizePath(locale, `/projects/${project.slug}`),
          },
        })),
        ...logRepos.map((repo) => ({
          id: `log-${repo.slug}`,
          label: repo.title[locale],
          keywords: [
            ...others.map((other) => repo.title[other]),
            ...locales.map((l) => t(l, "log.keyword")),
            "git log",
          ],
          run: {
            type: "navigate" as const,
            href: localizePath(locale, `/log/${repo.slug}`),
          },
        })),
      },
      {
        id: "actions",
        heading: t(locale, "palette.actions"),
        items: [
          item("download-cv", "action.downloadCv", {
            type: "download",
            href: cv.files[locale],
          }),
          item("copy-email", "action.copyEmail", {
            type: "copy-email",
            email: profile.email,
          }),
          item("ask", "action.askAboutMe", { type: "chat" }),
          item("match", "match.palette", {
            type: "match",
            href: `${localizePath(locale, "/")}#match`,
          }),
          item("race", "race.run", {
            type: "race",
            href: `${localizePath(locale, `/projects/${raceProject}`)}#race`,
          }),
          item("terminal", "palette.terminal", { type: "terminal" }),
          ...languageItems,
          item(
            "theme-light",
            "palette.themeLight",
            {
              type: "theme",
              preference: "light",
            },
            themeWords,
          ),
          item(
            "theme-dark",
            "palette.themeDark",
            {
              type: "theme",
              preference: "dark",
            },
            themeWords,
          ),
          item(
            "theme-system",
            "palette.themeSystem",
            {
              type: "theme",
              preference: "system",
            },
            themeWords,
          ),
        ],
      },
      {
        id: "profiles",
        heading: t(locale, "palette.profiles"),
        items: profileItems,
      },
    ],
    toasts: {
      emailCopied: t(locale, "toast.emailCopied"),
      copyBlocked: t(locale, "toast.copyBlocked"),
      theme: {
        light: t(locale, "toast.themeLight"),
        dark: t(locale, "toast.themeDark"),
        system: t(locale, "toast.themeSystem"),
      },
    },
  };
}
