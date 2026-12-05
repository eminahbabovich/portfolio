import { expect, test } from "@playwright/test";

test("the home page links each project to its case study", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("region", { name: "SlotBook" })
    .getByRole("link", { name: "Case study" })
    .click();
  await expect(page).toHaveURL(/\/projects\/slotbook\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SlotBook");
});

test("the projects page lists every project", async ({ page }) => {
  await page.goto("/projects/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
  for (const name of ["SlotBook", "RoomSplit", "eminahbabovic.com"]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
  // The first screenshot is the largest paint, so it is not lazy.
  await expect(
    page.getByRole("region", { name: "SlotBook" }).locator("img"),
  ).toHaveAttribute("loading", "eager");
  await expect(
    page.getByRole("navigation", { name: "Main" }).getByRole("link", {
      name: "Projects",
    }),
  ).toHaveAttribute("aria-current", "page");
});

for (const [path, heading, nav] of [
  ["/projects/roomsplit/", "How a request travels", "All projects"],
  ["/bs/projects/roomsplit/", "Put jednog zahtjeva", "Svi projekti"],
] as const) {
  test(`case study ${path} has its sections and links`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "RoomSplit",
    );
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: nav })).toBeVisible();
    await expect(page.locator(".architecture > li")).toHaveCount(3);
    // Every Markdown image is optimised and has alt text.
    for (const img of await page.locator(".prose img").all()) {
      await expect(img).toHaveAttribute("alt", /.+/);
      await expect(img).toHaveAttribute("src", /\/_astro\/.+\.(webp|avif)/);
    }
  });
}

test("this site has a case study but no branch on the home page", async ({
  page,
}) => {
  await page.goto("/projects/portfolio/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "eminahbabovic.com",
  );
  await expect(
    page.getByRole("heading", {
      name: "A job ad comparison that cannot overclaim",
    }),
  ).toBeVisible();
  // The visitor is already on the live site, so there is no "Live demo".
  await expect(page.getByRole("link", { name: "Live demo" })).toHaveCount(0);
  await page.goto("/");
  await expect(
    page.getByRole("region", { name: "eminahbabovic.com" }),
  ).toHaveCount(0);
});

test("the Bosnian case study uses Bosnian dates", async ({ page }) => {
  await page.goto("/bs/projects/slotbook/");
  await expect(page.getByText("10–28. novembra 2026.")).toBeVisible();
});

test("a milestone on the case study jumps to the text that explains it", async ({
  page,
}) => {
  await page.goto("/projects/slotbook/");
  const milestones = page.getByRole("navigation", { name: "Milestones" });
  const commit = milestones.getByRole("link", {
    name: /Twenty concurrent bookings, one winner/,
  });
  await expect(commit).toHaveAttribute(
    "href",
    "#twenty-clicks-at-once-one-slot",
  );
  await commit.click();
  await expect(
    page.getByRole("heading", { name: "Twenty clicks at once, one slot" }),
  ).toBeInViewport();
  // The graph draws the branch and its three milestones beside the list.
  await expect(
    page.locator("[data-graph-svg] circle.graph-dot:not(.graph-dot-main)"),
  ).toHaveCount(3);
});

test("the Bosnian case study links to Bosnian headings", async ({ page }) => {
  await page.goto("/bs/projects/roomsplit/");
  await expect(
    page
      .getByRole("navigation", { name: "Prekretnice" })
      .getByRole("link", { name: /Najmanje uplata/ }),
  ).toHaveAttribute("href", "#najmanje-uplata-tačno");
});
