/**
 * The terminal's commands as a pure function: text in, lines and an effect out. No DOM here,
 * so every command is unit tested; terminal.ts only renders the result.
 */
import type { ThemePreference } from "../../lib/theme";

export interface Line {
  text: string;
  tone?: "muted" | "error";
  /** Renders the line as a link. */
  href?: string;
  /** Prints the line in this project's branch colour. */
  branch?: string;
  /** Renders a button that copies this value. */
  copy?: string;
}

export type Effect =
  | { type: "navigate"; href: string }
  | { type: "download"; href: string }
  | { type: "theme"; preference: ThemePreference | "toggle" }
  | { type: "chat"; question: string }
  | { type: "race"; href: string }
  | { type: "match"; href: string }
  | { type: "clear" }
  | { type: "exit" };

export interface CommandResult {
  lines: Line[];
  effect?: Effect;
}

export interface HelpEntry {
  usage: string;
  description: string;
}

/** Everything the commands print, built per page at build time (src/lib/terminal.ts). */
export interface TerminalData {
  help: { title: string; entries: HelpEntry[] };
  whoami: string[];
  projects: {
    list: {
      slug: string;
      title: string;
      summary: string;
      href: string;
      branch: string;
    }[];
    hint: string;
  };
  cv: { href: string; message: string };
  contact: {
    email: string;
    copyLabel: string;
    links: { label: string; href: string }[];
  };
  stack: string[];
  /** The race demo: played on this page if it has it, otherwise in the case study. */
  race: { href: string; message: string };
  /** The job ad comparison on the home page. */
  match: { href: string; message: string };
  /** Published notes, newest first, and the link to the list. */
  notes: {
    list: { title: string; date: string; href: string }[];
    all: { label: string; href: string };
    empty: string;
  };
  /** Same page in each language; null on pages without a translation. */
  lang: { hrefs: Record<string, string> | null; current: string };
  messages: {
    notFound: string;
    openUsage: string;
    unknownProject: string;
    opening: string;
    langUsage: string;
    langSame: string;
    langUnavailable: string;
    themeUsage: string;
    askUsage: string;
    askOpening: string;
    sudo: string;
    rm: string;
    coffee: string;
  };
}

/** Listed in help and offered by Tab. The jokes stay hidden. */
export const commandNames = [
  "help",
  "whoami",
  "projects",
  "open",
  "cv",
  "contact",
  "stack",
  "notes",
  "race",
  "match",
  "lang",
  "theme",
  "ask",
  "clear",
  "exit",
] as const;

const themeArgs = ["light", "dark", "system"] as const;

/** Fill "{name}" placeholders in a message. */
export function fill(message: string, values: Record<string, string>): string {
  return message.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? (values[key] ?? match) : match,
  );
}

function findProject(data: TerminalData, name: string) {
  const wanted = name.toLowerCase();
  return data.projects.list.find(
    (project) =>
      project.slug === wanted || project.title.toLowerCase() === wanted,
  );
}

const error = (text: string): CommandResult => ({
  lines: [{ text, tone: "error" }],
});

export function runCommand(input: string, data: TerminalData): CommandResult {
  const trimmed = input.trim();
  if (!trimmed) return { lines: [] };
  const [name = "", ...args] = trimmed.split(/\s+/);
  const command = name.toLowerCase();
  const rest = args.join(" ");
  const { messages } = data;

  switch (command) {
    case "help": {
      const width = Math.max(...data.help.entries.map((e) => e.usage.length));
      return {
        lines: [
          { text: data.help.title, tone: "muted" },
          ...data.help.entries.map((entry) => ({
            text: `${entry.usage.padEnd(width + 2)}${entry.description}`,
          })),
        ],
      };
    }
    case "whoami":
      return { lines: data.whoami.map((text) => ({ text })) };
    case "projects":
      return {
        lines: [
          ...data.projects.list.flatMap((project) => [
            { text: project.title, href: project.href, branch: project.branch },
            { text: `  ${project.summary}`, tone: "muted" as const },
          ]),
          { text: data.projects.hint, tone: "muted" },
        ],
      };
    case "open": {
      if (!rest) return error(messages.openUsage);
      const project = findProject(data, rest);
      if (!project) {
        return error(
          fill(messages.unknownProject, {
            name: rest,
            list: data.projects.list.map((p) => p.slug).join(", "),
          }),
        );
      }
      return {
        lines: [{ text: fill(messages.opening, { name: project.title }) }],
        effect: { type: "navigate", href: project.href },
      };
    }
    case "cv":
      return {
        lines: [{ text: data.cv.message }],
        effect: { type: "download", href: data.cv.href },
      };
    case "contact":
      return {
        lines: [
          {
            text: data.contact.email,
            href: `mailto:${data.contact.email}`,
            copy: data.contact.email,
          },
          ...data.contact.links.map((link) => ({
            text: link.label,
            href: link.href,
          })),
        ],
      };
    case "stack":
      return { lines: [{ text: data.stack.join(" · ") }] };
    case "notes":
      if (data.notes.list.length === 0) {
        return { lines: [{ text: data.notes.empty, tone: "muted" }] };
      }
      return {
        lines: [
          ...data.notes.list.flatMap((note) => [
            { text: note.title, href: note.href },
            { text: `  ${note.date}`, tone: "muted" as const },
          ]),
          { text: data.notes.all.label, href: data.notes.all.href },
        ],
      };
    case "race":
      return {
        lines: [{ text: data.race.message }],
        effect: { type: "race", href: data.race.href },
      };
    case "match":
      return {
        lines: [{ text: data.match.message }],
        effect: { type: "match", href: data.match.href },
      };
    case "lang": {
      const target = rest.toLowerCase();
      const hrefs = data.lang.hrefs;
      if (!hrefs) return error(messages.langUnavailable);
      const href = hrefs[target];
      if (!href) return error(messages.langUsage);
      if (target === data.lang.current)
        return { lines: [{ text: messages.langSame }] };
      return { lines: [], effect: { type: "navigate", href } };
    }
    case "theme": {
      const target = rest.toLowerCase();
      if (!target)
        return { lines: [], effect: { type: "theme", preference: "toggle" } };
      const preference = themeArgs.find((value) => value === target);
      if (!preference) return error(messages.themeUsage);
      return { lines: [], effect: { type: "theme", preference } };
    }
    case "ask":
      if (!rest) return error(messages.askUsage);
      return {
        lines: [{ text: messages.askOpening }],
        effect: { type: "chat", question: rest },
      };
    case "clear":
      return { lines: [], effect: { type: "clear" } };
    case "exit":
      return { lines: [], effect: { type: "exit" } };
    case "sudo":
      return { lines: [{ text: messages.sudo }] };
    case "rm":
      return { lines: [{ text: messages.rm }] };
    case "coffee":
      return { lines: [{ text: messages.coffee }] };
    default:
      return error(fill(messages.notFound, { name }));
  }
}

export interface Completion {
  /** The new input. Unchanged when nothing or several things match. */
  value: string;
  /** Shown under the prompt when more than one thing matches. */
  options: string[];
}

function commonPrefix(values: readonly string[]): string {
  return values.reduce((prefix, value) => {
    let i = 0;
    while (i < prefix.length && prefix[i] === value[i]) i++;
    return prefix.slice(0, i);
  });
}

/** Tab: complete a command name, or the argument of open, lang and theme. */
export function complete(input: string, data: TerminalData): Completion {
  const match = /^(\S*)(\s+)?(\S*)$/.exec(input);
  if (!match) return { value: input, options: [] };
  const [, word = "", space, arg = ""] = match;

  let candidates: readonly string[];
  let typed: string;
  let before: string;
  if (space === undefined) {
    candidates = commandNames;
    typed = word.toLowerCase();
    before = "";
  } else {
    const byCommand: Record<string, readonly string[]> = {
      open: data.projects.list.map((project) => project.slug),
      lang: data.lang.hrefs ? Object.keys(data.lang.hrefs) : [],
      theme: themeArgs,
    };
    candidates = byCommand[word.toLowerCase()] ?? [];
    typed = arg.toLowerCase();
    before = `${word} `;
  }

  const found = candidates.filter((candidate) => candidate.startsWith(typed));
  if (found.length === 0) return { value: input, options: [] };
  if (found.length === 1) {
    const done = found[0] ?? "";
    // A finished command that takes an argument gets its space, ready for the next Tab.
    const suffix = before === "" ? " " : "";
    return { value: `${before}${done}${suffix}`, options: [] };
  }
  const prefix = commonPrefix(found);
  return {
    value: prefix.length > typed.length ? `${before}${prefix}` : input,
    options: [...found],
  };
}
