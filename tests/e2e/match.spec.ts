import { expect, test, type Page } from "@playwright/test";
import { githubResult } from "./fixtures/github";
import { stubTurnstile } from "./fixtures/turnstile";

const AD = `Junior Backend Developer. We need Spring Boot, PostgreSQL and Kotlin. ${"Details about the role. ".repeat(10)}`;

/** What the server sends back: already checked by its rules (rules.ts). */
const result = {
  ok: true,
  role: "Junior Backend Developer",
  requirements: [
    {
      text: "REST APIs with Spring Boot",
      kind: "must",
      status: "meets",
      note: "Both backends are Spring Boot.",
      evidence: [
        {
          id: "slotbook",
          label: "SlotBook",
          href: "/projects/slotbook/",
          branch: "slotbook",
        },
        {
          id: "edu-ptf",
          label: "Software Engineering, Polytechnic Faculty",
          href: "/about/",
        },
      ],
    },
    {
      text: "Docker",
      kind: "nice",
      status: "partly",
      note: "Used for deployment only.",
      evidence: [],
    },
    {
      text: "2+ years of professional experience",
      kind: "must",
      status: "not_yet",
      note: "No employment yet; two shipped projects instead.",
      evidence: [],
    },
  ],
  summary: "His work covers the backend stack. He has no work experience yet.",
  counts: { met: 1, partly: 1, notYet: 1 },
};

async function mockMatch(
  page: Page,
  body: unknown,
  status = 200,
  delayMs = 0,
): Promise<{ requests: unknown[] }> {
  const seen = { requests: [] as unknown[] };
  await page.route("**/api/match", async (route) => {
    seen.requests.push(route.request().postDataJSON());
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({ status, json: body });
  });
  return seen;
}

test.beforeEach(async ({ page }) => {
  await stubTurnstile(page);
  await page.route("**/api/github", (route) =>
    route.fulfill({ json: githubResult }),
  );
});

const field = (page: Page) => page.getByLabel("Job ad", { exact: true });

test("draws the server's comparison as a git diff", async ({ page }) => {
  const seen = await mockMatch(page, result, 200, 400);
  await page.goto("/");
  await field(page).fill(AD);
  await page.getByRole("button", { name: "Compare with my work" }).click();
  await expect(page.getByText("comparing…")).toBeVisible();

  const output = page.locator("[data-match-output]");
  await expect(output).toContainText("git diff job-ad..emin");
  await expect(
    page.getByRole("heading", {
      name: "Comparison for Junior Backend Developer",
    }),
  ).toBeFocused();
  await expect(output).toContainText("1 met1 partly1 not yet");

  const rows = output.locator(".match-row");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator(".match-sign")).toHaveText("+");
  await expect(rows.nth(1).locator(".match-sign")).toHaveText("~");
  await expect(rows.nth(2).locator(".match-sign")).toHaveText("-");
  // Screen readers hear the status instead of the sign.
  await expect(rows.nth(0)).toContainText("Met: REST APIs with Spring Boot");
  await expect(rows.nth(1)).toContainText("nice to have");

  const proof = rows.nth(0).getByRole("link", { name: "SlotBook" });
  await expect(proof).toHaveAttribute("href", "/projects/slotbook/");
  const colours = await page.evaluate(() => {
    const link = document.querySelector<HTMLElement>(".match-link");
    const probe = document.createElement("span");
    probe.style.color = "var(--color-branch-slotbook)";
    document.body.appendChild(probe);
    return [
      link ? getComputedStyle(link).color : "",
      getComputedStyle(probe).color,
    ];
  });
  expect(colours[0]).toBe(colours[1]);

  await expect(output).toContainText("He has no work experience yet.");
  await expect(
    page.getByRole("link", { name: "Email me about this role" }),
  ).toHaveAttribute(
    "href",
    "mailto:hello@eminahbabovic.com?subject=About%20the%20role%3A%20Junior%20Backend%20Developer",
  );
  await expect(
    output.getByRole("link", { name: "Download CV" }),
  ).toHaveAttribute("download", "");
  await expect(page.locator("[data-match-status]")).toHaveText(
    "Comparison ready. 1 met, 1 partly, 1 not yet.",
  );
  expect(seen.requests[0]).toMatchObject({
    locale: "en",
    turnstileToken: "stub-token",
  });
});

test("asks for more of the ad before sending anything", async ({ page }) => {
  const seen = await mockMatch(page, result);
  await page.goto("/");
  await field(page).fill("Junior developer, React.");
  await page.getByRole("button", { name: "Compare with my work" }).click();
  await expect(page.locator("#match-error")).toHaveText(
    "Paste at least 200 characters of the ad, including the requirements.",
  );
  await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  expect(seen.requests).toHaveLength(0);
});

test("counts characters as you paste", async ({ page }) => {
  await page.goto("/bs/");
  const ad = page.getByLabel("Oglas za posao", { exact: true });
  await ad.fill("x".repeat(250));
  await expect(page.locator("[data-match-count]")).toHaveText(
    "250 od 6000 znakova",
  );
});

test("shows the server's message when the limit is hit", async ({ page }) => {
  await mockMatch(
    page,
    {
      ok: false,
      code: "rate_limited",
      message:
        "Several ads were compared from your network in the last minute. Wait a minute and try again.",
    },
    429,
  );
  await page.goto("/");
  await field(page).fill(AD);
  await page.getByRole("button", { name: "Compare with my work" }).click();
  await expect(page.locator("#match-error")).toContainText("Wait a minute");
  await expect(page.locator("[data-match-email]")).toBeHidden();
});

test("offers the email when comparisons are paused for the day", async ({
  page,
}) => {
  await mockMatch(
    page,
    {
      ok: false,
      code: "daily_limit",
      message: "Poređenja su za danas pauzirana. Pošalji mi oglas mailom.",
    },
    503,
  );
  await page.goto("/bs/");
  await page.getByLabel("Oglas za posao", { exact: true }).fill(AD);
  await page.getByRole("button", { name: "Uporedi s mojim radom" }).click();
  await expect(page.locator("#match-error")).toHaveText(
    "Poređenja su za danas pauzirana. Pošalji mi oglas mailom.",
  );
  const email = page.locator("[data-match-email]");
  await expect(email).toBeVisible();
  await expect(
    email.getByRole("button", { name: "Kopiraj email" }),
  ).toBeVisible();
});

test("fits a 375px screen with a result", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await mockMatch(page, result);
  await page.goto("/");
  await field(page).fill(AD);
  await page.getByRole("button", { name: "Compare with my work" }).click();
  await expect(page.locator(".match-row")).toHaveCount(3);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test("the terminal's match command opens the section here", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Backquote");
  const input = page
    .getByRole("dialog", { name: "Terminal" })
    .getByRole("textbox");
  await input.fill("match");
  await input.press("Enter");
  await expect(field(page)).toBeFocused();
  await expect(page.locator("#match")).toBeInViewport();
});

test("the palette puts the cursor in the ad field on the home page", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Compare a job ad" }).click();
  await expect(field(page)).toBeFocused();
  await expect(page.locator("#match")).toBeInViewport();
});

test("the palette leads to the comparison from other pages", async ({
  page,
}) => {
  await page.goto("/about/");
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Compare a job ad" }).click();
  await expect(page).toHaveURL("/#match");
  await expect(page.locator("#match")).toBeInViewport();
});
