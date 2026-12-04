import { test } from "@playwright/test";
import { githubResult } from "./fixtures/github";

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
        // Locally there is no GitHub token, so show the card with real recorded data.
        await page.route("**/api/github", (route) =>
          route.fulfill({ json: githubResult }),
        );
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
        // The GitHub card loads when it nears the viewport, which a full-page shot never does.
        const github = page.locator("[data-github]");
        if (await github.count()) {
          await github.scrollIntoViewIfNeeded();
          await github.locator("svg").waitFor();
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        await page.screenshot({
          path: `shots/${target.name}-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });
      });
    }
  }
}

// Close-ups of the race demo: the full one in the case study, the compact one opened
// under SlotBook on the home page.
const races = [
  { name: "race-case", path: "/projects/slotbook/", open: null },
  { name: "race-home", path: "/bs/", open: "Pokreni trku" },
] as const;

for (const target of races) {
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
        await page.route("**/api/github", (route) =>
          route.fulfill({ json: githubResult }),
        );
        await page.goto(target.path);
        await page.evaluate(() => document.fonts.ready);
        if (target.open) await page.getByText(target.open).click();
        // The sticky header would cover the top of an element shot.
        await page
          .locator(".site-header")
          .evaluate((header) =>
            header.style.setProperty("visibility", "hidden"),
          );
        const figure = page.locator("[data-race]");
        await figure.scrollIntoViewIfNeeded();
        await figure.locator("details").evaluate((d) => {
          (d as HTMLDetailsElement).open = true;
        });
        // The branch row too, so the close-up shows where the demo opens from.
        const shot = target.open ? page.locator(".race-row") : figure;
        await shot.screenshot({
          path: `shots/${target.name}-${viewport.name}-${colorScheme}.png`,
        });
      });
    }
  }
}
