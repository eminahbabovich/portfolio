import { beforeEach, describe, expect, it, vi } from "vitest";
import { answerLog, answerLogFiles } from "../../src/lib/log/api";
import { portfolioFiles, portfolioLog } from "../e2e/fixtures/log";

const oid = portfolioFiles.oid;

describe("answerLog", () => {
  it("answers 404 for a repository without a history page", async () => {
    const getLog = vi.fn();
    const answer = await answerLog("secret-repo", { getLog });
    expect(answer.status).toBe(404);
    expect(getLog).not.toHaveBeenCalled();
  });

  it("answers 503 with a message when there is no copy at all", async () => {
    const answer = await answerLog("portfolio", { getLog: async () => null });
    expect(answer).toMatchObject({ status: 503, cache: "none" });
    expect(answer.body).toHaveProperty("message");
  });

  it("caches a fresh log for a few minutes and a stale one not at all", async () => {
    expect(
      await answerLog("portfolio", { getLog: async () => portfolioLog }),
    ).toEqual({ status: 200, body: portfolioLog, cache: "short" });
    const stale = { ...portfolioLog, stale: true };
    expect(
      (await answerLog("portfolio", { getLog: async () => stale })).cache,
    ).toBe("none");
  });
});

describe("answerLogFiles", () => {
  const deps = () => ({
    allow: vi.fn(async () => true),
    getLog: vi.fn(async () => portfolioLog),
    getFiles: vi.fn(async () => portfolioFiles),
  });
  let d: ReturnType<typeof deps>;
  beforeEach(() => {
    d = deps();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("checks the rate limit before anything else", async () => {
    d.allow.mockResolvedValue(false);
    const answer = await answerLogFiles("portfolio", oid, d);
    expect(answer.status).toBe(429);
    expect(d.getLog).not.toHaveBeenCalled();
  });

  it("answers 400 for anything but a full hash", async () => {
    for (const bad of [
      "fc42698",
      "FC426986A8A7D331F5FBBFDFE4EDB8D67650BFF6",
      "../x",
    ]) {
      expect((await answerLogFiles("portfolio", bad, d)).status).toBe(400);
    }
    expect(d.getFiles).not.toHaveBeenCalled();
  });

  it("only fetches commits that are in the repository's history", async () => {
    const elsewhere = "0".repeat(40);
    expect((await answerLogFiles("portfolio", elsewhere, d)).status).toBe(404);
    expect((await answerLogFiles("roomsplit-old", oid, d)).status).toBe(404);
    expect(d.getFiles).not.toHaveBeenCalled();
  });

  it("returns the files of a known commit, cached for good", async () => {
    expect(await answerLogFiles("portfolio", oid, d)).toEqual({
      status: 200,
      body: portfolioFiles,
      cache: "forever",
    });
  });

  it("answers 502 when GitHub fails to send the files", async () => {
    d.getFiles.mockRejectedValue(new Error("GitHub answered 500"));
    const answer = await answerLogFiles("portfolio", oid, d);
    expect(answer).toMatchObject({ status: 502, cache: "none" });
  });

  it("answers 503 when the history itself is not available", async () => {
    d.getLog.mockResolvedValue(null as never);
    expect((await answerLogFiles("portfolio", oid, d)).status).toBe(503);
  });
});
