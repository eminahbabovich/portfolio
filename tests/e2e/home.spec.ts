import { expect, test } from "@playwright/test";

test("English home page has no prefix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hello");
});

test("Bosnian home page lives under /bs/", async ({ page }) => {
  await page.goto("/bs/");
  await expect(page.locator("html")).toHaveAttribute("lang", "bs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zdravo");
});

test("unknown locale returns 404", async ({ request }) => {
  const response = await request.get("/de/");
  expect(response.status()).toBe(404);
});
