import { expect, test, type Page } from "@playwright/test";
import { githubResult } from "./fixtures/github";

test("English home page has no prefix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(
    page.getByText("Open to internships, and I can start right away."),
  ).toBeVisible();
});

test("Bosnian home page lives under /bs/", async ({ page }) => {
  await page.goto("/bs/");
  await expect(page.locator("html")).toHaveAttribute("lang", "bs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(
    page.getByText("Otvoren sam za praksu i mogu početi odmah."),
  ).toBeVisible();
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
  // "… ago" only while the fixture's commits are days old: set the clock to when it was taken.
  await page.clock.setFixedTime(githubResult.snapshot.fetchedAt);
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
  const milestones = page
    .getByRole("region", { name: "SlotBook" })
    .getByRole("list", { name: "Milestones" });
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

test("the graph draws main, both branches and the initial commit next to the rows", async ({
  page,
}) => {
  await mockGithub(page);
  // Fully drawn at once: without scroll-driven animations (Firefox) the nodes below
  // the fold only appear when scrolled to.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const svg = page.locator("[data-graph-svg]");
  await expect(svg).toHaveAttribute("aria-hidden", "true");
  await expect(svg.locator(".graph-dot-head")).toHaveCount(1);
  await expect(svg.locator(".graph-dot-end")).toHaveCount(1);
  // Every row on main except the forks gets a ring; three milestones per branch.
  const onMain = await page
    .locator('[data-commit][data-lane="0"]:not([data-commit="fork"])')
    .count();
  await expect(svg.locator(".graph-dot-main")).toHaveCount(onMain);
  await expect(
    svg.locator("circle.graph-dot:not(.graph-dot-main)"),
  ).toHaveCount(6);
  // Main plus one path per branch.
  await expect(svg.locator("g > path")).toHaveCount(3);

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
  expect(offsets).toHaveLength(onMain + 6);
  for (const offset of offsets) expect(offset).toBeLessThan(2);
});

test("the header stays on top and switches the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const header = page.locator("header");
  await page.evaluate(() => window.scrollTo(0, 1200));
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

test("RoomSplit branches off on the other side with its own milestones", async ({
  page,
}) => {
  await mockGithub(page);
  await page.goto("/bs/");
  const branch = page.getByRole("region", { name: "RoomSplit" });
  await expect(branch.getByText("feature/roomsplit")).toBeVisible();
  const rows = branch
    .getByRole("list", { name: "Prekretnice" })
    .getByRole("link");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute(
    "href",
    "https://github.com/eminahbabovich/roomsplit/commit/77b86931d75ba6ec0b959a8517e1c352903cd4d8",
  );
  await expect(branch.getByText("RoomSplit isporučen")).toBeVisible();
});

test("the stack matrix says which project used what", async ({ page }) => {
  await page.goto("/");
  const table = page.getByRole("table");
  const header = table.getByRole("columnheader");
  await expect(header).toHaveText([
    "Technology",
    "SlotBook",
    "RoomSplit",
    "This site",
  ]);
  const testcontainers = table.getByRole("row", { name: /^Testcontainers/ });
  await expect(testcontainers.getByRole("cell")).toHaveText([
    "used",
    "not used",
    "not used",
  ]);
});

test("on a phone the stack matrix scrolls and keeps the technology column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const scroller = page.locator(".matrix-scroll");
  await scroller.scrollIntoViewIfNeeded();
  const first = page.getByRole("rowheader", { name: "Java", exact: true });
  const before = await first.boundingBox();
  await scroller.evaluate((el) => el.scrollBy({ left: 200 }));
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  const after = await first.boundingBox();
  expect(after?.x).toBe(before?.x);
});

test("history lists the projects and this site, newest first", async ({
  page,
}) => {
  await page.goto("/");
  const history = page.getByRole("region", { name: "History" });
  await expect(history.getByRole("listitem")).toHaveText([
    /This site.*commits/,
    /SlotBook.*235 commits/,
    /RoomSplit.*51 commits/,
    /2024.*Started software engineering at PTF Zenica/,
  ]);
  await expect(history.getByRole("link", { name: "SlotBook" })).toHaveAttribute(
    "href",
    "/projects/slotbook/",
  );
  await expect(
    history.getByRole("link", { name: "This site" }),
  ).toHaveAttribute("href", "/projects/portfolio/");
});

test("contact shows the address, the links and the initial commit", async ({
  page,
}) => {
  await page.goto("/");
  const contact = page.getByRole("region", { name: "Contact" });
  await expect(
    contact.getByRole("link", { name: "hello@eminahbabovic.com" }),
  ).toHaveAttribute("href", "mailto:hello@eminahbabovic.com");
  await expect(
    contact.getByRole("button", { name: "Copy email" }),
  ).toBeVisible();
  await expect(
    contact.getByRole("link", { name: "Download CV" }),
  ).toHaveAttribute("href", /\.pdf$/);
  await expect(contact.getByRole("link", { name: "LinkedIn" })).toBeVisible();
  await expect(page.locator('[data-commit="end"]')).toContainText(
    "initial commit",
  );
});
