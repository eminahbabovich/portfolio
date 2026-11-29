import { expect, test } from "@playwright/test";

test("skip link is the first tab stop and moves focus to main content", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("skip link is translated on the Bosnian page", async ({ page }) => {
  await page.goto("/bs/");
  await expect(
    page.getByRole("link", { name: "Preskoči na sadržaj" }),
  ).toBeAttached();
});
