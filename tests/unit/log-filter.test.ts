import { describe, expect, it } from "vitest";
import {
  countByDay,
  dayOf,
  emptyFilter,
  gitCommand,
  isFiltered,
  matchesFilter,
} from "../../src/lib/log/filter";

const areas = ["src", "tests", "scripts"];
const commit = {
  message: "fix: ivice polja za unos s kontrastom 3:1",
  // 23:39 UTC is already the next day in Sarajevo.
  date: "2026-11-30T23:39:00Z",
  areas: 0b011,
};

describe("dayOf", () => {
  it("counts days in Sarajevo, where the commits were made", () => {
    expect(dayOf("2026-11-30T23:39:00Z")).toBe("2026-12-01");
    expect(dayOf("2026-11-30T22:59:00Z")).toBe("2026-11-30");
  });
});

describe("matchesFilter", () => {
  it("keeps everything without a filter", () => {
    expect(isFiltered(emptyFilter)).toBe(false);
    expect(matchesFilter(commit, emptyFilter)).toBe(true);
  });

  it("searches the message in any case", () => {
    expect(matchesFilter(commit, { ...emptyFilter, grep: "KONTRAST" })).toBe(
      true,
    );
    expect(matchesFilter(commit, { ...emptyFilter, grep: "deploy" })).toBe(
      false,
    );
    expect(matchesFilter(commit, { ...emptyFilter, grep: "   " })).toBe(true);
  });

  it("keeps a commit that changed any of the chosen folders", () => {
    expect(matchesFilter(commit, { ...emptyFilter, areas: 0b010 })).toBe(true);
    expect(matchesFilter(commit, { ...emptyFilter, areas: 0b100 })).toBe(false);
    expect(matchesFilter(commit, { ...emptyFilter, areas: 0b110 })).toBe(true);
  });

  it("keeps a commit from the chosen day", () => {
    expect(matchesFilter(commit, { ...emptyFilter, day: "2026-12-01" })).toBe(
      true,
    );
    expect(matchesFilter(commit, { ...emptyFilter, day: "2026-11-30" })).toBe(
      false,
    );
  });
});

describe("gitCommand", () => {
  it("starts as the plain graph", () => {
    expect(gitCommand(emptyFilter, areas).join(" ")).toBe(
      "git log --graph --oneline",
    );
  });

  it("adds -i --grep, quoting text with spaces", () => {
    expect(gitCommand({ ...emptyFilter, grep: "lock" }, areas)).toEqual([
      "git",
      "log",
      "--graph",
      "--oneline",
      "-i",
      "--grep=lock",
    ]);
    expect(
      gitCommand({ ...emptyFilter, grep: ' say "hi" ' }, areas).at(-1),
    ).toBe('--grep="say \\"hi\\""');
  });

  it("adds -F when the text has regex characters", () => {
    expect(
      gitCommand({ ...emptyFilter, grep: "3:1 (AA)" }, areas).join(" "),
    ).toBe('git log --graph --oneline -i -F --grep="3:1 (AA)"');
  });

  it("adds the day and the folders after --", () => {
    expect(
      gitCommand({ grep: "", areas: 0b101, day: "2026-11-14" }, [
        "backend",
        "frontend",
        "docs",
      ]).join(" "),
    ).toBe(
      'git log --graph --oneline --since="2026-11-14 00:00" --until="2026-11-14 23:59" -- backend/ docs/',
    );
  });
});

describe("countByDay", () => {
  it("lists every day from the first to the last, gaps included", () => {
    expect(
      countByDay([
        { date: "2026-11-14T08:00:00Z" },
        { date: "2026-11-14T09:00:00Z" },
        { date: "2026-11-16T10:00:00Z" },
      ]),
    ).toEqual([
      { day: "2026-11-14", count: 2 },
      { day: "2026-11-15", count: 0 },
      { day: "2026-11-16", count: 1 },
    ]);
  });

  it("crosses a month", () => {
    expect(
      countByDay([
        { date: "2026-11-30T10:00:00Z" },
        { date: "2026-12-01T10:00:00Z" },
      ]).map((d) => d.day),
    ).toEqual(["2026-11-30", "2026-12-01"]);
  });

  it("is empty without commits", () => {
    expect(countByDay([])).toEqual([]);
  });
});
