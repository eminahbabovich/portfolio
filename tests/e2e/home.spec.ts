import { expect, test, type Page } from "@playwright/test";
import { githubResult } from "./fixtures/github";

test("English home page has no prefix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(page.getByText("Open to internships")).toBeVisible();
});

test("Bosnian home page lives under /bs/", async ({ page }) => {
  await page.goto("/bs/");
  await expect(page.locator("html")).toHaveAttribute("lang", "bs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(page.getByText("Otvoren za praksu")).toBeVisible();
});

test("unknown locale returns 404", async ({ request }) => {
  const response = await request.get("/de/");
  expect(response.status()).toBe(404);
});

test("the SlotBook branch links to the case study, demo and code", async ({
  page,
}) => {
  await page.goto("/");
  const branch = page.getByRole("region", { name: "SlotBook" });
  await expect(branch.getByText("feature/slotbook")).toBeVisible();
  await expect(
    branch.getByRole("link", { name: "Case study" }),
  ).toHaveAttribute("href", "/projects/slotbook/");
  await expect(branch.getByRole("link", { name: "Live demo" })).toBeVisible();
  await expect(
    branch.getByRole("link", { name: "Code on GitHub" }),
  ).toBeVisible();
});

// REDESIGN.md §8 drops the separate clock card; step 2 deletes this test with it.
test.fixme("clock shows the time in Zenica", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-clock]")).toHaveText(/^\d{2}:\d{2}$/);
});

async function mockGithub(page: Page, status = 200) {
  await page.route("**/api/github", (route) =>
    status === 200
      ? route.fulfill({ json: githubResult })
      : route.fulfill({ status, json: { message: "down" } }),
  );
}

const headLine = (page: Page) => page.locator('[data-commit="head"]');

test("the hero shows the latest public commit as HEAD", async ({ page }) => {
  await mockGithub(page);
  await page.goto("/");
  const latest = githubResult.snapshot.latest;
  if (!latest) throw new Error("fixture has no latest commit");
  const hash = latest.url.split("/commit/")[1]?.slice(0, 7) ?? "";
  const link = headLine(page).getByRole("link", {
    name: /Latest public commit/,
  });
  await expect(link).toHaveText(hash);
  await expect(link).toHaveAttribute("href", latest.url);
  await expect(headLine(page)).toContainText("HEAD → main");
  await expect(headLine(page)).toContainText("open-to-internships");
  await expect(headLine(page).locator("time")).toHaveText(/ago$/);
});

test("without GitHub data the hero keeps only HEAD → main", async ({
  page,
}) => {
  await mockGithub(page, 503);
  await page.goto("/");
  await expect(headLine(page)).toContainText("HEAD → main");
  await expect(headLine(page).locator("[data-head-hash]")).toHaveText("");
  await expect(headLine(page).getByRole("link")).toHaveCount(0);
});

test("SlotBook milestones link to real commits and show a tooltip on focus", async ({
  page,
}) => {
  await mockGithub(page);
  await page.goto("/");
  const milestones = page.getByRole("list", { name: "Milestones" });
  const rows = milestones.getByRole("link");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute(
    "href",
    "https://github.com/eminahbabovich/SlotBook/commit/2b6d9e3aa9bef7f24ee32ec8c5336030e67cfab5",
  );
  const tip = page.locator("#tip-slotbook-2b6d9e3");
  await expect(tip).toBeHidden();
  await rows.first().focus();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("2b6d9e3aa9bef7f24ee32ec8c5336030e67cfab5");
  await expect(rows.first()).toHaveAccessibleDescription(
    /146 lines added, 0 removed/,
  );
  await expect(page.getByText("SlotBook shipped")).toBeVisible();
});

test("the graph draws HEAD, the branch and its merge next to the rows", async ({
  page,
}) => {
  await mockGithub(page);
  await page.goto("/");
  const svg = page.locator("[data-graph-svg]");
  await expect(svg).toHaveAttribute("aria-hidden", "true");
  await expect(svg.locator(".graph-dot-head")).toHaveCount(1);
  // HEAD and the merge sit on main; the three milestones sit on the branch.
  await expect(svg.locator(".graph-dot-main")).toHaveCount(2);
  await expect(
    svg.locator("circle.graph-dot:not(.graph-dot-main)"),
  ).toHaveCount(3);
  await expect(svg.locator("path")).toHaveCount(2);

  // Every node lines up with its row, within a pixel or two.
  const offsets = await page.evaluate(() => {
    const dots = Array.from(
      document.querySelectorAll<SVGCircleElement>(
        "[data-graph-svg] circle[data-row]",
      ),
    );
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>("[data-commit]"),
    );
    return dots.map((dot) => {
      const row = rows[Number(dot.dataset.row)];
      const anchor = row?.querySelector("[data-commit-anchor]") ?? row;
      const a = anchor?.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      return a ? Math.abs(a.top + a.height / 2 - (d.top + d.height / 2)) : 99;
    });
  });
  expect(offsets).toHaveLength(5);
  for (const offset of offsets) expect(offset).toBeLessThan(2);
});

test("the header stays on top and switches the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const header = page.locator("header");
  await page.mouse.wheel(0, 1200);
  await expect
    .poll(() => header.evaluate((el) => el.getBoundingClientRect().top))
    .toBe(0);

  await header.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(
    header.getByRole("button", { name: "Switch to dark theme" }),
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
    "light",
  );
});
