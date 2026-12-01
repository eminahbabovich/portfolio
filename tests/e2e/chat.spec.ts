import { expect, test, type Page, type Route } from "@playwright/test";
import { stubTurnstile } from "./fixtures/turnstile";

const ANSWER =
  "He built two projects with it:\n\n* **SlotBook**, see [the case study](/projects/slotbook/)\n* RoomSplit\n\nEmail hello@eminahbabovic.com for more.";

interface Sent {
  locale: string;
  messages: { role: string; content: string }[];
  token: string;
  session: string;
}

/** Answers every question with ANSWER and remembers what the panel sent. */
async function mockChat(page: Page, reply?: (route: Route) => Promise<void>) {
  const sent: Sent[] = [];
  await page.route("**/api/chat", async (route) => {
    sent.push(route.request().postDataJSON() as Sent);
    if (reply) return reply(route);
    return route.fulfill({
      status: 200,
      contentType: "text/plain; charset=utf-8",
      headers: { "x-chat-session": "123.signed" },
      body: ANSWER,
    });
  });
  return sent;
}

const panel = (page: Page) =>
  page.getByRole("dialog", { name: /ask about my work|pitaj o mom radu/i });

test.beforeEach(async ({ page }) => {
  await stubTurnstile(page);
  await page.route("**/api/github", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
});

test("the home page loads no panel code until the assistant is opened", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await mockChat(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(scripts.some((url) => url.includes("panel"))).toBe(false);
  await page.getByRole("link", { name: "Ask about me" }).click();
  await expect(panel(page)).toBeVisible();
});

test("a suggested question gets a streamed, linked answer", async ({
  page,
}) => {
  const sent = await mockChat(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Ask about me" }).click();
  const dialog = panel(page);
  await dialog
    .getByRole("button", { name: "What did Emin build with Spring Boot?" })
    .click();

  await expect(dialog.getByRole("log")).toContainText("He built two projects");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await expect(dialog.locator("strong")).toHaveText("SlotBook");
  await expect(
    dialog.getByRole("link", { name: "the case study" }),
  ).toHaveAttribute("href", "/projects/slotbook/");
  await expect(
    dialog.getByRole("link", { name: "hello@eminahbabovic.com" }),
  ).toHaveAttribute("href", "mailto:hello@eminahbabovic.com");
  expect(sent[0]).toMatchObject({
    locale: "en",
    messages: [
      { role: "user", content: "What did Emin build with Spring Boot?" },
    ],
    token: "stub-token",
    session: "",
  });
});

test("the $ ask line opens the assistant with the typed question", async ({
  page,
}) => {
  const sent = await mockChat(page);
  await page.goto("/");
  const ask = page.getByRole("region", { name: "Ask about my work" });
  await ask
    .getByRole("textbox", { name: "Your question" })
    .fill("Does he know Docker?");
  await ask.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(panel(page).getByRole("log")).toContainText(
    "He built two projects",
  );
  expect(sent[0]?.messages).toEqual([
    { role: "user", content: "Does he know Docker?" },
  ]);
});

test("a suggested question under $ ask is sent as it is", async ({ page }) => {
  const sent = await mockChat(page);
  await page.goto("/bs/");
  await page
    .getByRole("region", { name: "Pitaj o mom radu" })
    .getByRole("button", { name: "Šta je Emin napravio u Spring Bootu?" })
    .click();
  await expect(panel(page).getByRole("log")).toContainText(
    "He built two projects",
  );
  expect(sent[0]).toMatchObject({
    locale: "bs",
    messages: [
      { role: "user", content: "Šta je Emin napravio u Spring Bootu?" },
    ],
  });
});

test("follow-up questions reuse the session and send the conversation", async ({
  page,
}) => {
  const sent = await mockChat(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Ask about me" }).click();
  const dialog = panel(page);
  const input = dialog.getByRole("textbox", { name: "Your question" });
  await input.fill("Who is Emin?");
  await input.press("Enter");
  await expect(dialog.getByRole("log")).toContainText("He built two projects");
  await expect(input).toBeFocused();
  await input.fill("And RoomSplit?");
  await input.press("Enter");
  await expect(dialog.getByText("And RoomSplit?")).toBeVisible();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ token: "", session: "123.signed" });
  expect(sent[1]?.messages.map((m) => m.role)).toEqual([
    "user",
    "assistant",
    "user",
  ]);
});

test("an expired session gets a fresh Turnstile token", async ({ page }) => {
  let calls = 0;
  const sent = await mockChat(page, async (route) => {
    calls++;
    if (calls === 1) {
      return route.fulfill({
        status: 403,
        json: { ok: false, code: "turnstile_failed", message: "x" },
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "text/plain",
      headers: { "x-chat-session": "123.signed" },
      body: "Answer.",
    });
  });
  await page.goto("/");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "chat",
      JSON.stringify({ history: [], session: "old.session" }),
    ),
  );
  await page.getByRole("link", { name: "Ask about me" }).click();
  const input = panel(page).getByRole("textbox", { name: "Your question" });
  await input.fill("Hi");
  await input.press("Enter");
  await expect(panel(page).getByRole("log")).toContainText("Answer.");
  expect(sent.map((s) => [s.session, s.token])).toEqual([
    ["old.session", ""],
    ["", "stub-token"],
  ]);
});

test("when the assistant rests it offers the email", async ({ page }) => {
  await mockChat(page, (route) =>
    route.fulfill({
      status: 503,
      json: {
        ok: false,
        code: "daily_limit",
        message: "Asistent se danas odmara. Piši mi mailom.",
      },
    }),
  );
  await page.goto("/bs/");
  await page.getByRole("link", { name: "Pitaj o meni" }).click();
  const dialog = panel(page);
  await dialog
    .getByRole("button", { name: "Je li slobodan za praksu?" })
    .click();
  await expect(dialog).toContainText(
    "Asistent se danas odmara. Piši mi mailom.",
  );
  await expect(
    dialog.getByRole("button", { name: "Kopiraj email" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "hello@eminahbabovic.com" }),
  ).toBeVisible();
});

test("a network failure says so and keeps the panel usable", async ({
  page,
}) => {
  await mockChat(page, (route) => route.abort("failed"));
  await page.goto("/");
  await page.getByRole("link", { name: "Ask about me" }).click();
  const input = panel(page).getByRole("textbox", { name: "Your question" });
  await input.fill("Hi");
  await input.press("Enter");
  await expect(panel(page)).toContainText(
    "The assistant did not answer. Check your connection and ask again.",
  );
  await expect(input).toBeFocused();
});

test("Escape closes the panel and focus goes back", async ({ page }) => {
  await mockChat(page);
  await page.goto("/");
  const trigger = page.getByRole("link", { name: "Ask about me" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(
    panel(page).getByRole("textbox", { name: "Your question" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the conversation survives a page change in the same tab", async ({
  page,
}) => {
  await mockChat(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Ask about me" }).click();
  const input = panel(page).getByRole("textbox", { name: "Your question" });
  await input.fill("Who is Emin?");
  await input.press("Enter");
  await expect(panel(page).getByRole("log")).toContainText(
    "He built two projects",
  );
  await panel(page).getByRole("link", { name: "the case study" }).click();
  await expect(page).toHaveURL("/projects/slotbook/");
  // The shortcut listener is attached by the page's script, after the URL changes.
  await page.waitForLoadState("load");
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Ask about me" }).click();
  await expect(panel(page).getByRole("log")).toContainText("Who is Emin?");
});

test("the terminal's ask command opens the assistant with the question", async ({
  page,
}) => {
  const sent = await mockChat(page);
  await page.goto("/");
  await page.keyboard.press("Backquote");
  const terminal = page.getByRole("textbox", { name: "Command" });
  await terminal.fill("ask what is SlotBook?");
  await terminal.press("Enter");
  await expect(panel(page).getByRole("log")).toContainText(
    "He built two projects",
  );
  expect(sent[0]?.messages[0]?.content).toBe("what is SlotBook?");
});

test("on a phone the panel is a bottom sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockChat(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Ask about me" }).click();
  const box = await panel(page).boundingBox();
  expect(box?.width).toBeCloseTo(390, 0);
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(844);
});
