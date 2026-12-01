import { expect, test, type Page } from "@playwright/test";
import { githubResult } from "./fixtures/github";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/github", (route) =>
    route.fulfill({ json: githubResult }),
  );
});

test.describe("HEAD", () => {
  test("pulses once when the page loads", async ({ page }) => {
    await page.goto("/");
    const pulse = page.locator("[data-graph-svg] .graph-pulse");
    await expect(pulse).toHaveCount(1);
    const animation = await pulse.evaluate(
      (el) => getComputedStyle(el).animationIterationCount,
    );
    expect(animation).toBe("1");
  });

  test("stays still with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("[data-graph-svg] .graph-pulse")).toBeHidden();
  });

  test("the name is at full width from the start", async ({ page }) => {
    await page.goto("/");
    const width = await page
      .locator("#hero-name")
      .evaluate((el) => getComputedStyle(el).fontVariationSettings);
    expect(width).toContain("125");
  });
});

test.describe("photo", () => {
  test("turns to colour on hover and on focus", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const photo = page.getByRole("img", { name: "Photo of Emin Ahbabović" });
    const colour = photo.locator(".photo-color");
    await expect(colour).toHaveCSS("opacity", "0");

    await photo.hover();
    await expect(colour).toHaveCSS("opacity", "1");

    await page.mouse.move(0, 0);
    await expect(colour).toHaveCSS("opacity", "0");
    await photo.focus();
    await expect(colour).toHaveCSS("opacity", "1");
  });
});

const revealed = (page: Page) =>
  page.evaluate(() => {
    const rect = document.querySelector("[data-graph-svg] clipPath rect");
    const svg = document.querySelector("[data-graph-svg]");
    return {
      shown: Number(rect?.getAttribute("height") ?? 0),
      total: Number(svg?.getAttribute("height") ?? 0),
    };
  });

test("the graph draws itself as the page scrolls and stays drawn", async ({
  page,
}) => {
  await page.goto("/");
  const start = await revealed(page);
  expect(start.shown).toBeLessThan(start.total);
  await page.mouse.wheel(0, 2500);
  await expect
    .poll(async () => (await revealed(page)).shown)
    .toBeGreaterThan(start.shown + 1000);
  const scrolled = (await revealed(page)).shown;
  await page.mouse.wheel(0, -2500);
  await page.waitForTimeout(200);
  expect((await revealed(page)).shown).toBe(scrolled);
});

test("with reduced motion the whole graph is there at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const { shown, total } = await revealed(page);
  expect(shown).toBeGreaterThan(total);
});
