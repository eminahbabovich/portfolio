import { expect, test, type Page } from "@playwright/test";
import { recentWeeks } from "../../src/lib/github-view";
import { githubResult } from "./fixtures/github";

const lately = (page: Page) =>
  page.locator("section", { has: page.locator("#lately-title") });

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

test("shows the calendar and the three latest public commits", async ({
  page,
}) => {
  await mockGithub(page);
  await page.goto("/");
  const section = lately(page);
  await section.scrollIntoViewIfNeeded();

  const { columns, total } = recentWeeks(githubResult.snapshot);
  await expect(section).toContainText(
    `Contributions in the last six months: ${total}`,
  );
  await expect(section.locator("svg rect")).toHaveCount(
    columns.flat().filter(Boolean).length,
  );
  const commits = section.locator("[data-recent] a");
  await expect(commits).toHaveCount(3);
  for (const [index, commit] of githubResult.snapshot.recent.entries()) {
    await expect(commits.nth(index)).toHaveText(commit.message);
    await expect(commits.nth(index)).toHaveAttribute("href", commit.url);
  }
  await expect(section.locator("[data-recent] time").first()).toHaveAttribute(
    "datetime",
    githubResult.snapshot.recent[0]?.date ?? "",
  );
});

test("the calendar is drawn in the text colour, not green", async ({
  page,
}) => {
  await mockGithub(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const full = lately(page).locator("svg rect.heat-4").first();
  await full.scrollIntoViewIfNeeded();
  await expect(full).toHaveCSS("fill", "rgb(232, 236, 242)");
});

test("speaks Bosnian on the Bosnian page", async ({ page }) => {
  await mockGithub(page);
  // "… ago" only while the fixture's commits are days old: set the clock to when it was taken.
  await page.clock.setFixedTime(githubResult.snapshot.fetchedAt);
  await page.goto("/bs/");
  const section = lately(page);
  await section.scrollIntoViewIfNeeded();
  await expect(section).toContainText("Doprinosi u zadnjih šest mjeseci:");
  await expect(section).toContainText("Zadnji javni commitovi");
  await expect(section.locator("[data-recent] time").first()).toContainText(
    "prije",
  );
});

test("says so when GitHub data is not available", async ({ page }) => {
  await mockGithub(page, 503);
  await page.goto("/");
  const section = lately(page);
  await section.scrollIntoViewIfNeeded();
  await expect(section).toContainText(
    "GitHub activity is not available right now.",
  );
  await expect(
    section.getByRole("link", { name: "github.com/eminahbabovich" }),
  ).toBeVisible();
});

test("filling the section does not move anything on a phone", async ({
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
  const section = lately(page);
  await section.scrollIntoViewIfNeeded();
  const before = await section.boundingBox();
  release();
  await expect(section.locator("svg rect").first()).toBeAttached();
  await expect(section.locator("[data-recent] time").first()).toBeAttached();
  const after = await section.boundingBox();
  expect(after?.height).toBe(before?.height);
});
