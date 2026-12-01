import { describe, expect, it } from "vitest";
import {
  layoutGraph,
  simplifyGraph,
  topoOrder,
  type GraphCommit,
} from "../../src/lib/log/graph";
import { portfolioLog } from "../e2e/fixtures/log";

const commit = (
  oid: string,
  parents: string[],
  date = "2026-11-30T12:00:00Z",
): GraphCommit => ({ oid, parents, date });

describe("topoOrder", () => {
  it("keeps GitHub's order when it is already newest first", () => {
    const commits = [
      commit("c", ["b"], "2026-11-30T12:00:00Z"),
      commit("b", ["a"], "2026-11-30T11:00:00Z"),
      commit("a", [], "2026-11-30T10:00:00Z"),
    ];
    expect(topoOrder(commits).map((c) => c.oid)).toEqual(["c", "b", "a"]);
  });

  it("puts a child above its parent even when the child's clock was behind", () => {
    const commits = [
      commit("parent", [], "2026-11-30T12:00:00Z"),
      commit("child", ["parent"], "2026-11-30T09:00:00Z"),
    ];
    expect(topoOrder(commits).map((c) => c.oid)).toEqual(["child", "parent"]);
  });

  it("orders the commits of two branches by date until they meet", () => {
    const commits = [
      commit("merge", ["main2", "side2"], "2026-11-30T15:00:00Z"),
      commit("main2", ["base"], "2026-11-30T12:00:00Z"),
      commit("side2", ["side1"], "2026-11-30T14:00:00Z"),
      commit("side1", ["base"], "2026-11-30T11:00:00Z"),
      commit("base", [], "2026-11-30T10:00:00Z"),
    ];
    expect(topoOrder(commits).map((c) => c.oid)).toEqual([
      "merge",
      "side2",
      "main2",
      "side1",
      "base",
    ]);
  });

  it("returns every commit once", () => {
    const ordered = topoOrder(portfolioLog.log.commits);
    expect(new Set(ordered.map((c) => c.oid)).size).toBe(
      portfolioLog.log.commits.length,
    );
  });
});

describe("layoutGraph", () => {
  it("draws a straight line for a history without branches", () => {
    const layout = layoutGraph([
      commit("c", ["b"]),
      commit("b", ["a"]),
      commit("a", []),
    ]);
    expect(layout.columns).toBe(1);
    expect(layout.rows.map((row) => row.column)).toEqual([0, 0, 0]);
    expect(layout.rows[0]?.lines).toEqual([{ from: 0, to: 0, main: true }]);
    expect(layout.rows[2]?.lines).toEqual([]);
  });

  it("opens a branch at a merge and joins it back where it started", () => {
    const layout = layoutGraph([
      commit("merge", ["base", "side"]),
      commit("side", ["base"]),
      commit("base", []),
    ]);
    expect(layout.columns).toBe(2);
    expect(layout.rows).toEqual([
      {
        column: 0,
        main: true,
        merge: true,
        lines: [
          { from: 0, to: 0, main: true },
          { from: 0, to: 1, main: false },
        ],
      },
      {
        column: 1,
        main: false,
        merge: false,
        lines: [
          { from: 0, to: 0, main: true },
          { from: 1, to: 0, main: false },
        ],
      },
      { column: 0, main: true, merge: false, lines: [] },
    ]);
  });

  it("ends lines at parents that are not in the list", () => {
    const layout = layoutGraph([commit("b", ["a"]), commit("a", ["older"])]);
    expect(layout.rows[1]?.lines).toEqual([]);
    expect(layout.rows[1]?.merge).toBe(false);
  });

  it("starts a second tip in its own column", () => {
    const layout = layoutGraph([
      commit("main", ["base"]),
      commit("tip", ["base"]),
      commit("base", []),
    ]);
    expect(layout.rows.map((row) => row.column)).toEqual([0, 1, 0]);
    expect(layout.rows[1]?.main).toBe(false);
  });

  it("lays out this site's real history: pull request #10 as a branch next to main", () => {
    const commits = topoOrder(portfolioLog.log.commits);
    const layout = layoutGraph(commits);
    expect(layout.columns).toBe(2);
    expect(commits[0]?.message).toMatch(/^Merge pull request #10/);
    expect(layout.rows[0]).toMatchObject({
      column: 0,
      main: true,
      merge: true,
    });
    // The seventeen commits of the redesign sit on the branch.
    const branch = layout.rows.slice(1, 18);
    expect(branch.every((row) => row.column === 1 && !row.main)).toBe(true);
    // Merge #9 is back on main.
    expect(commits[18]?.message).toMatch(/^Merge pull request #9/);
    expect(layout.rows[18]).toMatchObject({ column: 0, main: true });
  });
});

describe("simplifyGraph", () => {
  it("joins kept commits across the ones it leaves out", () => {
    const commits = [
      commit("d", ["c"]),
      commit("c", ["b"]),
      commit("b", ["a"]),
      commit("a", []),
    ];
    const kept = simplifyGraph(commits, (c) => c.oid === "d" || c.oid === "b");
    expect(kept).toEqual([commit("d", ["b"]), commit("b", [])]);
  });

  it("keeps the order and drops duplicate parents", () => {
    const commits = [
      commit("merge", ["main", "side"]),
      commit("main", ["base"]),
      commit("side", ["base"]),
      commit("base", []),
    ];
    const kept = simplifyGraph(
      commits,
      (c) => c.oid !== "main" && c.oid !== "side",
    );
    expect(kept).toEqual([commit("merge", ["base"]), commit("base", [])]);
  });
});
