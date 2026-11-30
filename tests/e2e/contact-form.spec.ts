import { expect, test, type Page, type Route } from "@playwright/test";
import { stubTurnstile } from "./fixtures/turnstile";

test.beforeEach(async ({ page }) => {
  await stubTurnstile(page);
});

const form = (page: Page) => page.locator("[data-contact-form]");
const field = (page: Page, label: string | RegExp) =>
  form(page).getByLabel(label, { exact: true });
const status = (page: Page) => form(page).getByRole("status");

async function fillValid(page: Page) {
  await field(page, "Name").fill("Amra Hodžić");
  await field(page, "Email").fill("amra@example.com");
  await field(page, "Message").fill("Imate li vremena za razgovor o praksi?");
}

function answer(status: number, json: unknown) {
  return (route: Route) => route.fulfill({ status, json });
}

test("the about page loads no form code until someone uses the form", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.goto("/about/");
  await page.waitForLoadState("networkidle");
  expect(scripts.filter((url) => url.includes("contact-form-impl"))).toEqual(
    [],
  );
  await field(page, "Name").focus();
  await expect
    .poll(() => scripts.some((url) => url.includes("contact-form-impl")))
    .toBe(true);
});

test("an empty form names every field and sends nothing", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/contact", (route) => {
    calls++;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/about/");
  await form(page).getByRole("button", { name: "Send message" }).click();

  await expect(form(page)).toContainText("Write your name.");
  await expect(form(page)).toContainText(
    "Write your email address, so I can reply.",
  );
  await expect(form(page)).toContainText("Write a message.");
  await expect(field(page, "Name")).toBeFocused();
  await expect(field(page, "Email")).toHaveAttribute("aria-invalid", "true");
  expect(calls).toBe(0);
});

test("fixing a field clears only its own message", async ({ page }) => {
  await page.goto("/about/");
  await form(page).getByRole("button", { name: "Send message" }).click();
  await field(page, "Name").fill("Amra");
  await expect(form(page)).not.toContainText("Write your name.");
  await expect(field(page, "Name")).not.toHaveAttribute("aria-invalid");
  await expect(form(page)).toContainText("Write a message.");
});

test("a sent message clears the form and says so", async ({ page }) => {
  let sent: Record<string, unknown> | undefined;
  await page.route("**/api/contact", (route) => {
    sent = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/about/");
  await fillValid(page);
  await form(page).getByRole("button", { name: "Send message" }).click();

  await expect(status(page)).toHaveText(
    "Message sent. I'll reply within a few days.",
  );
  await expect(field(page, "Message")).toHaveValue("");
  expect(sent).toMatchObject({
    name: "Amra Hodžić",
    email: "amra@example.com",
    website: "",
    token: "stub-token",
  });
});

test("speaks Bosnian and explains a bad email address", async ({ page }) => {
  await page.goto("/bs/about/");
  await form(page).getByLabel("Ime", { exact: true }).fill("Amra");
  await form(page).getByLabel("Email", { exact: true }).fill("amra@");
  await form(page).getByLabel("Poruka", { exact: true }).fill("Zdravo");
  await form(page).getByRole("button", { name: "Pošalji poruku" }).click();
  await expect(form(page)).toContainText(
    "Email adresa izgleda nepotpuno. Provjeri je, npr. ime@primjer.com.",
  );
});

test("shows the server's field errors", async ({ page }) => {
  await page.route(
    "**/api/contact",
    answer(400, {
      ok: false,
      code: "invalid_request",
      fields: { email: "email_invalid" },
    }),
  );
  await page.goto("/about/");
  await fillValid(page);
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(form(page)).toContainText("The email address looks incomplete.");
  await expect(field(page, "Email")).toBeFocused();
});

for (const [code, httpStatus, text] of [
  ["rate_limited", 429, "Wait a minute and send again."],
  ["turnstile_failed", 403, "The spam check did not pass."],
  ["send_failed", 502, "Email me at ahbabovicemin2005@gmail.com instead."],
  ["not_configured", 503, "The form is not set up yet."],
] as const) {
  test(`explains ${code}`, async ({ page }) => {
    await page.route("**/api/contact", answer(httpStatus, { ok: false, code }));
    await page.goto("/about/");
    await fillValid(page);
    await form(page).getByRole("button", { name: "Send message" }).click();
    await expect(status(page)).toContainText(text);
    // The text stays, so the visitor can try again.
    await expect(field(page, "Message")).not.toHaveValue("");
  });
}

test("says when the server cannot be reached", async ({ page }) => {
  await page.route("**/api/contact", (route) => route.abort("failed"));
  await page.goto("/about/");
  await fillValid(page);
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(status(page)).toHaveText(
    "The server did not answer. Check your connection and send again.",
  );
});

test("counts the characters in the message", async ({ page }) => {
  await page.goto("/about/");
  await field(page, "Message").fill("Zdravo");
  await expect(form(page)).toContainText("6 of 2000 characters");
});

test("Tab skips the honeypot", async ({ page }) => {
  await page.goto("/about/");
  await field(page, "Message").focus();
  await page.keyboard.press("Tab");
  await expect(
    form(page).getByRole("button", { name: "Send message" }),
  ).toBeFocused();
});

// Step 2 of REDESIGN.md §11 brings contact back to the home page.
test.fixme("the contact card links to the form", async ({ page }) => {
  await page.goto("/bs/");
  await page.getByRole("link", { name: "Napiši poruku" }).click();
  await expect(page).toHaveURL("/bs/about/#contact");
  await expect(
    page.getByRole("heading", { name: "Pošalji mi poruku" }),
  ).toBeInViewport();
});

test("a Turnstile that cannot load is reported and nothing is sent", async ({
  page,
}) => {
  let calls = 0;
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.abort("failed"),
  );
  await page.route("**/api/contact", (route) => {
    calls++;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/about/");
  await fillValid(page);
  await form(page).getByRole("button", { name: "Send message" }).click();
  await expect(status(page)).toContainText("The spam check did not pass.");
  expect(calls).toBe(0);
});
