import { describe, expect, it } from "vitest";
import { editDistance, similarPaths } from "../../src/lib/suggest";

describe("editDistance", () => {
  it("counts insertions, deletions and substitutions", () => {
    expect(editDistance("slotbok", "slotbook")).toBe(1);
    expect(editDistance("cv", "")).toBe(2);
    expect(editDistance("about", "abort")).toBe(1);
  });

  it("counts two swapped neighbours as one edit", () => {
    expect(editDistance("projetcs", "projects")).toBe(1);
  });
});

describe("similarPaths", () => {
  const paths = [
    "/",
    "/projects/",
    "/projects/slotbook/",
    "/projects/roomsplit/",
    "/log/slotbook/",
    "/about/",
    "/cv/",
    "/notes/",
  ];

  it("finds a path with typos in it", () => {
    expect(similarPaths("/projetcs/slotbok", paths)).toEqual([
      "/projects/slotbook/",
      "/log/slotbook/",
    ]);
  });

  it("finds a page by its last segment in the wrong folder", () => {
    expect(similarPaths("/roomsplit", paths)).toEqual(["/projects/roomsplit/"]);
  });

  it("ignores case and trailing slashes", () => {
    expect(similarPaths("/ABUOT/", paths)).toEqual(["/about/"]);
  });

  it("puts the closest path first and stops at the limit", () => {
    const result = similarPaths("/note", paths, 1);
    expect(result).toEqual(["/notes/"]);
  });

  it("returns nothing when no path is close", () => {
    expect(similarPaths("/wp-admin/setup.php", paths)).toEqual([]);
  });

  it("does not suggest the page that was asked for", () => {
    expect(similarPaths("/cv/", paths)).not.toContain("/cv/");
  });
});
