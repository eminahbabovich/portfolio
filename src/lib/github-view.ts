/** What the GitHub card shows, computed from the snapshot. No DOM, so it is unit tested. */
import { intlLocale } from "../i18n/intl";
import type { GithubSnapshot } from "./github";

/** About six months: a year would leave 6 px cells in a 350 px card. */
export const HEATMAP_WEEKS = 26;

export interface HeatmapDay {
  date: string;
  count: number;
  level: number;
}

export interface Heatmap {
  /** One column per week, Sunday first; null for days after the last one. */
  columns: (HeatmapDay | null)[][];
  /** Contributions in the shown weeks. */
  total: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function recentWeeks(
  snapshot: Pick<GithubSnapshot, "start" | "counts" | "levels">,
  weeks = HEATMAP_WEEKS,
): Heatmap {
  const start = Date.parse(`${snapshot.start}T00:00:00Z`);
  const allColumns = Math.ceil(snapshot.counts.length / 7);
  const first = Math.max(0, allColumns - weeks);
  const columns: (HeatmapDay | null)[][] = [];
  let total = 0;
  for (let column = first; column < allColumns; column++) {
    const days: (HeatmapDay | null)[] = [];
    for (let row = 0; row < 7; row++) {
      const index = column * 7 + row;
      const count = snapshot.counts[index];
      if (count === undefined) {
        days.push(null);
        continue;
      }
      total += count;
      days.push({
        date: new Date(start + index * DAY_MS).toISOString().slice(0, 10),
        count,
        level: snapshot.levels[index] ?? 0,
      });
    }
    columns.push(days);
  }
  return { columns, total };
}

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * DAY_MS],
  ["month", 30 * DAY_MS],
  ["week", 7 * DAY_MS],
  ["day", DAY_MS],
  ["hour", 60 * 60 * 1000],
  ["minute", 60 * 1000],
];

/** "2 hours ago", "prije 3 dana", "yesterday". Anything under a minute is one minute. */
export function relativeTime(iso: string, now: Date, locale: string): string {
  const elapsed = Math.max(0, now.getTime() - Date.parse(iso));
  const format = new Intl.RelativeTimeFormat(intlLocale(locale), {
    numeric: "auto",
  });
  for (const [unit, size] of units) {
    if (elapsed >= size)
      return format.format(-Math.floor(elapsed / size), unit);
  }
  return format.format(-1, "minute");
}

/** Cell size and gap in SVG units; the card reserves this aspect ratio before data arrives. */
export const HEATMAP_CELL = 10;
export const HEATMAP_GAP = 3;
export const HEATMAP_SIZE = {
  width: HEATMAP_WEEKS * (HEATMAP_CELL + HEATMAP_GAP) - HEATMAP_GAP,
  height: 7 * (HEATMAP_CELL + HEATMAP_GAP) - HEATMAP_GAP,
} as const;

/** The commit hash from a GitHub commit URL (…/commit/<sha>), or null if there is none. */
export function commitHash(url: string): string | null {
  return (
    /\/commit\/([0-9a-f]{7,40})(?:[/?#]|$)/i.exec(url)?.[1]?.toLowerCase() ??
    null
  );
}
