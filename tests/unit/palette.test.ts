import { describe, expect, it } from "vitest";
import { buildPaletteData, type PaletteData } from "../../src/lib/palette";

const projects = [
  { slug: "slotbook", title: "SlotBook" },
  { slug: "roomsplit", title: "RoomSplit" },
];

function find(data: PaletteData, id: string) {
  const item = data.groups.flatMap((g) => g.items).find((i) => i.id === id);
  if (!item) throw new Error(`no item ${id}`);
  return item;
}

describe("buildPaletteData", () => {
  const en = buildPaletteData({
    locale: "en",
    pathname: "/projects/slotbook/",
    translated: true,
    projects,
    hasNotes: true,
  });
  const bs = buildPaletteData({
    locale: "bs",
    pathname: "/bs/about/",
    translated: true,
    projects,
    hasNotes: true,
  });

  it("offers the race demo, falling back to the case study", () => {
    expect(find(en, "race")).toMatchObject({
      label: "Run the race",
      keywords: ["Pokreni trku"],
      run: { type: "race", href: "/projects/slotbook/#race" },
    });
  });

  it("offers the job ad comparison", () => {
    expect(find(en, "match")).toMatchObject({
      label: "Compare a job ad",
      keywords: ["Uporedi oglas za posao"],
      run: { type: "match", href: "/#match" },
    });
  });

  it("links pages and projects in the page's language", () => {
    expect(find(en, "about").run).toEqual({
      type: "navigate",
      href: "/about/",
    });
    expect(find(bs, "project-slotbook").run).toEqual({
      type: "navigate",
      href: "/bs/projects/slotbook/",
    });
  });

  it("finds an action by its name in the other language too", () => {
    const cv = find(en, "download-cv");
    expect(cv.label).toBe("Download CV");
    expect(cv.keywords).toContain("Preuzmi CV");
    expect(find(bs, "theme-dark").keywords).toContain("Switch to dark theme");
  });

  it("switches language on the same page", () => {
    expect(find(en, "lang-bs").run).toEqual({
      type: "navigate",
      href: "/bs/projects/slotbook/",
    });
    expect(find(bs, "lang-en").run).toEqual({
      type: "navigate",
      href: "/about/",
    });
    expect(find(en, "lang-bs").keywords).toEqual(
      expect.arrayContaining(["Bosanski", "language", "jezik"]),
    );
  });

  it("downloads the CV in the page's language", () => {
    expect(find(bs, "download-cv").run).toEqual({
      type: "download",
      href: "/cv/emin-ahbabovic-cv-bs.pdf",
    });
  });

  it("has no language switch on a page without a translation", () => {
    const notFound = buildPaletteData({
      locale: "en",
      pathname: "/404/",
      translated: false,
      projects,
      hasNotes: false,
    });
    const ids = notFound.groups.flatMap((g) => g.items).map((i) => i.id);
    expect(ids).not.toContain("lang-bs");
  });

  it("lists the notes page only once a note is published", () => {
    expect(find(bs, "notes").run).toEqual({
      type: "navigate",
      href: "/bs/notes/",
    });
    const none = buildPaletteData({
      locale: "en",
      pathname: "/",
      translated: true,
      projects,
      hasNotes: false,
    });
    const ids = none.groups.flatMap((g) => g.items).map((i) => i.id);
    expect(ids).not.toContain("notes");
  });

  it("gives every item a unique id and a label", () => {
    const items = en.groups.flatMap((g) => g.items);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const item of items) expect(item.label.trim()).not.toBe("");
  });
});
