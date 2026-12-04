import { describe, expect, it } from "vitest";
import {
  commandNames,
  complete,
  fill,
  runCommand,
} from "../../src/components/terminal/commands";
import { profile } from "../../src/data/profile";
import { buildTerminalData } from "../../src/lib/terminal";

const projects = [
  {
    slug: "slotbook",
    title: "SlotBook",
    summary: "Booking.",
    branch: "slotbook",
  },
  {
    slug: "roomsplit",
    title: "RoomSplit",
    summary: "Expenses.",
    branch: "roomsplit",
  },
];
const en = buildTerminalData({
  locale: "en",
  pathname: "/about/",
  translated: true,
  projects,
  notes: [],
});
const bs = buildTerminalData({
  locale: "bs",
  pathname: "/bs/projects/slotbook/",
  translated: true,
  projects,
  notes: [],
});
const text = (input: string, data = en) =>
  runCommand(input, data).lines.map((line) => line.text);

describe("runCommand", () => {
  it("ignores an empty line", () => {
    expect(runCommand("   ", en)).toEqual({ lines: [] });
  });

  it("help lists every visible command with a description", () => {
    const lines = text("help").join("\n");
    for (const name of commandNames) expect(lines).toContain(name);
    expect(lines).not.toContain("sudo");
  });

  it("is case insensitive and ignores extra spaces", () => {
    expect(text("  WHOAMI ")).toEqual(text("whoami"));
    expect(text("whoami")[0]).toBe(profile.name);
  });

  it("lists projects as links to their case studies, in their branch colour", () => {
    const lines = runCommand("projects", bs).lines;
    expect(lines).toContainEqual({
      text: "SlotBook",
      href: "/bs/projects/slotbook/",
      branch: "slotbook",
    });
  });

  it("opens a project by slug or title", () => {
    expect(runCommand("open slotbook", en).effect).toEqual({
      type: "navigate",
      href: "/projects/slotbook/",
    });
    expect(runCommand("open RoomSplit", en).effect).toEqual({
      type: "navigate",
      href: "/projects/roomsplit/",
    });
  });

  it("explains a wrong or missing project and lists the right ones", () => {
    const unknown = runCommand("open todo", en).lines[0];
    expect(unknown?.tone).toBe("error");
    expect(unknown?.text).toContain("slotbook, roomsplit");
    expect(runCommand("open", en).lines[0]?.text).toMatch(/^Usage: open/);
  });

  it("race plays the demo, or opens it in the case study", () => {
    const result = runCommand("race", bs);
    expect(result.lines[0]?.text).toBe("Puštam trku.");
    expect(result.effect).toEqual({
      type: "race",
      href: "/bs/projects/slotbook/#race",
    });
  });

  it("match opens the job ad comparison on the home page", () => {
    expect(runCommand("match", en)).toEqual({
      lines: [{ text: "Opening the job ad comparison." }],
      effect: { type: "match", href: "/#match" },
    });
    expect(runCommand("match", bs).effect).toEqual({
      type: "match",
      href: "/bs/#match",
    });
  });

  it("downloads the CV in the page's language", () => {
    expect(runCommand("cv", bs).effect).toEqual({
      type: "download",
      href: "/cv/emin-ahbabovic-cv-bs.pdf",
    });
  });

  it("contact offers to copy the email", () => {
    const [email] = runCommand("contact", en).lines;
    expect(email).toMatchObject({
      text: profile.email,
      copy: profile.email,
      href: `mailto:${profile.email}`,
    });
  });

  it("switches language on the same page", () => {
    expect(runCommand("lang bs", en).effect).toEqual({
      type: "navigate",
      href: "/bs/about/",
    });
    expect(runCommand("lang en", bs).effect).toEqual({
      type: "navigate",
      href: "/projects/slotbook/",
    });
    expect(runCommand("lang bs", bs).effect).toBeUndefined();
    expect(runCommand("lang de", en).lines[0]?.tone).toBe("error");
  });

  it("has no language switch on a page without a translation", () => {
    const notFound = buildTerminalData({
      locale: "en",
      pathname: "/404/",
      translated: false,
      projects,
      notes: [],
    });
    expect(runCommand("lang bs", notFound).lines[0]?.tone).toBe("error");
  });

  it("says there are no notes yet, then lists them as links", () => {
    expect(runCommand("notes", bs).lines).toEqual([
      { text: "Još nema objavljenih bilješki.", tone: "muted" },
    ]);
    const withNote = buildTerminalData({
      locale: "bs",
      pathname: "/bs/",
      translated: true,
      projects,
      notes: [
        { title: "Prva", date: "3. decembra 2026.", href: "/bs/notes/prva/" },
      ],
    });
    expect(runCommand("notes", withNote).lines).toEqual([
      { text: "Prva", href: "/bs/notes/prva/" },
      { text: "  3. decembra 2026.", tone: "muted" },
      { text: "Sve bilješke", href: "/bs/notes/" },
    ]);
  });

  it("toggles or sets the theme", () => {
    expect(runCommand("theme", en).effect).toEqual({
      type: "theme",
      preference: "toggle",
    });
    expect(runCommand("theme system", en).effect).toEqual({
      type: "theme",
      preference: "system",
    });
    expect(runCommand("theme blue", en).lines[0]?.tone).toBe("error");
  });

  it("ask needs a question and hands it to the assistant", () => {
    expect(runCommand("ask", en).lines[0]?.tone).toBe("error");
    expect(runCommand("ask what is SlotBook?", bs).effect).toEqual({
      type: "chat",
      question: "what is SlotBook?",
    });
  });

  it("clear and exit only have effects", () => {
    expect(runCommand("clear", en)).toEqual({
      lines: [],
      effect: { type: "clear" },
    });
    expect(runCommand("exit", en).effect).toEqual({ type: "exit" });
  });

  it("answers the jokes without listing them", () => {
    expect(text("sudo rm -rf /")[0]).toContain("sudo");
    expect(text("rm -rf /")[0]).toContain("Permission denied");
    expect(text("coffee", bs)[0]).toContain("418");
  });

  it("names an unknown command and points to help", () => {
    const [line] = runCommand("ls -la", bs).lines;
    expect(line).toEqual({
      text: "komanda ne postoji: ls. Upiši help da vidiš komande.",
      tone: "error",
    });
  });
});

describe("complete", () => {
  it("finishes a command and adds a space", () => {
    expect(complete("who", en)).toEqual({ value: "whoami ", options: [] });
  });

  it("lists the options when several commands match", () => {
    expect(complete("c", en)).toEqual({
      value: "c",
      options: ["cv", "contact", "clear"],
    });
  });

  it("extends to the shared prefix", () => {
    expect(complete("con", en).value).toBe("contact ");
    expect(complete("p", en).value).toBe("projects ");
  });

  it("completes the arguments of open, lang and theme", () => {
    expect(complete("open s", en).value).toBe("open slotbook");
    expect(complete("lang b", en).value).toBe("lang bs");
    expect(complete("theme ", en).options).toEqual(["light", "dark", "system"]);
  });

  it("leaves input alone when nothing matches", () => {
    expect(complete("xyz", en)).toEqual({ value: "xyz", options: [] });
    expect(complete("cv x", en)).toEqual({ value: "cv x", options: [] });
  });
});

describe("fill", () => {
  it("replaces known placeholders and keeps unknown ones", () => {
    expect(fill("{a} and {b}", { a: "x" })).toBe("x and {b}");
  });
});
