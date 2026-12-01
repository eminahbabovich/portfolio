import { expect, test, type Page } from "@playwright/test";
import { portfolioFiles, portfolioLog, slotbookLog } from "./fixtures/log";

async function mockApi(page: Page) {
  await page.route("**/api/log/portfolio", (route) =>
    route.fulfill({ json: portfolioLog }),
  );
  await page.route("**/api/log/slotbook", (route) =>
    route.fulfill({ json: slotbookLog }),
  );
  await page.route(`**/api/log/portfolio/${portfolioFiles.oid}`, (route) =>
    route.fulfill({ json: portfolioFiles }),
  );
}

const rows = (page: Page) => page.locator("[data-log-rows] a.log-row");

test.describe("history explorer", () => {
  test.beforeEach(async ({ page }) => mockApi(page));

  test("draws every commit with the branch of pull request #10 next to main", async ({
    page,
  }) => {
    await page.goto("/log/portfolio/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "This site, commit by commit",
      }),
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(22);
    await expect(page.locator("[data-log-summary]")).toHaveText(
      "80 commits · 30 November – 1 December 2026",
    );
    await expect(page.locator("[data-log-count]")).toHaveText("80 commits");
    const svg = page.locator("[data-log-graph]");
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    // Seventeen commits of the redesign branch, in the branch colour.
    await expect(svg.locator("circle.log-fill-branch")).toHaveCount(17);
    // Main: HEAD, the merge of #9 and the three commits below it.
    await expect(svg.locator("circle.log-ring-main")).toHaveCount(5);
    await expect(page.locator("[data-log-command]")).toHaveText(
      "git log --graph --oneline",
    );
  });

  test("searches messages, shows the matching git command and clears", async ({
    page,
  }) => {
    await page.goto("/log/portfolio/");
    await expect(rows(page)).toHaveCount(22);
    await page.getByLabel("Search commit messages").fill("kontrast");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first().locator("mark")).toHaveText("kontrast");
    await expect(page.locator("[data-log-command]")).toHaveText(
      "git log --graph --oneline -i --grep=kontrast",
    );
    await expect(page.locator("[data-log-count]")).toHaveText(
      "1 of 22 commits",
    );
    await page.getByRole("button", { name: "Clear filters" }).first().click();
    await expect(rows(page)).toHaveCount(22);
    await expect(page.getByLabel("Search commit messages")).toHaveValue("");
  });

  test("keeps only commits that changed a folder, like git log -- <path>", async ({
    page,
  }) => {
    await page.goto("/log/portfolio/");
    const scripts = page.getByRole("button", {
      name: "Only commits that changed scripts/",
    });
    await scripts.click();
    await expect(scripts).toHaveAttribute("aria-pressed", "true");
    const expected = portfolioLog.log.commits.filter((c) => c.areas & 0b100);
    await expect(rows(page)).toHaveCount(expected.length);
    await expect(page.locator("[data-log-command]")).toHaveText(
      "git log --graph --oneline -- scripts/",
    );
  });

  test("a day in the activity strip filters to that day", async ({ page }) => {
    await page.goto("/log/portfolio/");
    const day = page.getByRole("button", { name: /^30 November 2026: / });
    await day.click();
    await expect(day).toHaveAttribute("aria-pressed", "true");
    const label = await day.getAttribute("aria-label");
    const count = Number(label?.match(/: (\d+) commit/)?.[1]);
    await expect(rows(page)).toHaveCount(count);
    await expect(page.locator("[data-log-command]")).toContainText(
      '--since="2026-11-30 00:00"',
    );
  });

  test("moves through commits with the keyboard and opens one's files", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/log/portfolio/");
    await expect(rows(page)).toHaveCount(22);
    await rows(page).first().focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
    const row = rows(page).nth(4);
    await expect(row).toBeFocused();
    await expect(row).toContainText("fc42698");
    await page.keyboard.press("Enter");
    await expect(row).toHaveAttribute("aria-current", "true");
    const panel = page.locator("[data-log-panel]");
    await expect(panel).toContainText(`commit ${portfolioFiles.oid}`);
    await expect(panel.locator(".log-files li")).toHaveCount(3);
    await expect(panel).toContainText("src/components/home/AskSection.astro");
    await expect(page).toHaveURL(/#fc42698$/);
  });

  test("a link with a commit hash opens that commit", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/log/portfolio/#fc42698");
    await expect(page.locator("[data-log-panel]")).toContainText(
      "fix: ivice polja za unos s kontrastom 3:1",
    );
    await expect(rows(page).filter({ hasText: "fc42698" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("a merge lists both parents and they open on click", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/log/portfolio/");
    await rows(page).first().click();
    const panel = page.locator("[data-log-panel]");
    await expect(panel).toContainText("Merge: 5609af2 012f59a");
    await panel.getByRole("link", { name: "012f59a" }).click();
    await expect(panel).toContainText("potvrđene prekretnice");
  });

  test("/ jumps to the search", async ({ page }) => {
    await page.goto("/log/portfolio/");
    await expect(rows(page)).toHaveCount(22);
    await page.locator("body").press("/");
    await expect(page.getByLabel("Search commit messages")).toBeFocused();
  });

  test("on a phone the commit opens as a sheet that Escape closes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/log/portfolio/");
    const panel = page.locator("[data-log-panel]");
    await expect(rows(page)).toHaveCount(22);
    await expect(panel).toBeHidden();
    await rows(page).nth(4).click();
    await expect(panel).toBeVisible();
    await expect(panel).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(rows(page).nth(4)).toBeFocused();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("a project's history is in its colour and in Bosnian on /bs/", async ({
    page,
  }) => {
    await page.goto("/bs/log/slotbook/");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "SlotBook, commit po commit",
      }),
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(12);
    await expect(page.locator("[data-log-count]")).toHaveText("235 commitova");
    await expect(
      page.getByRole("button", {
        name: "Samo commitovi koji su mijenjali docs/",
      }),
    ).toBeVisible();
    // A project's own main line is drawn in its colour, not the neutral one.
    await expect(page.locator("[data-log-graph] .log-ring-main")).toHaveCount(
      0,
    );
  });
});

test("says what failed and retries when GitHub is down", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/log/portfolio", (route) => {
    calls += 1;
    return calls === 1
      ? route.fulfill({
          status: 503,
          json: { message: "GitHub is not answering right now." },
        })
      : route.fulfill({ json: portfolioLog });
  });
  await page.goto("/log/portfolio/");
  await expect(page.locator("[data-log-state]")).toContainText(
    "GitHub is not answering right now, so the history did not load.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(rows(page)).toHaveCount(22);
});

test("case studies and the home page link to the history", async ({ page }) => {
  await page.goto("/projects/slotbook/");
  await expect(
    page.getByRole("link", { name: "Commit history" }).first(),
  ).toHaveAttribute("href", "/log/slotbook/");
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "initial commit" }),
  ).toHaveAttribute("href", "/log/portfolio/");
});
