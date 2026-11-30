import { expect, test } from "@playwright/test";

// Locally there is usually no GITHUB_TOKEN and an empty KV, so the route must still
// answer with JSON: a snapshot when it has one, otherwise a clear 503.
test("/api/github answers JSON with a snapshot or a clear message", async ({
  request,
}) => {
  const response = await request.get("/api/github");
  expect(response.headers()["content-type"]).toContain("application/json");
  const body = await response.json();
  if (response.status() === 200) {
    expect(body.snapshot.login).toBe("eminahbabovich");
    expect(body.snapshot.counts.length).toBe(body.snapshot.levels.length);
  } else {
    expect(response.status()).toBe(503);
    expect(body.message).toMatch(/GitHub data is not available/);
    expect(response.headers()["cache-control"]).toBe("no-store");
  }
});
