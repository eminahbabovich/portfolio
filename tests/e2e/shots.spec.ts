import { test } from "@playwright/test";

// Screenshots for design review: each page at desktop and phone width, both themes.
const pages = [
  { name: "home", path: "/" },
  { name: "projects", path: "/projects/" },
  { name: "slotbook", path: "/projects/slotbook/" },
  { name: "about", path: "/about/" },
  { name: "cv", path: "/bs/cv/" },
  { name: "404", path: "/missing/" },
] as const;
const viewports = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;
const schemes = ["light", "dark"] as const;

for (const target of pages) {
  for (const viewport of viewports) {
    for (const colorScheme of schemes) {
      test(`${target.name} ${viewport.name} ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto(target.path);
        await page.evaluate(() => document.fonts.ready);
        // Full-page shots never scroll, so lazy images below the fold would stay blank.
        await page.evaluate(() =>
          Promise.all(
            Array.from(document.images, (img) => {
              img.loading = "eager";
              return img.decode().catch(() => undefined);
            }),
          ),
        );
        await page.screenshot({
          path: `shots/${target.name}-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });
      });
    }
  }
}
