import { test } from "@playwright/test";

// Not a test: prints the CV pages to the PDFs that the site links to.
// Run `npm run cv:pdf` after changing src/data/cv.ts, then commit public/cv/.
for (const [locale, path] of [
  ["en", "/cv/"],
  ["bs", "/bs/cv/"],
] as const) {
  test(`print the ${locale} CV`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light", media: "print" });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: `public/cv/emin-ahbabovic-cv-${locale}.pdf`,
      format: "A4",
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
    });
  });
}
