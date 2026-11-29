import { test } from "@playwright/test";

// Screenshots for design review: home page at desktop and phone width, both themes.
const viewports = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;
const schemes = ["light", "dark"] as const;

for (const viewport of viewports) {
  for (const colorScheme of schemes) {
    test(`home ${viewport.name} ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `shots/home-${viewport.name}-${colorScheme}.png`,
        fullPage: true,
      });
    });
  }
}
