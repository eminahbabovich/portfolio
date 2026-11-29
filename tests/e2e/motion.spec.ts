import { expect, test } from "@playwright/test";

test.describe("intro", () => {
  test("plays on the first visit of a session only", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-intro", "");

    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  });

  test("is skipped with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("html")).not.toHaveAttribute("data-intro");
  });

  test("ends with every card visible and the name at full width", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForTimeout(2000);

    const opacities = await page
      .locator("#main > *")
      .evaluateAll((cards) =>
        cards.map((card) => getComputedStyle(card).opacity),
      );
    expect(opacities.every((opacity) => opacity === "1")).toBe(true);

    const width = await page
      .locator("#hero-name > span")
      .first()
      .evaluate((span) => getComputedStyle(span).fontVariationSettings);
    expect(width).toContain("125");
  });
});

test.describe("hero tilt", () => {
  test("leans toward the mouse and settles when it leaves", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const hero = page.locator(".hero-plate");
    const box = await hero.boundingBox();
    if (!box) throw new Error("hero plate is not rendered");

    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1, {
      steps: 5,
    });
    await expect(hero).toHaveAttribute("data-tilting", "");
    const tilt = await hero.evaluate((el) =>
      el.style.getPropertyValue("--tilt-y"),
    );
    expect(Number.parseFloat(tilt)).toBeGreaterThan(0);

    await page.mouse.move(box.x + box.width + 200, box.y + box.height + 200);
    await expect(hero).not.toHaveAttribute("data-tilting");
  });

  test("stays still with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const hero = page.locator(".hero-plate");
    const box = await hero.boundingBox();
    if (!box) throw new Error("hero plate is not rendered");

    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1, {
      steps: 5,
    });
    await page.waitForTimeout(200);
    await expect(hero).not.toHaveAttribute("data-tilting");
  });
});
