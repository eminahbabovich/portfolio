import { describe, expect, it } from "vitest";
import { normalize, paletteScore } from "../../src/lib/palette-search";

describe("normalize", () => {
  it("drops case and Bosnian diacritics", () => {
    expect(normalize("Pročitaj ŠĆŽ")).toBe("procitaj scz");
    expect(normalize("Đak")).toBe("djak");
  });
});

describe("paletteScore", () => {
  it("shows everything for an empty search", () => {
    expect(paletteScore("", "About", [])).toBe(1);
  });

  it("ranks a label that starts with the search above one that contains it", () => {
    const starts = paletteScore("cv", "CV", []);
    const contains = paletteScore("cv", "Download CV", []);
    expect(starts).toBeGreaterThan(contains);
    expect(contains).toBeGreaterThan(0);
  });

  it("matches the other language through keywords, below a label match", () => {
    const keyword = paletteScore("preuzmi", "Download CV", ["Preuzmi CV"]);
    expect(keyword).toBeGreaterThan(0);
    expect(keyword).toBeLessThan(paletteScore("download", "Download CV", []));
  });

  it("does not match scattered letters", () => {
    expect(paletteScore("tema", "O meni", ["About"])).toBe(0);
    expect(paletteScore("tema", "Prebaci na tamnu temu", ["tema"])).toBe(0.7);
  });

  it("finds every typed word, in any order", () => {
    expect(paletteScore("theme dark", "Switch to dark theme", [])).toBe(0.5);
    expect(paletteScore("dark blue", "Switch to dark theme", [])).toBe(0);
  });

  it("ignores diacritics in what is typed", () => {
    expect(paletteScore("procitaj", "Pročitaj ovu stranicu", [])).toBe(1);
  });
});
