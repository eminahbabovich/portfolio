/**
 * The files one commit changed, like `git show --stat`. GraphQL has no file list, so this
 * is the REST commit endpoint, asked only when a visitor opens a commit. A commit never
 * changes, so the answer is cached at the edge for a year.
 */
import { z } from "astro/zod";
import { isHidden } from "../hidden";

/** More than this and the panel says "and N more"; GitHub itself stops at 300 per page. */
export const MAX_FILES = 100;

export const fileStatuses = [
  "added",
  "removed",
  "modified",
  "renamed",
  "copied",
  "changed",
  "unchanged",
] as const;

export interface LogFile {
  path: string;
  /** The old path of a renamed or copied file. */
  from?: string;
  status: (typeof fileStatuses)[number];
  added: number;
  removed: number;
}

export interface LogFiles {
  oid: string;
  files: LogFile[];
  /** Files in GitHub's answer, also those past MAX_FILES. */
  total: number;
}

const responseSchema = z.object({
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  files: z
    .array(
      z.object({
        filename: z.string(),
        previous_filename: z.string().optional(),
        status: z.enum(fileStatuses),
        additions: z.number().int().nonnegative(),
        deletions: z.number().int().nonnegative(),
      }),
    )
    .default([]),
});

export function toLogFiles(body: unknown): LogFiles {
  const parsed = responseSchema.parse(body);
  const files = parsed.files.filter(
    (file) =>
      !isHidden(file.filename) && !isHidden(file.previous_filename ?? ""),
  );
  const sha = parsed.sha;
  return {
    oid: sha,
    files: files.slice(0, MAX_FILES).map((file) => ({
      path: file.filename,
      ...(file.previous_filename ? { from: file.previous_filename } : {}),
      status: file.status,
      added: file.additions,
      removed: file.deletions,
    })),
    total: files.length,
  };
}

export async function fetchLogFiles(options: {
  owner: string;
  name: string;
  oid: string;
  token: string;
  fetcher: typeof fetch;
}): Promise<LogFiles> {
  const { owner, name, oid, token, fetcher } = options;
  const response = await fetcher(
    `https://api.github.com/repos/${owner}/${name}/commits/${oid}?per_page=300`,
    {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "user-agent": "eminahbabovic.com",
        "x-github-api-version": "2022-11-28",
      },
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return toLogFiles(await response.json());
}
