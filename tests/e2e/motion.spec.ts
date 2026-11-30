import { expect, test } from "@playwright/test";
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
