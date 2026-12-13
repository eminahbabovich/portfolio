/**
 * GitHub data for the home page: the contribution calendar and the latest public commits,
 * fetched in one GraphQL request and kept in KV for an hour. When GitHub fails, the last
 * cached snapshot is served instead of an empty card.
 */
import { z } from "astro/zod";
import { isHidden } from "./hidden";

// v4: messages that name a hidden tool (src/lib/hidden.ts) are skipped too.
export const GITHUB_CACHE_KEY = "github:v4";
export const GITHUB_FRESH_MS = 60 * 60 * 1000;
const ENDPOINT = "https://api.github.com/graphql";

export interface GithubSnapshot {
  login: string;
  /** Contributions in the calendar's range (about the last year). */
  total: number;
  /** Date of the first day in the calendar, a Sunday (YYYY-MM-DD). */
  start: string;
  /** One entry per day from `start`: contributions and GitHub's level 0 to 4. */
  counts: number[];
  levels: number[];
  /** The newest public commit (HEAD in the hero), the same as recent[0]. */
  latest: GithubCommit | null;
  /** Up to three newest public commits across repositories, newest first. */
  recent: GithubCommit[];
  fetchedAt: string;
}

export interface GithubCommit {
  repo: string;
  repoUrl: string;
  message: string;
  url: string;
  date: string;
}

/** How many recent commits the Lately section lists. */
export const RECENT_COMMITS = 3;

export interface GithubResult {
  snapshot: GithubSnapshot;
  /** True when GitHub failed and this is an older cached copy. */
  stale: boolean;
}

/** The part of KVNamespace this module uses, so tests can pass a Map-backed fake. */
export interface SnapshotStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

// The calendar is the public one: commits to private repositories count only when the
// profile setting "Include private contributions on my profile" is on (counts only, no
// repository names). The commit list asks for public repositories only either way.
const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 3, privacy: PUBLIC, isFork: false, ownerAffiliations: OWNER,
                 orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        url
        defaultBranchRef {
          target {
            ... on Commit {
              history(first: 10) {
                nodes { messageHeadline committedDate url parents { totalCount } }
              }
            }
          }
        }
      }
    }
  }
}`;

const levelNames = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
] as const;

const responseSchema = z.object({
  data: z.object({
    user: z.object({
      contributionsCollection: z.object({
        contributionCalendar: z.object({
          totalContributions: z.number().int().nonnegative(),
          weeks: z.array(
            z.object({
              contributionDays: z.array(
                z.object({
                  date: z.string(),
                  contributionCount: z.number().int().nonnegative(),
                  contributionLevel: z.enum(levelNames),
                }),
              ),
            }),
          ),
        }),
      }),
      repositories: z.object({
        nodes: z.array(
          z.object({
            nameWithOwner: z.string(),
            url: z.url(),
            defaultBranchRef: z
              .object({
                target: z
                  .object({
                    history: z.object({
                      nodes: z.array(
                        z.object({
                          messageHeadline: z.string(),
                          committedDate: z.string(),
                          url: z.url(),
                          parents: z.object({ totalCount: z.number() }),
                        }),
                      ),
                    }),
                  })
                  .partial()
                  .nullable(),
              })
              .nullable(),
          }),
        ),
      }),
    }),
  }),
});

const commitSchema = z.object({
  repo: z.string(),
  repoUrl: z.string(),
  message: z.string(),
  url: z.string(),
  date: z.string(),
});

const snapshotSchema = z.object({
  login: z.string(),
  total: z.number(),
  start: z.string(),
  counts: z.array(z.number()),
  levels: z.array(z.number()),
  latest: commitSchema.nullable(),
  recent: z.array(commitSchema),
  fetchedAt: z.string(),
});

/** Turn GitHub's GraphQL answer into the compact snapshot the card needs. */
export function toSnapshot(
  login: string,
  body: unknown,
  now: Date,
): GithubSnapshot {
  const { user } = responseSchema.parse(body).data;
  const calendar = user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  // "Merge pull request #6" says nothing on the page, so only real commits count.
  const recent = user.repositories.nodes
    .flatMap((repo) =>
      (repo.defaultBranchRef?.target?.history?.nodes ?? [])
        .filter(
          (node) =>
            node.parents.totalCount < 2 && !isHidden(node.messageHeadline),
        )
        .map((node) => ({
          repo: repo.nameWithOwner,
          repoUrl: repo.url,
          message: node.messageHeadline,
          url: node.url,
          date: node.committedDate,
        })),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, RECENT_COMMITS);
  return {
    login,
    total: calendar.totalContributions,
    start: days[0]?.date ?? now.toISOString().slice(0, 10),
    counts: days.map((day) => day.contributionCount),
    levels: days.map((day) => levelNames.indexOf(day.contributionLevel)),
    latest: recent[0] ?? null,
    recent,
    fetchedAt: now.toISOString(),
  };
}

export async function fetchSnapshot(
  login: string,
  token: string,
  fetcher: typeof fetch,
  now: Date,
): Promise<GithubSnapshot> {
  const response = await fetcher(ENDPOINT, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      // GitHub rejects API requests without a User-Agent.
      "user-agent": "eminahbabovic.com",
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return toSnapshot(login, await response.json(), now);
}

function readCached(raw: string | null): GithubSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * A fresh cached copy if there is one, otherwise a new one from GitHub (written back to
 * KV, at most about once an hour), otherwise the old copy marked stale. Null only when
 * GitHub fails and nothing was ever cached.
 */
export async function getGithubSnapshot(options: {
  login: string;
  token: string | undefined;
  store: SnapshotStore;
  fetcher: typeof fetch;
  now: Date;
}): Promise<GithubResult | null> {
  const { login, token, store, fetcher, now } = options;
  const cached = readCached(await store.get(GITHUB_CACHE_KEY));
  const age = cached
    ? now.getTime() - Date.parse(cached.fetchedAt)
    : Number.POSITIVE_INFINITY;
  if (cached && cached.login === login && age < GITHUB_FRESH_MS) {
    return { snapshot: cached, stale: false };
  }

  try {
    if (!token) throw new Error("GITHUB_TOKEN is not set");
    const snapshot = await fetchSnapshot(login, token, fetcher, now);
    await store.put(GITHUB_CACHE_KEY, JSON.stringify(snapshot));
    return { snapshot, stale: false };
  } catch (error) {
    console.error("GitHub snapshot failed:", error);
    return cached ? { snapshot: cached, stale: true } : null;
  }
}
