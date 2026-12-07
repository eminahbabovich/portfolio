import { expect, test } from "@playwright/test";
import { allowClipboard } from "./fixtures/browser";

test("about lists education, languages and what I look for", async ({
  page,
}) => {
  await page.goto("/about/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About");
  await expect(
    page.getByText("Polytechnic Faculty, University of Zenica"),
  ).toBeVisible();
  await expect(page.getByText("German")).toBeVisible();
  await expect(page.getByText(/internship or a junior position/)).toBeVisible();
  await expect(page.getByRole("link", { name: "SlotBook" })).toHaveAttribute(
    "href",
    "/projects/slotbook/",
  );
});

test("the Bosnian about page is in Bosnian", async ({ page }) => {
  await page.goto("/bs/about/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O meni");
  await expect(
    page.getByText("Politehnički fakultet", { exact: false }),
  ).toBeVisible();
});

for (const [path, file] of [
  ["/cv/", "/cv/emin-ahbabovic-cv.pdf"],
  ["/bs/cv/", "/cv/emin-ahbabovic-cv.pdf"],
] as const) {
  test(`${path} shows the CV and its PDF downloads`, async ({
    page,
    request,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Emin Ahbabović",
    );
    const download = page.locator(`main a[href="${file}"]`);
    await expect(download).toBeVisible();
    const response = await request.get(file);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
  });
}

test("an unknown path returns the 404 page with the requested path", async ({
  page,
}) => {
  const response = await page.goto("/no-such-page/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Page not found",
  );
  await expect(page.getByText("git checkout /no-such-page/")).toBeVisible();
  await expect(page.getByText("fatal: page not found")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Idi na početnu" }),
  ).toHaveAttribute("href", "/bs/");
  // Nothing on the site is close to this path, so there is no guess.
  await expect(page.getByText("The most similar")).toBeHidden();
});

test("a mistyped path names the most similar page", async ({ page }) => {
  await page.goto("/projetcs/slotbok");
  await expect(page.getByText("The most similar pages are")).toBeVisible();
  // The whole path with two typos beats a page that only shares the last segment.
  await expect(page.locator("[data-similar-list] a").first()).toHaveAttribute(
    "href",
    "/projects/slotbook/",
  );
});

test("a mistyped Bosnian path is answered in Bosnian", async ({ page }) => {
  await page.goto("/bs/projekti/");
  await expect(page.getByText("fatal: stranica nije pronađena")).toBeVisible();
  await expect(page.getByText("Najsličnija stranica je")).toBeVisible();
  await expect(page.getByRole("link", { name: "/bs/projects/" })).toBeVisible();
});

test("copy email puts the address on the clipboard and says so", async ({
  page,
  context,
  browserName,
}) => {
  const canRead = await allowClipboard(context, browserName);
  await page.goto("/about/");
  await page.getByRole("button", { name: "Copy email" }).click();
  await expect(page.locator("#toast")).toHaveText("Email copied");
  if (!canRead) return;
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe("hello@eminahbabovic.com");
});

test("copy email selects the address when the clipboard is blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("blocked")) },
    });
  });
  await page.goto("/bs/about/");
  await page.getByRole("button", { name: "Kopiraj email" }).click();
  await expect(page.locator("#toast")).toContainText("Email je označen");
  const selected = await page.evaluate(() => getSelection()?.toString());
  expect(selected).toBe("hello@eminahbabovic.com");
});

test("the language switch keeps the current page", async ({ page }) => {
  await page.goto("/projects/slotbook/");
  await page.getByRole("link", { name: "Bosanski" }).click();
  await expect(page).toHaveURL("/bs/projects/slotbook/");
  await expect(page.locator("html")).toHaveAttribute("lang", "bs");

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL("/projects/slotbook/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("every page lists both languages as alternates", async ({ page }) => {
  await page.goto("/bs/about/");
  const alternates = page.locator('head link[rel="alternate"]');
  await expect(alternates.and(page.locator('[hreflang="en"]'))).toHaveAttribute(
    "href",
    "https://eminahbabovic.com/about/",
  );
  await expect(alternates.and(page.locator('[hreflang="bs"]'))).toHaveAttribute(
    "href",
    "https://eminahbabovic.com/bs/about/",
  );
  await expect(
    alternates.and(page.locator('[hreflang="x-default"]')),
  ).toHaveAttribute("href", "https://eminahbabovic.com/about/");
});

test("the 404 page has no language switch or alternates", async ({ page }) => {
  await page.goto("/no-such-page/");
  // Translations only: the RSS feed link is on every page, this one included.
  await expect(
    page.locator('head link[rel="alternate"][hreflang]'),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bosanski" })).toHaveCount(0);
});

test("every page has a description and a canonical URL", async ({ page }) => {
  await page.goto("/bs/projects/roomsplit/");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /cimere/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://eminahbabovic.com/bs/projects/roomsplit/",
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "bs_BA",
  );
});

test("the home page describes Emin as a schema.org Person", async ({
  page,
}) => {
  await page.goto("/");
  const json = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  const person = JSON.parse(json ?? "{}") as Record<string, unknown>;
  expect(person["@type"]).toBe("Person");
  expect(person.name).toBe("Emin Ahbabović");
});

test("every sitemap URL is a page that exists", async ({ page, request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1] ?? "");
  expect(urls.length).toBeGreaterThanOrEqual(12);
  for (const url of urls) {
    const path = new URL(url).pathname;
    const pageResponse = await page.goto(path);
    expect(pageResponse?.status(), path).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      url,
    );
    // A missing image means `npm run og` was not run after adding the page.
    const image = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const imageResponse = await request.get(new URL(image ?? "").pathname);
    expect(imageResponse.status(), `${path} share image`).toBe(200);
    expect(imageResponse.headers()["content-type"]).toContain("image/jpeg");
  }
});

test("robots.txt points at the sitemap", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(await response.text()).toContain(
    "Sitemap: https://eminahbabovic.com/sitemap.xml",
  );
});
