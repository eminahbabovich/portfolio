import { test } from "@playwright/test";
import { localeOfPath } from "../../src/i18n/utils";
import { ogImagePath, ogImageSize, ogTemplatePath } from "../../src/lib/seo";

// Not a test: photographs the share image of every page in the sitemap into public/og/.
// Run `npm run og` after changing a page title or description, then commit public/og/.
test("photograph the share images", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    (match) => new URL(match[1] ?? "").pathname,
  );

  await page.setViewportSize(ogImageSize);
  for (const path of paths) {
    const locale = localeOfPath(path);
    await page.goto(ogTemplatePath(path, locale));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `public${ogImagePath(path, locale)}`,
      type: "jpeg",
      quality: 88,
    });
  }
});
