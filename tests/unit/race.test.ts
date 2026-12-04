import { describe, expect, it } from "vitest";
import recorded from "../../src/data/race-run.json";
import {
  parseRaceRun,
  raceDay,
  raceGeometry,
  raceWinner,
  scaleRace,
  summarizeRace,
  type RaceRun,
} from "../../src/lib/race";

const base = {
  repo: "https://github.com/eminahbabovich/SlotBook",
  commit: "7bbc64acdfa50a9127b6d47edfbc6ea57aca5d83",
  test: "backend/src/test/java/Test.java",
  testName: "Test.round",
  ranAt: "2026-12-04T10:46:07.068074100Z",
};
const run: RaceRun = parseRaceRun({
  ...base,
  requests: [
    { n: 1, status: 409, sentMs: 0, ms: 400 },
    { n: 2, status: 201, sentMs: 2, ms: 100 },
    { n: 3, status: 409, sentMs: 4, ms: 250.6 },
  ],
});

describe("parseRaceRun", () => {
  it("accepts the committed recording", () => {
    const real = parseRaceRun(recorded);
    expect(real.requests).toHaveLength(20);
    expect(summarizeRace(real)).toMatchObject({
      total: 20,
      accepted: 1,
      rejected: 19,
    });
  });

  it("rejects a response that arrives before its request left", () => {
    expect(() =>
      parseRaceRun({
        ...base,
        requests: [
          { n: 1, status: 201, sentMs: 50, ms: 10 },
          { n: 2, status: 409, sentMs: 0, ms: 20 },
        ],
      }),
    ).toThrow();
  });

  it("rejects a round without a booking", () => {
    expect(() =>
      parseRaceRun({
        ...base,
        requests: [
          { n: 1, status: 409, sentMs: 0, ms: 10 },
          { n: 2, status: 409, sentMs: 0, ms: 20 },
        ],
      }),
    ).toThrow();
  });

  it("rejects a short or missing commit hash", () => {
    expect(() =>
      parseRaceRun({ ...base, commit: "7bbc64a", requests: run.requests }),
    ).toThrow();
  });
});

describe("summarizeRace", () => {
  it("counts statuses and rounds the extremes", () => {
    expect(summarizeRace(run)).toEqual({
      total: 3,
      accepted: 1,
      rejected: 2,
      fastest: 100,
      slowest: 400,
    });
  });

  it("names the first 201 as the winner", () => {
    expect(raceWinner(run).n).toBe(2);
  });
});

describe("scaleRace", () => {
  it("ends the slowest response exactly at the end of the animation", () => {
    const timings = scaleRace(run, 2000);
    const ends = timings.map((t) => t.delay + t.duration);
    expect(Math.max(...ends)).toBe(2000);
  });

  it("keeps the real order of arrivals", () => {
    const timings = scaleRace(run, 2000);
    const end = (n: number) => {
      const t = timings.find((timing) => timing.n === n);
      return t ? t.delay + t.duration : NaN;
    };
    expect(end(2)).toBeLessThan(end(3));
    expect(end(3)).toBeLessThan(end(1));
    expect(timings.find((t) => t.n === 2)?.delay).toBe(10);
  });
});

describe("raceGeometry", () => {
  it.each(["across", "down"] as const)(
    "%s: one lane per request, only the winner reaches the node",
    (orientation) => {
      const geometry = raceGeometry(run, orientation);
      expect(geometry.lanes).toHaveLength(3);
      const winners = geometry.lanes.filter((lane) => lane.winner);
      expect(winners.map((lane) => lane.n)).toEqual([2]);
      expect(winners[0]?.d).toContain("C");
      for (const lane of geometry.lanes.filter((l) => !l.winner)) {
        expect(lane.d).not.toContain("C");
      }
    },
  );

  it("fits inside its view box", () => {
    for (const orientation of ["across", "down"] as const) {
      const g = raceGeometry(parseRaceRun(recorded), orientation);
      expect(g.node.x).toBeLessThan(g.width);
      expect(g.node.y).toBeLessThan(g.height);
      for (const lane of g.lanes) {
        expect(lane.end.x).toBeLessThanOrEqual(g.width);
        expect(lane.end.y).toBeLessThanOrEqual(g.height);
      }
    }
  });
});

describe("raceDay", () => {
  it("gives the day in the profile's time zone", () => {
    expect(raceDay(run, "Europe/Sarajevo")).toBe("2026-12-04");
    expect(
      raceDay({ ...run, ranAt: "2026-12-04T23:30:00Z" }, "Europe/Sarajevo"),
    ).toBe("2026-12-05");
  });
});
