import { expect, test, type Page } from "@playwright/test";
import { allowClipboard } from "./fixtures/browser";
import { githubResult } from "./fixtures/github";

const dialog = (page: Page) => page.getByRole("dialog");
const search = (page: Page) => dialog(page).getByRole("combobox");

// Locally /api/github has no token and answers 503, which Chrome logs as a console error.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/github", (route) =>
    route.fulfill({ json: githubResult }),
  );
});

test("the first load does not download the palette", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(scripts.filter((url) => /mount|client\./.test(url))).toEqual([]);
});

test("Ctrl+K opens the palette and Enter goes to the page", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await expect(search(page)).toBeFocused();
  await page.keyboard.type("about");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/about/");
  expect(errors).toEqual([]);
});

test("search finds an action by its Bosnian name on an English page", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await search(page).fill("Preuzmi");
  await expect(
    dialog(page).getByRole("option", { name: "Download CV" }),
  ).toBeVisible();
});

test("an unknown search says what to try instead", async ({ page }) => {
  await page.goto("/bs/");
  await page.keyboard.press("Control+k");
  await search(page).fill("qqqq");
  await expect(dialog(page)).toContainText("Nema rezultata");
});

test("the palette switches and remembers the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await search(page).fill("dark theme");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#toast")).toHaveText("Switched to dark theme");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.keyboard.press("Control+k");
  await search(page).fill("system");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
});

test("the palette switches language on the same page", async ({ page }) => {
  await page.goto("/projects/roomsplit/");
  await page.keyboard.press("Control+k");
  await search(page).fill("Bosanski");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/bs/projects/roomsplit/");
});

test("the header button opens it on a phone and Escape gives focus back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/bs/");
  const button = page.getByRole("button", { name: /Brze akcije/ });
  await button.click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(button).toBeFocused();
});

test("copy email from the palette confirms it", async ({
  page,
  context,
  browserName,
}) => {
  await allowClipboard(context, browserName);
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await search(page).fill("copy");
  await page.keyboard.press("Enter");
  await expect(page.locator("#toast")).toHaveText("Email copied");
});

test("a Bosnian search lists only the matching actions", async ({ page }) => {
  await page.goto("/bs/");
  await page.keyboard.press("Control+k");
  await search(page).fill("tema");
  await expect(dialog(page).getByRole("option")).toHaveText([
    // "sistema" contains the search in the label itself, so it comes first.
    "Prati temu sistema",
    "Prebaci na svijetlu temu",
    "Prebaci na tamnu temu",
  ]);
});
