import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hiddenWords } from "../../src/lib/hidden";
import {
  GITHUB_CACHE_KEY,
  GITHUB_FRESH_MS,
  getGithubSnapshot,
  toSnapshot,
  type GithubSnapshot,
  type SnapshotStore,
} from "../../src/lib/github";

const now = new Date("2026-11-30T12:00:00Z");

function graphql({
  repos = [
    {
      nameWithOwner: "eminahbabovich/portfolio",
      url: "https://github.com/eminahbabovich/portfolio",
      defaultBranchRef: {
        target: {
          history: {
            nodes: [
              {
                messageHeadline: "Merge pull request #6 from eminahbabovich/x",
                committedDate: "2026-11-30T11:00:00Z",
                url: "https://github.com/eminahbabovich/portfolio/commit/merge",
                parents: { totalCount: 2 },
              },
              {
                messageHeadline: "feat: terminal",
                committedDate: "2026-11-30T10:00:00Z",
                url: "https://github.com/eminahbabovich/portfolio/commit/abc",
                parents: { totalCount: 1 },
              },
            ],
          },
        },
      },
    },
  ],
} = {}) {
  return {
    data: {
      user: {
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 7,
            weeks: [
              {
                contributionDays: [
                  {
                    date: "2025-11-30",
                    contributionCount: 0,
                    contributionLevel: "NONE",
                  },
                  {
                    date: "2025-12-01",
                    contributionCount: 5,
                    contributionLevel: "FOURTH_QUARTILE",
                  },
                ],
              },
              {
                contributionDays: [
                  {
                    date: "2025-12-07",
                    contributionCount: 2,
                    contributionLevel: "SECOND_QUARTILE",
                  },
                ],
              },
            ],
          },
        },
        repositories: { nodes: repos },
      },
    },
  };
}

function memoryStore(initial?: GithubSnapshot) {
  const map = new Map<string, string>();
  if (initial) map.set(GITHUB_CACHE_KEY, JSON.stringify(initial));
  const store: SnapshotStore = {
    get: async (key) => map.get(key) ?? null,
    put: async (key, value) => {
      map.set(key, value);
    },
  };
  return { map, store };
}

const okFetch = () =>
  vi.fn(async () => Response.json(graphql())) as unknown as typeof fetch;
const failingFetch = () =>
  vi.fn(
    async () => new Response("bad gateway", { status: 502 }),
  ) as unknown as typeof fetch;

const snapshotAt = (fetchedAt: Date): GithubSnapshot => ({
  ...toSnapshot("eminahbabovich", graphql(), fetchedAt),
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("toSnapshot", () => {
  it("flattens the calendar into counts and levels from the first day", () => {
    const snapshot = toSnapshot("eminahbabovich", graphql(), now);
    expect(snapshot).toMatchObject({
      total: 7,
      start: "2025-11-30",
      counts: [0, 5, 2],
      levels: [0, 4, 2],
      fetchedAt: now.toISOString(),
    });
  });

  it("takes the newest non-merge commit from the most recently pushed repository", () => {
    expect(toSnapshot("eminahbabovich", graphql(), now).latest).toEqual({
      repo: "eminahbabovich/portfolio",
      repoUrl: "https://github.com/eminahbabovich/portfolio",
      message: "feat: terminal",
      url: "https://github.com/eminahbabovich/portfolio/commit/abc",
      date: "2026-11-30T10:00:00Z",
    });
  });

  it("skips a commit whose message names a hidden tool", () => {
    const answer = graphql();
    const nodes =
      answer.data.user.repositories.nodes[0]?.defaultBranchRef.target.history
        .nodes;
    nodes?.unshift({
      messageHeadline: `docs: rules for ${hiddenWords[0]?.toUpperCase()}`,
      committedDate: "2026-11-30T11:30:00Z",
      url: "https://github.com/eminahbabovich/portfolio/commit/hidden",
      parents: { totalCount: 1 },
    });
    expect(toSnapshot("eminahbabovich", answer, now).latest?.message).toBe(
      "feat: terminal",
    );
  });

  it("lists the three newest real commits across repositories", () => {
    const commit = (repo: string, message: string, date: string) => ({
      messageHeadline: message,
      committedDate: date,
      url: `https://github.com/eminahbabovich/${repo}/commit/${message}`,
      parents: { totalCount: 1 },
    });
    const repo = (name: string, nodes: ReturnType<typeof commit>[]) => ({
      nameWithOwner: `eminahbabovich/${name}`,
      url: `https://github.com/eminahbabovich/${name}`,
      defaultBranchRef: { target: { history: { nodes } } },
    });
    const snapshot = toSnapshot(
      "eminahbabovich",
      graphql({
        repos: [
          repo("portfolio", [
            commit("portfolio", "a", "2026-11-30T10:00:00Z"),
            commit("portfolio", "c", "2026-11-28T10:00:00Z"),
          ]),
          repo("SlotBook", [
            commit("SlotBook", "b", "2026-11-29T10:00:00Z"),
            commit("SlotBook", "d", "2026-11-27T10:00:00Z"),
          ]),
        ],
      }),
      now,
    );
    expect(snapshot.recent.map((c) => [c.repo, c.message])).toEqual([
      ["eminahbabovich/portfolio", "a"],
      ["eminahbabovich/SlotBook", "b"],
      ["eminahbabovich/portfolio", "c"],
    ]);
    expect(snapshot.latest).toEqual(snapshot.recent[0]);
  });

  it("has no latest commit for an account without public repositories", () => {
    expect(
      toSnapshot("eminahbabovich", graphql({ repos: [] }), now).latest,
    ).toBeNull();
  });

  it("rejects an answer that is not the expected shape", () => {
    expect(() =>
      toSnapshot("eminahbabovich", { errors: [{ message: "Bad" }] }, now),
    ).toThrow();
  });
});

describe("getGithubSnapshot", () => {
  const base = { login: "eminahbabovich", token: "token", now };

  it("fetches, caches and returns a fresh snapshot when nothing is cached", async () => {
    const { map, store } = memoryStore();
    const fetcher = okFetch();
    const result = await getGithubSnapshot({ ...base, store, fetcher });
    expect(result?.stale).toBe(false);
    expect(result?.snapshot.total).toBe(7);
    expect(map.has(GITHUB_CACHE_KEY)).toBe(true);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("serves a cached copy younger than an hour without calling GitHub", async () => {
    const recent = new Date(now.getTime() - GITHUB_FRESH_MS + 60_000);
    const { store } = memoryStore(snapshotAt(recent));
    const fetcher = okFetch();
    const result = await getGithubSnapshot({ ...base, store, fetcher });
    expect(result).toEqual({ snapshot: snapshotAt(recent), stale: false });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refreshes a cached copy older than an hour", async () => {
    const old = new Date(now.getTime() - GITHUB_FRESH_MS - 1);
    const { map, store } = memoryStore(snapshotAt(old));
    const result = await getGithubSnapshot({
      ...base,
      store,
      fetcher: okFetch(),
    });
    expect(result?.snapshot.fetchedAt).toBe(now.toISOString());
    expect(JSON.parse(map.get(GITHUB_CACHE_KEY) ?? "").fetchedAt).toBe(
      now.toISOString(),
    );
  });

  it("falls back to the old copy, marked stale, when GitHub fails", async () => {
    const old = new Date(now.getTime() - 3 * GITHUB_FRESH_MS);
    const { store } = memoryStore(snapshotAt(old));
    const result = await getGithubSnapshot({
      ...base,
      store,
      fetcher: failingFetch(),
    });
    expect(result).toEqual({ snapshot: snapshotAt(old), stale: true });
  });

  it("falls back the same way when the token is missing", async () => {
    const old = new Date(now.getTime() - 3 * GITHUB_FRESH_MS);
    const { store } = memoryStore(snapshotAt(old));
    const fetcher = okFetch();
    const result = await getGithubSnapshot({
      ...base,
      token: undefined,
      store,
      fetcher,
    });
    expect(result?.stale).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns null when GitHub fails and nothing was cached", async () => {
    const { store } = memoryStore();
    expect(
      await getGithubSnapshot({ ...base, store, fetcher: failingFetch() }),
    ).toBeNull();
  });

  it("ignores a cached copy that is broken or for another account", async () => {
    const { map, store } = memoryStore();
    map.set(GITHUB_CACHE_KEY, "{not json");
    expect(
      await getGithubSnapshot({ ...base, store, fetcher: failingFetch() }),
    ).toBeNull();

    map.set(
      GITHUB_CACHE_KEY,
      JSON.stringify({ ...snapshotAt(now), login: "someone-else" }),
    );
    const fetcher = okFetch();
    await getGithubSnapshot({ ...base, store, fetcher });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
