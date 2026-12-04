import type { TerminalData } from "../components/terminal/commands";
import { about } from "../data/about";
import { cv } from "../data/cv";
import { links } from "../data/links";
import { profile } from "../data/profile";
import { raceProject } from "../data/race";
import { stack } from "../data/stack";
import { locales, t, type Locale } from "../i18n/ui";
import { localizePath, switchLocalePath } from "../i18n/utils";

/** Strings for the terminal window itself (the commands' text is in TerminalData). */
export interface TerminalUi {
  label: string;
  greeting: string;
  prompt: string;
  input: string;
  close: string;
  emailCopied: string;
  copyBlocked: string;
  theme: { light: string; dark: string; system: string };
}

export interface TerminalPayload {
  data: TerminalData;
  ui: TerminalUi;
}

export interface TerminalInput {
  locale: Locale;
  pathname: string;
  translated: boolean;
  projects: readonly {
    slug: string;
    title: string;
    summary: string;
    /** Colours the project's name in the output, as on the git graph. */
    branch: string;
  }[];
  /** Published notes, newest first, with the date already written out. */
  notes: readonly { title: string; date: string; href: string }[];
}

/** A link as the terminal prints it: github.com/eminahbabovich. */
function bare(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

export function buildTerminalData({
  locale,
  pathname,
  translated,
  projects,
  notes,
}: TerminalInput): TerminalData {
  const tl = (key: Parameters<typeof t>[1]) => t(locale, key);
  const profileLinks = [links.github, links.linkedin].filter(
    (link): link is string => link !== null,
  );

  return {
    help: {
      title: tl("terminal.helpTitle"),
      entries: [
        { usage: "help", description: tl("terminal.help.help") },
        { usage: "whoami", description: tl("terminal.help.whoami") },
        { usage: "projects", description: tl("terminal.help.projects") },
        { usage: "open <project>", description: tl("terminal.help.open") },
        { usage: "cv", description: tl("terminal.help.cv") },
        { usage: "contact", description: tl("terminal.help.contact") },
        { usage: "stack", description: tl("terminal.help.stack") },
        { usage: "notes", description: tl("terminal.help.notes") },
        { usage: "race", description: tl("terminal.help.race") },
        { usage: "match", description: tl("terminal.help.match") },
        { usage: "lang en|bs", description: tl("terminal.help.lang") },
        {
          usage: "theme [light|dark|system]",
          description: tl("terminal.help.theme"),
        },
        { usage: "ask <question>", description: tl("terminal.help.ask") },
        { usage: "clear", description: tl("terminal.help.clear") },
        { usage: "exit", description: tl("terminal.help.exit") },
      ],
    },
    whoami: [profile.name, tl("hero.role"), about.lookingFor[locale]],
    projects: {
      list: projects.map((project) => ({
        ...project,
        href: localizePath(locale, `/projects/${project.slug}`),
      })),
      hint: tl("terminal.projectsHint").replace(
        "{slug}",
        projects[0]?.slug ?? "",
      ),
    },
    cv: { href: cv.files[locale], message: tl("terminal.cvDownloading") },
    contact: {
      email: profile.email,
      copyLabel: tl("action.copyEmail"),
      links: profileLinks.map((href) => ({ label: bare(href), href })),
    },
    stack: [...stack],
    race: {
      href: `${localizePath(locale, `/projects/${raceProject}`)}#race`,
      message: tl("terminal.race"),
    },
    match: {
      href: `${localizePath(locale, "/")}#match`,
      message: tl("terminal.match"),
    },
    notes: {
      list: [...notes],
      all: { label: tl("notes.all"), href: localizePath(locale, "/notes") },
      empty: tl("notes.empty"),
    },
    lang: {
      hrefs: translated
        ? Object.fromEntries(
            locales.map((other) => [other, switchLocalePath(pathname, other)]),
          )
        : null,
      current: locale,
    },
    messages: {
      notFound: tl("terminal.notFound"),
      openUsage: tl("terminal.openUsage"),
      unknownProject: tl("terminal.unknownProject"),
      opening: tl("terminal.opening"),
      langUsage: tl("terminal.langUsage"),
      langSame: tl("terminal.langSame"),
      langUnavailable: tl("terminal.langUnavailable"),
      themeUsage: tl("terminal.themeUsage"),
      askUsage: tl("terminal.askUsage"),
      askOpening: tl("terminal.askOpening"),
      sudo: tl("terminal.sudo"),
      rm: tl("terminal.rm"),
      coffee: tl("terminal.coffee"),
    },
  };
}

export function buildTerminalPayload(input: TerminalInput): TerminalPayload {
  const { locale } = input;
  return {
    data: buildTerminalData(input),
    ui: {
      label: t(locale, "terminal.label"),
      greeting: t(locale, "terminal.greeting"),
      prompt: t(locale, "terminal.prompt"),
      input: t(locale, "terminal.input"),
      close: t(locale, "terminal.close"),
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
