/**
 * The race demo (PLAN.md, phase 9): one recorded round of SlotBook's concurrency test,
 * twenty requests for the same slot. Pure functions only, so parsing, the summary and the
 * drawing are unit tested; race.ts in components only plays the animation.
 */
import { z } from "astro/zod";

const request = z.object({
  /** Order in which the test submitted the request, 1 to 20. */
  n: z.number().int().positive(),
  status: z.number().int().min(100).max(599),
  /** When the request left, in ms after the test released all threads. */
  sentMs: z.number().nonnegative(),
  /** When its response arrived, in ms after the same moment. */
  ms: z.number().nonnegative(),
});

const raceRunSchema = z
  .object({
    repo: z.url({ protocol: /^https$/ }),
    commit: z.string().regex(/^[0-9a-f]{40}$/),
    /** Path of the test file in the repo. */
    test: z.string().min(1),
    testName: z.string().min(1),
    ranAt: z.iso.datetime({ offset: true }),
    requests: z.array(request).min(2),
  })
  .refine((run) => run.requests.every((r) => r.ms >= r.sentMs), {
    message: "a response cannot arrive before its request left",
  })
  .refine((run) => run.requests.some((r) => r.status === 201), {
    message: "the recorded round has no accepted booking",
  });

export type RaceRun = z.infer<typeof raceRunSchema>;
export type RaceRequest = RaceRun["requests"][number];

/** Fails loudly on a malformed recording: the demo never shows numbers it can't vouch for. */
export function parseRaceRun(input: unknown): RaceRun {
  return raceRunSchema.parse(input);
}

export interface RaceSummary {
  total: number;
  accepted: number;
  rejected: number;
  /** Rounded to whole milliseconds, as the result line prints them. */
  fastest: number;
  slowest: number;
}

export function summarizeRace(run: RaceRun): RaceSummary {
  const times = run.requests.map((r) => r.ms);
  const accepted = run.requests.filter((r) => r.status === 201).length;
  return {
    total: run.requests.length,
    accepted,
    rejected: run.requests.filter((r) => r.status === 409).length,
    fastest: Math.round(Math.min(...times)),
    slowest: Math.round(Math.max(...times)),
  };
}

/** The request that got the slot: the first 201 to come back. */
export function raceWinner(run: RaceRun): RaceRequest {
  const winners = run.requests
    .filter((r) => r.status === 201)
    .sort((a, b) => a.ms - b.ms);
  const winner = winners[0];
  if (!winner) throw new Error("race run without a 201");
  return winner;
}

export interface RaceTiming {
  n: number;
  /** When the line starts drawing, in ms of the animation. */
  delay: number;
  /** How long it takes to reach the end. */
  duration: number;
}

/**
 * Real times squeezed into an animation of `total` ms. The slowest response lands exactly
 * at the end, and every line keeps its real start and arrival relative to the others.
 */
export function scaleRace(run: RaceRun, total = 2000): RaceTiming[] {
  const slowest = Math.max(...run.requests.map((r) => r.ms));
  const scale = slowest > 0 ? total / slowest : 0;
  return run.requests.map((r) => ({
    n: r.n,
    delay: Math.round(r.sentMs * scale),
    duration: Math.max(1, Math.round((r.ms - r.sentMs) * scale)),
  }));
}

export type RaceOrientation = "across" | "down";

export interface RaceLane {
  n: number;
  status: number;
  winner: boolean;
  /** SVG path data for the line. */
  d: string;
  /** Where a rejected line stops: the tick is drawn here. */
  end: { x: number; y: number };
}

export interface RaceGeometry {
  width: number;
  height: number;
  lanes: RaceLane[];
  node: { x: number; y: number };
  /** Where the line of 409 ticks stands (x when across, y when down). */
  wall: number;
}

/**
 * Twenty parallel lanes run to a wall. Rejected requests stop there; the winner turns
 * into the PostgreSQL node with the same smooth curve the git graph uses for merges.
 * "across" runs left to right (desktop); "down" runs top to bottom with the node under
 * the lanes, for narrow screens.
 */
export function raceGeometry(
  run: RaceRun,
  orientation: RaceOrientation,
): RaceGeometry {
  const winner = raceWinner(run);
  const count = run.requests.length;
  const across = orientation === "across";
  // Lane spacing, the length of the straight part, and room for the curve and node.
  const gap = across ? 9 : 15;
  const pad = across ? 8 : 10;
  const straight = across ? 400 : 150;
  const curve = across ? 120 : 90;
  const spread = gap * (count - 1);
  const cross = spread + pad * 2;
  const along = straight + curve + (across ? 140 : 60);
  const middle = pad + spread / 2;
  const nodeAt = straight + curve;

  const point = (a: number, c: number) => (across ? `${a} ${c}` : `${c} ${a}`);
  const lanes = run.requests.map((r, index) => {
    const c = pad + index * gap;
    const isWinner = r.n === winner.n;
    let d = `M${point(0, c)} L${point(straight, c)}`;
    if (isWinner) {
      const bend = straight + curve / 2;
      d += ` C${point(bend, c)} ${point(bend, middle)} ${point(nodeAt, middle)}`;
    }
    const end = across ? { x: straight, y: c } : { x: c, y: straight };
    return { n: r.n, status: r.status, winner: isWinner, d, end };
  });

  return {
    width: across ? along : cross,
    height: across ? cross : along,
    lanes,
    node: across ? { x: nodeAt, y: middle } : { x: middle, y: nodeAt },
    wall: straight,
  };
}

/** The calendar day the round ran on, in the given zone: "2026-12-04". */
export function raceDay(run: RaceRun, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(run.ranAt));
}
