import { expect, test, type Page } from "@playwright/test";

const terminal = (page: Page) => page.getByRole("dialog", { name: "Terminal" });
const input = (page: Page) => terminal(page).getByRole("textbox");
const log = (page: Page) => terminal(page).getByRole("log");

async function run(page: Page, command: string) {
  await input(page).fill(command);
  await input(page).press("Enter");
}

test("the first load fetches neither the terminal nor its font", async ({
  page,
}) => {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(urls.filter((url) => /terminal\.[\w-]+\.js/.test(url))).toEqual([]);

  // The JetBrains Mono files named in the page's @font-face rules must not be fetched yet.
  const html = await page.content();
  const monoFiles = [
    ...html.matchAll(
      /@font-face\{font-family:"JetBrains Mono[^}]*?url\("([^"]+)"/g,
    ),
  ].map((match) => match[1] ?? "");
  expect(monoFiles.length).toBeGreaterThan(0);
  for (const file of monoFiles) {
    expect(urls.some((url) => url.endsWith(file))).toBe(false);
  }
});

test("the backtick key opens it and help lists the commands", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Backquote");
  await expect(input(page)).toBeFocused();
  await run(page, "help");
  for (const name of ["whoami", "projects", "open <project>", "lang en|bs"]) {
    await expect(log(page)).toContainText(name);
  }
});

test("open goes to the case study in the page's language", async ({ page }) => {
  await page.goto("/bs/");
  await page.keyboard.press("Backquote");
  await run(page, "open slotbook");
  await expect(page).toHaveURL("/bs/projects/slotbook/");
});

test("Tab completes and arrows bring back earlier commands", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Backquote");
  await input(page).fill("who");
  await input(page).press("Tab");
  await expect(input(page)).toHaveValue("whoami ");
  await input(page).press("Enter");
  await expect(log(page)).toContainText("Emin Ahbabović");

  await run(page, "stack");
  await input(page).press("ArrowUp");
  await expect(input(page)).toHaveValue("stack");
  await input(page).press("ArrowUp");
  await expect(input(page)).toHaveValue("whoami ");
  await input(page).press("ArrowDown");
  await expect(input(page)).toHaveValue("stack");
});

test("unknown commands point to help", async ({ page }) => {
  await page.goto("/bs/");
  await page.keyboard.press("Backquote");
  await run(page, "ls");
  await expect(log(page)).toContainText(
    "komanda ne postoji: ls. Upiši help da vidiš komande.",
  );
});

test("theme and lang change the page", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/about/");
  await page.keyboard.press("Backquote");
  await run(page, "theme");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(log(page)).toContainText("Switched to dark theme");
  await run(page, "lang bs");
  await expect(page).toHaveURL("/bs/about/");
});

test("contact copies the email inside the terminal", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.keyboard.press("Backquote");
  await run(page, "contact");
  await terminal(page).getByRole("button", { name: "Copy email" }).click();
  await expect(log(page)).toContainText("Email copied");
});

test("Escape and exit close it", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Backquote");
  await expect(terminal(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(terminal(page)).toBeHidden();

  await page.keyboard.press("Backquote");
  await run(page, "exit");
  await expect(terminal(page)).toBeHidden();
});

test("the palette opens the terminal", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("terminal");
  await page.keyboard.press("Enter");
  await expect(input(page)).toBeFocused();
});

test("typing a backtick in a field does not open it", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").press("Backquote");
  await expect(terminal(page)).toBeHidden();
});
