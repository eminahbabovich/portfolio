import { expect, test } from "@playwright/test";

// Locally there is usually no GITHUB_TOKEN, so the routes must still answer clear JSON.
test("/api/log answers 404 for a repository without a history page", async ({
  request,
}) => {
  const response = await request.get("/api/log/not-a-repo");
  expect(response.status()).toBe(404);
  expect((await response.json()).message).toMatch(/no history/);
});

test("/api/log/<repo> answers the history or a clear 503", async ({
  request,
}) => {
  const response = await request.get("/api/log/portfolio");
  expect(response.headers()["content-type"]).toContain("application/json");
  const body = await response.json();
  if (response.status() === 200) {
    expect(body.log.slug).toBe("portfolio");
    expect(body.log.commits.length).toBeGreaterThan(0);
  } else {
    expect(response.status()).toBe(503);
    expect(body.message).toMatch(/GitHub is not answering/);
    expect(response.headers()["cache-control"]).toBe("no-store");
  }
});

test("/api/log/<repo>/<hash> wants a full hash", async ({ request }) => {
  const response = await request.get("/api/log/portfolio/fc42698");
  expect(response.status()).toBe(400);
  expect((await response.json()).message).toMatch(/40-character hash/);
});
