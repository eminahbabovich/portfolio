import { describe, expect, it } from "vitest";
import {
  recentWeeks,
  relativeTime,
  commitHash,
} from "../../src/lib/github-view";

// 2025-11-30 is a Sunday, like the first day GitHub sends.
const snapshot = (days: number) => ({
  start: "2025-11-30",
  counts: Array.from({ length: days }, (_, i) => i % 3),
  levels: Array.from({ length: days }, (_, i) => i % 5),
});

describe("recentWeeks", () => {
  it("keeps the last weeks as columns of seven days, Sunday first", () => {
    const { columns } = recentWeeks(snapshot(21), 2);
    expect(columns).toHaveLength(2);
    expect(columns[0]?.[0]).toEqual({ date: "2025-12-07", count: 1, level: 2 });
    expect(columns[1]?.[6]?.date).toBe("2025-12-20");
  });

  it("leaves the days after the last one empty", () => {
    const { columns } = recentWeeks(snapshot(16), 26);
    expect(columns).toHaveLength(3);
    expect(columns[2]?.[1]?.date).toBe("2025-12-15");
    expect(columns[2]?.slice(2)).toEqual([null, null, null, null, null]);
  });

  it("totals only the shown weeks", () => {
    // Days 0 to 6 add up to 6, days 7 to 13 to 7.
    expect(recentWeeks(snapshot(14), 1).total).toBe(7);
    expect(recentWeeks(snapshot(14), 2).total).toBe(13);
  });

  it("handles an empty calendar", () => {
    expect(recentWeeks(snapshot(0))).toEqual({ columns: [], total: 0 });
  });
});

describe("relativeTime", () => {
  const now = new Date("2026-11-30T12:00:00Z");

  it("picks the largest whole unit", () => {
    expect(relativeTime("2026-11-30T10:00:00Z", now, "en")).toBe("2 hours ago");
    expect(relativeTime("2026-11-27T12:00:00Z", now, "en")).toBe("3 days ago");
    expect(relativeTime("2026-10-01T12:00:00Z", now, "en")).toBe(
      "2 months ago",
    );
  });

  it("says yesterday and speaks Bosnian", () => {
    expect(relativeTime("2026-11-29T11:00:00Z", now, "en")).toBe("yesterday");
    expect(relativeTime("2026-11-27T12:00:00Z", now, "bs")).toBe(
      "prije 3 dana",
    );
  });

  it("treats seconds and future times as one minute", () => {
    expect(relativeTime("2026-11-30T11:59:50Z", now, "en")).toBe(
      "1 minute ago",
    );
    expect(relativeTime("2026-11-30T12:05:00Z", now, "en")).toBe(
      "1 minute ago",
    );
  });
});

describe("commitHash", () => {
  it("takes the hash from a GitHub commit URL", () => {
    expect(
      commitHash(
        "https://github.com/eminahbabovich/portfolio/commit/95123CC0b9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5",
      ),
    ).toBe("95123cc0b9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5");
    expect(commitHash("https://github.com/a/b/commit/abc1234#diff")).toBe(
      "abc1234",
    );
  });

  it("returns null when the URL is not a commit", () => {
    expect(commitHash("https://github.com/a/b")).toBeNull();
    expect(commitHash("https://github.com/a/b/commit/xyz")).toBeNull();
  });
});
