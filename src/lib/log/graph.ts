/**
 * Layout for a real commit graph, the way `git log --graph` draws it: one row per commit,
 * branches in columns next to main. Pure functions, used by the history explorer in the
 * browser and by the unit tests.
 */

export interface GraphCommit {
  oid: string;
  /** First parent first, as git stores them. */
  parents: readonly string[];
  /** ISO date; orders commits that do not depend on each other. */
  date: string;
}

/** A line from a column in one row to a column in the next row. */
export interface GraphLine {
  from: number;
  to: number;
  /** Drawn in the main line's colour rather than the branch colour. */
  main: boolean;
}

export interface GraphRow {
  column: number;
  main: boolean;
  /** More than one parent in the drawn graph. */
  merge: boolean;
  /** Lines into the next row. */
  lines: GraphLine[];
}

export interface GraphLayout {
  rows: GraphRow[];
  /** Widest row, in columns. */
  columns: number;
}

/**
 * Children before their parents, and among commits that are free to go next, the newest
 * first. This is `git log --date-order`; GitHub's order is usually the same, but a wrong
 * clock on one commit would otherwise draw a line upwards.
 */
export function topoOrder<T extends GraphCommit>(commits: readonly T[]): T[] {
  const byOid = new Map(commits.map((commit) => [commit.oid, commit]));
  const children = new Map<string, number>();
  for (const commit of commits) {
    for (const parent of new Set(commit.parents)) {
      if (byOid.has(parent)) {
        children.set(parent, (children.get(parent) ?? 0) + 1);
      }
    }
  }
  const ready = commits.filter((commit) => !children.has(commit.oid));
  const order: T[] = [];
  for (;;) {
    // Newest first; on a tie the one GitHub listed first.
    let pick: T | undefined;
    for (const commit of ready) {
      if (!pick || Date.parse(commit.date) > Date.parse(pick.date)) {
        pick = commit;
      }
    }
    if (!pick) return order;
    ready.splice(ready.indexOf(pick), 1);
    order.push(pick);
    for (const parent of new Set(pick.parents)) {
      const left = (children.get(parent) ?? 0) - 1;
      children.set(parent, left);
      const next = byOid.get(parent);
      if (left === 0 && next) ready.push(next);
    }
  }
}

function freeColumn(lanes: readonly (string | null)[]): number {
  const free = lanes.indexOf(null);
  return free === -1 ? lanes.length : free;
}

/**
 * Columns and lines for commits already in display order (children before parents).
 * Every column waits for one commit; a commit takes the first column waiting for it, so
 * main, which HEAD starts, stays in column 0. Parents outside the list are left out.
 */
export function layoutGraph(commits: readonly GraphCommit[]): GraphLayout {
  const position = new Map(commits.map((commit, row) => [commit.oid, row]));
  let lanes: (string | null)[] = [];
  let mains: boolean[] = [];
  let columns = 0;
  const rows: GraphRow[] = [];

  commits.forEach((commit, row) => {
    let column = lanes.indexOf(commit.oid);
    if (column === -1) {
      // A branch tip nothing above points to.
      column = freeColumn(lanes);
      lanes[column] = commit.oid;
      mains[column] = row === 0;
    }
    const main = mains[column] ?? false;
    const parents = [...new Set(commit.parents)].filter(
      (parent) => (position.get(parent) ?? -1) > row,
    );

    // Every column that waited for this commit ends in its node.
    const after = lanes.map((oid) => (oid === commit.oid ? null : oid));
    const afterMain = [...mains];
    const own: { lane: number; main: boolean }[] = [];

    const [first, ...others] = parents;
    if (first) {
      const waiting = after.indexOf(first);
      if (waiting === -1) {
        after[column] = first;
        afterMain[column] = main;
        own.push({ lane: column, main });
      } else {
        // The parent already has a column: this branch joins it.
        own.push({ lane: waiting, main });
      }
    }
    for (const parent of others) {
      let lane = after.indexOf(parent);
      if (lane === -1) {
        lane = freeColumn(after);
        after[lane] = parent;
        afterMain[lane] = false;
      }
      own.push({ lane, main: afterMain[lane] ?? false });
    }

    while (after.length > 0 && after.at(-1) === null) {
      after.pop();
      afterMain.length = after.length;
    }

    const next = commits[row + 1];
    const nextColumn = next ? after.indexOf(next.oid) : -1;
    const target = (lane: number) =>
      next && after[lane] === next.oid ? nextColumn : lane;

    const lines: GraphLine[] = [];
    if (next) {
      lanes.forEach((oid, lane) => {
        if (oid !== null && oid !== commit.oid) {
          lines.push({
            from: lane,
            to: target(lane),
            main: afterMain[lane] ?? false,
          });
        }
      });
      for (const line of own) {
        lines.push({ from: column, to: target(line.lane), main: line.main });
      }
    }

    columns = Math.max(columns, column + 1, lanes.length, after.length);
    rows.push({ column, main, merge: parents.length > 1, lines });
    lanes = after;
    mains = afterMain;
  });

  return { rows, columns };
}

/**
 * The graph of only the commits `keep` accepts, like `git log -- <path>`: a kept commit's
 * parent becomes the nearest kept commit down that parent's first-parent line.
 */
export function simplifyGraph<T extends GraphCommit>(
  commits: readonly T[],
  keep: (commit: T) => boolean,
): T[] {
  const byOid = new Map(commits.map((commit) => [commit.oid, commit]));
  const kept = new Set(commits.filter(keep).map((commit) => commit.oid));
  const nearest = (start: string): string | null => {
    let oid: string | undefined = start;
    const seen = new Set<string>();
    while (oid && !kept.has(oid) && !seen.has(oid)) {
      seen.add(oid);
      oid = byOid.get(oid)?.parents[0];
    }
    return oid && kept.has(oid) ? oid : null;
  };
  return commits
    .filter((commit) => kept.has(commit.oid))
    .map((commit) => {
      const parents = commit.parents
        .map(nearest)
        .filter((oid): oid is string => oid !== null);
      return { ...commit, parents: [...new Set(parents)] };
    });
}
