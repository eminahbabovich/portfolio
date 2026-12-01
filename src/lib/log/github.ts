/**
 * The full history of one repository for /log/<slug>/: every commit on the default
 * branch with its parents and diffstat, plus which top-level folders it changed. GitHub's
 * GraphQL API filters history by path, so each folder costs one more paged query instead
 * of one request per commit. Kept in KV for an hour; on a GitHub failure the last copy is
 * served.
 */
import { z } from "astro/zod";
import type { LogRepo } from "../../data/repos";
import type { SnapshotStore } from "../github";
import { isHidden } from "../hidden";

export const LOG_FRESH_MS = 60 * 60 * 1000;
/** Ten pages of 100: far above any repo here, and a bound on subrequests. */
export const LOG_MAX_COMMITS = 1000;
const PAGE = 100;
const ENDPOINT = "https://api.github.com/graphql";

// v2: commits whose message names a hidden tool are left out (src/lib/hidden.ts).
export const logCacheKey = (slug: string) => `log:v2:${slug}`;

export interface LogCommit {
  oid: string;
  message: string;
  date: string;
  added: number;
  removed: number;
  /** Files changed; GitHub leaves it out for very large commits. */
  files: number | null;
  parents: string[];
  /** Bit i set when the commit changed repo.areas[i]. */
  areas: number;
}

export interface LogSnapshot {
  slug: string;
  areas: string[];
  /** Commits on the default branch, also when more than LOG_MAX_COMMITS. */
  total: number;
  /** Newest first, as GitHub lists them. */
  commits: LogCommit[];
  fetchedAt: string;
}

export interface LogResult {
  log: LogSnapshot;
  stale: boolean;
}

const FULL_QUERY = `query ($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: ${PAGE}, after: $after) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes {
              oid messageHeadline committedDate additions deletions
              changedFilesIfAvailable
              parents(first: 4) { nodes { oid } }
            }
          }
        }
      }
    }
  }
}`;

const PATH_QUERY = `query ($owner: String!, $name: String!, $after: String, $path: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: ${PAGE}, after: $after, path: $path) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes { oid }
          }
        }
      }
    }
  }
}`;

const fullNode = z.object({
  oid: z.string().regex(/^[0-9a-f]{40}$/),
  messageHeadline: z.string(),
  committedDate: z.string(),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  changedFilesIfAvailable: z.number().int().nonnegative().nullable(),
  parents: z.object({
    nodes: z.array(z.object({ oid: z.string().regex(/^[0-9a-f]{40}$/) })),
  }),
});

const oidNode = z.object({ oid: z.string().regex(/^[0-9a-f]{40}$/) });

const pageSchema = <T extends z.ZodType>(node: T) =>
  z.object({
    data: z.object({
      repository: z.object({
        defaultBranchRef: z.object({
          target: z.object({
            history: z.object({
              totalCount: z.number().int().nonnegative(),
              pageInfo: z.object({
                hasNextPage: z.boolean(),
                endCursor: z.string().nullable(),
              }),
              nodes: z.array(node),
            }),
          }),
        }),
      }),
    }),
  });

const fullPage = pageSchema(fullNode);
const oidPage = pageSchema(oidNode);

export type FullNode = z.infer<typeof fullNode>;

const commitSchema = z.object({
  oid: z.string(),
  message: z.string(),
  date: z.string(),
  added: z.number(),
  removed: z.number(),
  files: z.number().nullable(),
  parents: z.array(z.string()),
  areas: z.number().int().nonnegative(),
});

const snapshotSchema = z.object({
  slug: z.string(),
  areas: z.array(z.string()),
  total: z.number(),
  commits: z.array(commitSchema),
  fetchedAt: z.string(),
});

/** One snapshot from the full history and, per area, the commits that changed it. */
export function toLogSnapshot(
  repo: Pick<LogRepo, "slug" | "areas">,
  total: number,
  nodes: readonly FullNode[],
  touched: readonly ReadonlySet<string>[],
  now: Date,
): LogSnapshot {
  // A left-out commit's children point past it, to its own parents, so the line stays
  // unbroken; a left-out root simply ends it.
  const hidden = new Map(
    nodes
      .filter((node) => isHidden(node.messageHeadline))
      .map((node) => [node.oid, node.parents.nodes.map((p) => p.oid)]),
  );
  const through = (oid: string, seen = new Set<string>()): string[] => {
    const parents = hidden.get(oid);
    if (!parents || seen.has(oid)) return [oid];
    seen.add(oid);
    return parents.flatMap((parent) => through(parent, seen));
  };
  return {
    slug: repo.slug,
    areas: [...repo.areas],
    total: total - hidden.size,
    commits: nodes
      .filter((node) => !hidden.has(node.oid))
      .map((node) => ({
        oid: node.oid,
        message: node.messageHeadline,
        date: node.committedDate,
        added: node.additions,
        removed: node.deletions,
        files: node.changedFilesIfAvailable,
        parents: [
          ...new Set(
            node.parents.nodes.flatMap((parent) => through(parent.oid)),
          ),
        ],
        areas: touched.reduce(
          (bits, oids, index) =>
            oids.has(node.oid) ? bits | (1 << index) : bits,
          0,
        ),
      })),
    fetchedAt: now.toISOString(),
  };
}

interface Client {
  owner: string;
  name: string;
  token: string;
  fetcher: typeof fetch;
}

async function graphql(
  client: Client,
  query: string,
  variables: Record<string, string | null>,
): Promise<unknown> {
  // Called on its own: workerd's fetch throws "Illegal invocation" when `this` is client.
  const { fetcher } = client;
  const response = await fetcher(ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${client.token}`,
      "content-type": "application/json",
      "user-agent": "eminahbabovic.com",
    },
    body: JSON.stringify({
      query,
      variables: { owner: client.owner, name: client.name, ...variables },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return response.json();
}

/** Every page of a history query, up to LOG_MAX_COMMITS commits. */
async function allPages<T>(
  load: (after: string | null) => Promise<{
    totalCount: number;
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: T[];
  }>,
): Promise<{ total: number; nodes: T[] }> {
  const nodes: T[] = [];
  let after: string | null = null;
  let total: number;
  do {
    const history = await load(after);
    total = history.totalCount;
    nodes.push(...history.nodes);
    after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null;
  } while (after && nodes.length < LOG_MAX_COMMITS);
  return { total, nodes: nodes.slice(0, LOG_MAX_COMMITS) };
}

export async function fetchLog(
  repo: LogRepo,
  options: { owner: string; token: string; fetcher: typeof fetch; now: Date },
): Promise<LogSnapshot> {
  const client: Client = { ...options, name: repo.name };
  const [full, ...areas] = await Promise.all([
    allPages(
      async (after) =>
        fullPage.parse(await graphql(client, FULL_QUERY, { after })).data
          .repository.defaultBranchRef.target.history,
    ),
    ...repo.areas.map((path) =>
      allPages(
        async (after) =>
          oidPage.parse(await graphql(client, PATH_QUERY, { after, path })).data
            .repository.defaultBranchRef.target.history,
      ),
    ),
  ]);
  return toLogSnapshot(
    repo,
    full.total,
    full.nodes,
    areas.map((area) => new Set(area.nodes.map((node) => node.oid))),
    options.now,
  );
}

export function readCachedLog(
  raw: string | null,
  repo: Pick<LogRepo, "slug" | "areas">,
): LogSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    // A copy made with other areas has the bits in another order.
    const same =
      parsed.data.slug === repo.slug &&
      parsed.data.areas.join("\n") === repo.areas.join("\n");
    return same ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * A fresh cached copy, otherwise a new one from GitHub (written to KV at most about once
 * an hour per repo), otherwise the old copy marked stale. Null only when GitHub fails and
 * nothing was cached before.
 */
export async function getLog(
  repo: LogRepo,
  options: {
    owner: string;
    token: string | undefined;
    store: SnapshotStore;
    fetcher: typeof fetch;
    now: Date;
  },
): Promise<LogResult | null> {
  const { token, store, now } = options;
  const key = logCacheKey(repo.slug);
  const cached = readCachedLog(await store.get(key), repo);
  const age = cached
    ? now.getTime() - Date.parse(cached.fetchedAt)
    : Number.POSITIVE_INFINITY;
  if (cached && age < LOG_FRESH_MS) return { log: cached, stale: false };

  try {
    if (!token) throw new Error("GITHUB_TOKEN is not set");
    const log = await fetchLog(repo, { ...options, token });
    await store.put(key, JSON.stringify(log));
    return { log, stale: false };
  } catch (error) {
    console.error(`Log of ${repo.slug} failed:`, error);
    return cached ? { log: cached, stale: true } : null;
  }
}
