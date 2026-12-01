/**
 * Filters of the history explorer and the git command that gives the same list. Pure, so
 * the command on the page can be unit tested against what the filter keeps.
 */

export interface LogFilter {
  /** Text the commit message must contain, any case. */
  grep: string;
  /** Bit i set: keep commits that changed areas[i]. No bits: every area. */
  areas: number;
  /** One day, YYYY-MM-DD in TIME_ZONE, or null for all days. */
  day: string | null;
}

export const emptyFilter: LogFilter = { grep: "", areas: 0, day: null };

/** Days are counted where the commits were written. */
export const TIME_ZONE = "Europe/Sarajevo";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD of an ISO date in TIME_ZONE. */
export function dayOf(iso: string): string {
  return dayFormat.format(new Date(iso));
}

export interface FilterableCommit {
  message: string;
  date: string;
  areas: number;
}

export function isFiltered(filter: LogFilter): boolean {
  return filter.grep.trim() !== "" || filter.areas !== 0 || filter.day !== null;
}

export function matchesFilter(
  commit: FilterableCommit,
  filter: LogFilter,
): boolean {
  const grep = filter.grep.trim().toLowerCase();
  if (grep && !commit.message.toLowerCase().includes(grep)) return false;
  if (filter.areas && (commit.areas & filter.areas) === 0) return false;
  if (filter.day && dayOf(commit.date) !== filter.day) return false;
  return true;
}

function shellQuote(value: string): string {
  if (/^[\w./:=-]+$/.test(value)) return value;
  return `"${value.replace(/["\\$`]/g, (char) => `\\${char}`)}"`;
}

/**
 * The git command that lists the same commits: `-i` because the search ignores case,
 * `-F` only when the text has characters a regex would read differently.
 */
export function gitCommand(
  filter: LogFilter,
  areas: readonly string[],
): string[] {
  const parts = ["git", "log", "--graph", "--oneline"];
  const grep = filter.grep.trim();
  if (grep) {
    parts.push("-i");
    if (/[.*+?^${}()|[\]\\]/.test(grep)) parts.push("-F");
    parts.push(`--grep=${shellQuote(grep)}`);
  }
  if (filter.day) {
    parts.push(
      `--since=${shellQuote(`${filter.day} 00:00`)}`,
      `--until=${shellQuote(`${filter.day} 23:59`)}`,
    );
  }
  const paths = areas.filter((_, index) => filter.areas & (1 << index));
  if (paths.length > 0) parts.push("--", ...paths.map((path) => `${path}/`));
  return parts;
}

export interface DayCount {
  day: string;
  count: number;
}

/**
 * Commits per day from the first to the last, days without commits included, so the
 * activity strip keeps real gaps.
 */
export function countByDay(commits: readonly { date: string }[]): DayCount[] {
  const counts = new Map<string, number>();
  for (const commit of commits) {
    const day = dayOf(commit.date);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const days = [...counts.keys()].sort();
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return [];
  const result: DayCount[] = [];
  // Noon UTC never crosses a date line in Europe, so adding a day is safe.
  for (
    let cursor = new Date(`${first}T12:00:00Z`);
    cursor.toISOString().slice(0, 10) <= last;
    cursor = new Date(cursor.getTime() + 86_400_000)
  ) {
    const day = cursor.toISOString().slice(0, 10);
    result.push({ day, count: counts.get(day) ?? 0 });
  }
  return result;
}
