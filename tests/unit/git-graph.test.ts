import { describe, expect, it } from "vitest";
import { layoutGraph, type GraphNode } from "../../src/lib/git-graph";

const metrics = { main: 40, lane: 22, curve: 28 };

const page: GraphNode[] = [
  { kind: "head", lane: 0, y: 100, row: 0 },
  { kind: "fork", lane: 0, y: 700, branch: "slotbook", row: 1 },
  { kind: "commit", lane: 1, y: 1200, branch: "slotbook", row: 2 },
  { kind: "commit", lane: 1, y: 1240, branch: "slotbook", row: 3 },
  { kind: "merge", lane: 0, y: 1280, branch: "slotbook", row: 4 },
];

describe("layoutGraph", () => {
  it("runs main from HEAD to the last node on it", () => {
    expect(layoutGraph(page, metrics).main).toBe("M 40 100 V 1280");
  });

  it("puts each lane at its own x and draws no dot for the fork", () => {
    const { dots } = layoutGraph(page, metrics);
    expect(dots.map((dot) => [dot.kind, dot.x, dot.y, dot.branch])).toEqual([
      ["head", 40, 100, undefined],
      ["commit", 62, 1200, "slotbook"],
      ["commit", 62, 1240, "slotbook"],
      ["merge", 40, 1280, undefined],
    ]);
  });

  it("leaves main and rejoins it with smooth curves", () => {
    const [branch] = layoutGraph(page, metrics).branches;
    expect(branch?.branch).toBe("slotbook");
    expect(branch?.d).toBe(
      "M 40 700 C 40 714 62 714 62 728 V 1240 V 1252 C 62 1266 40 1266 40 1280",
    );
  });

  it("does not curve past a commit row right under the fork", () => {
    const tight = layoutGraph(
      [
        { kind: "fork", lane: 0, y: 0, branch: "x", row: 0 },
        { kind: "commit", lane: 1, y: 10, branch: "x", row: 1 },
      ],
      metrics,
    );
    expect(tight.branches[0]?.d).toBe("M 40 0 C 40 5 62 5 62 10 V 10");
  });

  it("orders nodes by height and draws nothing for an empty page", () => {
    expect(layoutGraph([...page].reverse(), metrics).dots[0]?.kind).toBe(
      "head",
    );
    expect(layoutGraph([], metrics)).toEqual({
      main: "",
      branches: [],
      dots: [],
    });
  });
});
