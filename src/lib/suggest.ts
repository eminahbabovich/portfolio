/**
 * "Did you mean?" for the 404 page, the way git answers a mistyped command
 * ("The most similar command is …"). Pure, so it is unit tested; the page runs it in the
 * browser against the list of real paths written into it at build time.
 */

/** Lower case, no trailing slash, "/" for the root. */
function normalize(path: string): string {
  const trimmed = path.toLowerCase().replace(/\/+$/, "");
  return trimmed === "" ? "/" : trimmed;
}

function lastSegment(path: string): string {
  return path.split("/").filter(Boolean).at(-1) ?? "";
}

/**
 * Edit distance where swapping two neighbouring letters counts as one edit
 * ("projetcs" → "projects"), as git's own suggestion does.
 */
export function editDistance(a: string, b: string): number {
  const cols = b.length + 1;
  // One flat table, row by row: cell (i, j) is the distance between a[0..i) and b[0..j).
  const d: number[] = [];
  const at = (i: number, j: number) => d[i * cols + j] ?? 0;
  for (let i = 0; i <= a.length; i++) {
    for (let j = 0; j <= b.length; j++) {
      if (i === 0 || j === 0) {
        d[i * cols + j] = i + j;
        continue;
      }
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        at(i - 1, j) + 1,
        at(i, j - 1) + 1,
        at(i - 1, j - 1) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      d[i * cols + j] = best;
    }
  }
  return at(a.length, b.length);
}

/** How many edits still count as a typo of a word this long. */
function tolerance(length: number): number {
  return Math.max(1, Math.floor(length / 3));
}

/**
 * The real paths closest to a requested one, best first. A path matches when the whole
 * path is a few typos away, or when its last segment is ("/slotbok" → "/projects/slotbook/").
 * Returns nothing when no path is close, so the page shows no guess at all.
 */
export function similarPaths(
  requested: string,
  paths: readonly string[],
  limit = 3,
): string[] {
  const wanted = normalize(requested);
  const wantedLast = lastSegment(wanted);

  const scored: { path: string; score: number }[] = [];
  for (const path of paths) {
    const candidate = normalize(path);
    if (candidate === wanted) continue;

    const whole = editDistance(wanted, candidate);
    let score = whole <= tolerance(candidate.length) ? whole : Infinity;

    const last = lastSegment(candidate);
    if (last && wantedLast) {
      const partial = editDistance(wantedLast, last);
      // A matching last segment in the wrong folder ranks after a near-exact whole path.
      if (partial <= tolerance(last.length)) {
        score = Math.min(score, partial + 2);
      }
    }

    if (score !== Infinity) scored.push({ path, score });
  }

  return scored
    .sort((a, b) => a.score - b.score || a.path.length - b.path.length)
    .slice(0, limit)
    .map(({ path }) => path);
}
