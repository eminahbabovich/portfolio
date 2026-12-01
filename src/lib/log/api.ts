/**
 * What /api/log/<slug> and /api/log/<slug>/<oid> answer, with the outside world passed in
 * so the rules can be unit tested without GitHub, KV or the rate limiter.
 */
import { findLogRepo, type LogRepo } from "../../data/repos";
import type { LogFiles } from "./files";
import type { LogResult } from "./github";

export interface ApiAnswer {
  status: number;
  body: unknown;
  /** none: never cached; short: a few minutes at the edge; forever: never changes. */
  cache: "none" | "short" | "forever";
}

const error = (status: number, message: string): ApiAnswer => ({
  status,
  body: { message },
  cache: "none",
});

const unknownRepo = () =>
  error(404, "There is no history for that repository on this site.");
const githubDown = () =>
  error(503, "GitHub is not answering right now. Try again in a minute.");

export async function answerLog(
  slug: string,
  deps: { getLog: (repo: LogRepo) => Promise<LogResult | null> },
): Promise<ApiAnswer> {
  const repo = findLogRepo(slug);
  if (!repo) return unknownRepo();
  const result = await deps.getLog(repo);
  if (!result) return githubDown();
  // A stale copy is not cached, so the next visit tries GitHub again.
  return { status: 200, body: result, cache: result.stale ? "none" : "short" };
}

export async function answerLogFiles(
  slug: string,
  oid: string,
  deps: {
    allow: () => Promise<boolean>;
    getLog: (repo: LogRepo) => Promise<LogResult | null>;
    getFiles: (repo: LogRepo, oid: string) => Promise<LogFiles>;
  },
): Promise<ApiAnswer> {
  if (!(await deps.allow())) {
    return error(429, "Too many requests. Wait a minute and try again.");
  }
  const repo = findLogRepo(slug);
  if (!repo) return unknownRepo();
  if (!/^[0-9a-f]{40}$/.test(oid)) {
    return error(400, "Name the commit by its full 40-character hash.");
  }
  // Only commits from the history page, so this route cannot fetch anything else.
  const result = await deps.getLog(repo);
  if (!result) return githubDown();
  if (!result.log.commits.some((commit) => commit.oid === oid)) {
    return error(404, "That commit is not on this repository's main branch.");
  }
  try {
    return {
      status: 200,
      body: await deps.getFiles(repo, oid),
      cache: "forever",
    };
  } catch (failure) {
    console.error(`Files of ${slug}@${oid} failed:`, failure);
    return error(
      502,
      "GitHub did not send the file list. Try again in a minute.",
    );
  }
}

export const cacheHeader: Record<ApiAnswer["cache"], string> = {
  none: "no-store",
  short: "public, max-age=300",
  forever: "public, max-age=31536000, immutable",
};
