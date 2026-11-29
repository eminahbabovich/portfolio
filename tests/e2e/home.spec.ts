import { expect, test } from "@playwright/test";

test("English home page has no prefix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(page.getByText("Open to internships")).toBeVisible();
});

test("Bosnian home page lives under /bs/", async ({ page }) => {
  await page.goto("/bs/");
  await expect(page.locator("html")).toHaveAttribute("lang", "bs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Emin Ahbabović",
  );
  await expect(page.getByText("Otvoren za praksu")).toBeVisible();
});

test("unknown locale returns 404", async ({ request }) => {
  const response = await request.get("/de/");
  expect(response.status()).toBe(404);
});

test("home page lists both projects with live and code links", async ({
  page,
}) => {
  await page.goto("/");
  for (const name of ["SlotBook", "RoomSplit"]) {
    const card = page.getByRole("article", { name });
    await expect(card.getByRole("link", { name: "Live demo" })).toBeVisible();
    await expect(
      card.getByRole("link", { name: "Code on GitHub" }),
    ).toBeVisible();
  }
});

test("clock shows the time in Zenica", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-clock]")).toHaveText(/^\d{2}:\d{2}$/);
});
