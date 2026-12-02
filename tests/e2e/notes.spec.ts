import { expect, test } from "@playwright/test";

for (const [path, lang, heading] of [
  ["/notes/", "en", "Notes"],
  ["/bs/notes/", "bs", "Bilješke"],
] as const) {
  test(`${path} lists the notes, each opening in its own language`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);

    const links = await page.locator("main ol h2 a").evaluateAll((anchors) =>
      anchors.map((a) => ({
        href: a.getAttribute("href") ?? "",
        lang: a.closest("[lang]")?.getAttribute("lang") ?? "",
      })),
    );
    for (const link of links) {
      await page.goto(link.href);
      // The page around the note follows the site version; the canonical URL is the
      // version in the note's own language, and there are no translations to list.
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      const canonical = await page
        .locator('link[rel="canonical"]')
        .getAttribute("href");
      const own = new URL(canonical ?? "").pathname;
      expect(own.startsWith("/bs/")).toBe(link.lang === "bs");
      await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(
        0,
      );
    }
  });
}

test("the RSS feed has every note on the list and every page points to it", async ({
  page,
  request,
}) => {
  const response = await request.get("/rss.xml");
  expect(response.ok()).toBe(true);
  const xml = await response.text();
  expect(xml).toContain('<rss version="2.0"');

  await page.goto("/notes/");
  const listed = await page.locator("main ol h2 a").count();
  expect(xml.match(/<item>/g) ?? []).toHaveLength(listed);
  await expect(
    page.locator('link[rel="alternate"][type="application/rss+xml"]'),
  ).toHaveAttribute("href", "/rss.xml");
  await expect(page.getByRole("link", { name: "RSS feed" })).toHaveAttribute(
    "href",
    "/rss.xml",
  );
});
