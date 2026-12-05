import { expect, test } from "@playwright/test";

const paths = [
  "/",
  "/projects/",
  "/projects/slotbook/",
  "/projects/portfolio/",
  "/bs/projects/roomsplit/",
  "/about/",
  "/bs/cv/",
  "/missing/",
];

for (const path of paths) {
  for (const width of [390, 768, 1440]) {
    test(`no horizontal overflow on ${path} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => {
        const name = document.querySelector("h1");
        return {
          page:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
          name: name ? name.scrollWidth - name.clientWidth : 0,
        };
      });
      expect(overflow.page).toBeLessThanOrEqual(0);
      expect(overflow.name).toBeLessThanOrEqual(0);
    });
  }
}

test("the surname stays on one line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const lines = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    if (!h1) return 0;
    const lineHeight = parseFloat(getComputedStyle(h1).lineHeight);
    return Math.round(h1.getBoundingClientRect().height / lineHeight);
  });
  // "Emin" on the first line, "Ahbabović" on the second, never split.
  expect(lines).toBeLessThanOrEqual(2);
});
