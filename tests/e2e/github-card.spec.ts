import { expect, test, type Page } from "@playwright/test";
import { recentWeeks } from "../../src/lib/github-view";
import { githubResult } from "./fixtures/github";

const card = (page: Page) =>
  page.locator("section", { has: page.locator("#github-title") });

async function mockGithub(page: Page, status = 200) {
  await page.route("**/api/github", (route) =>
    status === 200
      ? route.fulfill({ json: githubResult })
      : route.fulfill({
          status,
          json: { message: "GitHub data is not available right now." },
        }),
  );
}

// Step 2 of REDESIGN.md §11 rebuilds this card as the Lately section. Until then the home
// page has no GitHub card, so these tests wait for it.
test.fixme("shows the last six months and the latest commit", async ({
  page,
}) => {
  await mockGithub(page);
  await page.goto("/");
  const github = card(page);
  await github.scrollIntoViewIfNeeded();

  const total = recentWeeks(githubResult.snapshot).total;
  await expect(github).toContainText(
    `Contributions in the last six months: ${total}`,
  );
  await expect(github.locator("svg rect")).toHaveCount(
    recentWeeks(githubResult.snapshot).columns.flat().filter(Boolean).length,
  );
  const commit = github.getByRole("link", {
    name: githubResult.snapshot.latest?.message,
  });
  await expect(commit).toHaveAttribute(
    "href",
    githubResult.snapshot.latest?.url ?? "",
  );
  await expect(github.locator("time")).toHaveAttribute(
    "datetime",
    githubResult.snapshot.latest?.date ?? "",
  );
});

test.fixme("speaks Bosnian on the Bosnian page", async ({ page }) => {
  await mockGithub(page);
  await page.goto("/bs/");
  const github = card(page);
  await github.scrollIntoViewIfNeeded();
  await expect(github).toContainText("Doprinosi u zadnjih šest mjeseci:");
  await expect(github).toContainText("Zadnji commit");
  await expect(github.locator("time")).toContainText("prije");
});

test.fixme("says so when GitHub data is not available", async ({ page }) => {
  await mockGithub(page, 503);
  await page.goto("/");
  const github = card(page);
  await github.scrollIntoViewIfNeeded();
  await expect(github).toContainText(
    "GitHub activity is not available right now.",
  );
  await expect(
    github.getByRole("link", { name: "@eminahbabovich" }),
  ).toBeVisible();
});

test.fixme("does not ask for the data before the card is near the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let calls = 0;
  await page.route("**/api/github", (route) => {
    calls++;
    return route.fulfill({ json: githubResult });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(calls).toBe(0);
  await card(page).scrollIntoViewIfNeeded();
  await expect.poll(() => calls).toBe(1);
});

test.fixme("filling the card does not move anything on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/github", async (route) => {
    await gate;
    await route.fulfill({ json: githubResult });
  });
  await page.goto("/");
  const github = card(page);
  await github.scrollIntoViewIfNeeded();
  const before = await github.boundingBox();
  release();
  await expect(github.locator("svg rect").first()).toBeAttached();
  await expect(github.locator("time")).toBeAttached();
  const after = await github.boundingBox();
  expect(after?.height).toBe(before?.height);
});
