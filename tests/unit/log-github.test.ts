import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findLogRepo } from "../../src/data/repos";
import type { SnapshotStore } from "../../src/lib/github";
import { hiddenWords } from "../../src/lib/hidden";
import {
  getLog,
  LOG_FRESH_MS,
  logCacheKey,
  readCachedLog,
  toLogSnapshot,
  type LogSnapshot,
} from "../../src/lib/log/github";
import { toLogFiles, MAX_FILES } from "../../src/lib/log/files";
import { portfolioLog } from "../e2e/fixtures/log";

const found = findLogRepo("portfolio");
if (!found) throw new Error("portfolio is not in logRepos");
const repo = found;
const now = new Date("2026-12-01T12:00:00Z");
const commits = portfolioLog.log.commits;

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const store: SnapshotStore & { data: Map<string, string> } = {
    data,
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => {
      data.set(key, value);
    },
  };
  return store;
}

const node = (commit: (typeof commits)[number]) => ({
  oid: commit.oid,
  messageHeadline: commit.message,
  committedDate: commit.date,
  additions: commit.added,
  deletions: commit.removed,
  changedFilesIfAvailable: commit.files,
  parents: { nodes: commit.parents.map((oid) => ({ oid })) },
});

const page = (nodes: unknown[], next: string | null, total: number) => ({
  data: {
    repository: {
      defaultBranchRef: {
        target: {
          history: {
            totalCount: total,
            pageInfo: { hasNextPage: next !== null, endCursor: next },
            nodes,
          },
        },
      },
    },
  },
});

/**
 * GitHub's GraphQL API for the fixture: the full history in two pages, and per folder
 * the commits whose bit is set in the fixture.
 */
function fakeGithub() {
  const calls: { after: string | null; path?: string }[] = [];
  const fetcher = vi.fn(
    async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        variables: { after: string | null; path?: string };
      };
      calls.push(body.variables);
      const { after, path } = body.variables;
      if (path) {
        const bit = 1 << repo.areas.indexOf(path);
        const oids = commits
          .filter((commit) => commit.areas & bit)
          .map((commit) => ({ oid: commit.oid }));
        return Response.json(page(oids, null, oids.length));
      }
      const half = 12;
      return Response.json(
        after === null
          ? page(commits.slice(0, half).map(node), "cursor-1", 80)
          : page(commits.slice(half).map(node), null, 80),
      );
    },
  );
  return { fetcher, calls };
}

describe("getLog", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it("pages through the history and marks the folders each commit changed", async () => {
    const { fetcher, calls } = fakeGithub();
    const store = memoryStore();
    const result = await getLog(repo, {
      owner: "eminahbabovich",
      token: "token",
      store,
      fetcher: fetcher as unknown as typeof fetch,
      now,
    });
    expect(result?.stale).toBe(false);
    expect(result?.log.total).toBe(80);
    expect(result?.log.commits).toEqual(commits);
    expect(
      calls.filter((call) => !call.path).map((call) => call.after),
    ).toEqual([null, "cursor-1"]);
    expect(calls.filter((call) => call.path).map((call) => call.path)).toEqual(
      repo.areas,
    );
    expect(JSON.parse(store.data.get(logCacheKey("portfolio")) ?? "")).toEqual(
      result?.log,
    );
  });

  it("calls fetch on its own, as workerd requires", async () => {
    const { fetcher } = fakeGithub();
    // Like workerd's fetch: any `this` other than undefined is an illegal invocation.
    const strict = function (this: unknown, ...args: Parameters<typeof fetch>) {
      if (this !== undefined) throw new TypeError("Illegal invocation");
      return fetcher(...args);
    };
    const result = await getLog(repo, {
      owner: "eminahbabovich",
      token: "token",
      store: memoryStore(),
      fetcher: strict as unknown as typeof fetch,
      now,
    });
    expect(result?.log.commits).toHaveLength(commits.length);
  });

  it("answers from KV while the copy is younger than an hour", async () => {
    const { fetcher } = fakeGithub();
    const cached: LogSnapshot = {
      ...portfolioLog.log,
      fetchedAt: new Date(now.getTime() - LOG_FRESH_MS + 1000).toISOString(),
    };
    const result = await getLog(repo, {
      owner: "eminahbabovich",
      token: "token",
      store: memoryStore({
        [logCacheKey("portfolio")]: JSON.stringify(cached),
      }),
      fetcher: fetcher as unknown as typeof fetch,
      now,
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(result).toEqual({ log: cached, stale: false });
  });

  it("serves the old copy, marked stale, when GitHub fails", async () => {
    const cached: LogSnapshot = {
      ...portfolioLog.log,
      fetchedAt: "2026-11-30T00:00:00.000Z",
    };
    const result = await getLog(repo, {
      owner: "eminahbabovich",
      token: "token",
      store: memoryStore({
        [logCacheKey("portfolio")]: JSON.stringify(cached),
      }),
      fetcher: (async () =>
        new Response("down", { status: 502 })) as typeof fetch,
      now,
    });
    expect(result).toEqual({ log: cached, stale: true });
  });

  it("returns null without a token and without a cached copy", async () => {
    const { fetcher } = fakeGithub();
    const result = await getLog(repo, {
      owner: "eminahbabovich",
      token: undefined,
      store: memoryStore(),
      fetcher: fetcher as unknown as typeof fetch,
      now,
    });
    expect(result).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("toLogSnapshot", () => {
  const word = hiddenWords[0] ?? "";
  const hide = (oid: string) => (commit: (typeof commits)[number]) =>
    commit.oid === oid
      ? { ...commit, message: `Rules for ${word} in ${word}.md` }
      : commit;

  it("leaves out a commit that names a hidden tool and links its child past it", () => {
    const hidden = commits[3];
    const child = commits[2];
    if (!hidden || !child) throw new Error("fixture too short");
    const nodes = commits.map(hide(hidden.oid)).map(node);
    const log = toLogSnapshot(repo, 80, nodes, [], now);
    expect(log.total).toBe(79);
    expect(log.commits.map((c) => c.oid)).not.toContain(hidden.oid);
    expect(log.commits.find((c) => c.oid === child.oid)?.parents).toEqual(
      hidden.parents,
    );
    expect(JSON.stringify(log).toLowerCase()).not.toContain(word);
  });

  it("ends the line where a hidden root commit was", () => {
    const root = {
      ...commits[0],
      oid: "f".repeat(40),
      parents: [],
    } as (typeof commits)[number];
    const first = commits[0];
    if (!first) throw new Error("fixture empty");
    const nodes = [
      { ...first, parents: [root.oid] },
      { ...root, message: `${word.toUpperCase()} plan` },
    ].map(node);
    const log = toLogSnapshot(repo, 2, nodes, [], now);
    expect(log.commits).toHaveLength(1);
    expect(log.commits[0]?.parents).toEqual([]);
  });
});

describe("readCachedLog", () => {
  it("ignores a copy made with other folders, whose bits mean something else", () => {
    const raw = JSON.stringify({
      ...portfolioLog.log,
      areas: ["src", "tests"],
    });
    expect(readCachedLog(raw, repo)).toBeNull();
    expect(readCachedLog(JSON.stringify(portfolioLog.log), repo)).toEqual(
      portfolioLog.log,
    );
    expect(readCachedLog("not json", repo)).toBeNull();
  });
});

describe("toLogFiles", () => {
  const file = (index: number) => ({
    filename: `src/file-${index}.ts`,
    status: "modified",
    additions: index,
    deletions: 0,
  });

  it("keeps path, status and line counts, and the old path of a rename", () => {
    expect(
      toLogFiles({
        sha: "fc426986a8a7d331f5fbbfdfe4edb8d67650bff6",
        files: [
          {
            filename: "src/components/home/HeroHead.astro",
            previous_filename: "src/components/bento/HeroPlate.astro",
            status: "renamed",
            additions: 4,
            deletions: 2,
          },
        ],
      }),
    ).toEqual({
      oid: "fc426986a8a7d331f5fbbfdfe4edb8d67650bff6",
      files: [
        {
          path: "src/components/home/HeroHead.astro",
          from: "src/components/bento/HeroPlate.astro",
          status: "renamed",
          added: 4,
          removed: 2,
        },
      ],
      total: 1,
    });
  });

  it("leaves out files whose path names a hidden tool", () => {
    const result = toLogFiles({
      sha: "fc426986a8a7d331f5fbbfdfe4edb8d67650bff6",
      files: [
        file(1),
        { ...file(2), filename: `${hiddenWords[0]?.toUpperCase()}.md` },
        { ...file(3), filename: `.${hiddenWords[0]}/settings.json` },
      ],
    });
    expect(result.files.map((f) => f.path)).toEqual(["src/file-1.ts"]);
    expect(result.total).toBe(1);
  });

  it("stops the list at MAX_FILES and keeps the full count", () => {
    const result = toLogFiles({
      sha: "fc426986a8a7d331f5fbbfdfe4edb8d67650bff6",
      files: Array.from({ length: MAX_FILES + 20 }, (_, i) => file(i)),
    });
    expect(result.files).toHaveLength(MAX_FILES);
    expect(result.total).toBe(MAX_FILES + 20);
  });
});
