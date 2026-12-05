import { test } from "@playwright/test";
import { githubResult } from "./fixtures/github";

// Screenshots for design review: each page at desktop and phone width, both themes.
const pages = [
  { name: "home", path: "/" },
  { name: "projects", path: "/projects/" },
  { name: "slotbook", path: "/projects/slotbook/" },
  { name: "portfolio", path: "/projects/portfolio/" },
  { name: "about", path: "/about/" },
  { name: "cv", path: "/bs/cv/" },
  { name: "cv-en", path: "/cv/" },
  { name: "404", path: "/missing/" },
] as const;
const viewports = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;
const schemes = ["light", "dark"] as const;

for (const target of pages) {
  for (const viewport of viewports) {
    for (const colorScheme of schemes) {
      test(`${target.name} ${viewport.name} ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        // Locally there is no GitHub token, so show the card with real recorded data.
        await page.route("**/api/github", (route) =>
          route.fulfill({ json: githubResult }),
        );
        await page.goto(target.path);
        await page.evaluate(() => document.fonts.ready);
        // Full-page shots never scroll, so lazy images below the fold would stay blank.
        await page.evaluate(() =>
          Promise.all(
            Array.from(document.images, (img) => {
              img.loading = "eager";
              return img.decode().catch(() => undefined);
            }),
          ),
        );
        // The GitHub card loads when it nears the viewport, which a full-page shot never does.
        const github = page.locator("[data-github]");
        if (await github.count()) {
          await github.scrollIntoViewIfNeeded();
          await github.locator("svg").waitFor();
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        await page.screenshot({
          path: `shots/${target.name}-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });
      });
    }
  }
}

// Close-ups of the race demo: the full one in the case study, the compact one opened
// under SlotBook on the home page.
const races = [
  { name: "race-case", path: "/projects/slotbook/", open: null },
  { name: "race-home", path: "/bs/", open: "Pokreni trku" },
] as const;

for (const target of races) {
  for (const viewport of viewports) {
    for (const colorScheme of schemes) {
      test(`${target.name} ${viewport.name} ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.route("**/api/github", (route) =>
          route.fulfill({ json: githubResult }),
        );
        await page.goto(target.path);
        await page.evaluate(() => document.fonts.ready);
        if (target.open) await page.getByText(target.open).click();
        // The sticky header would cover the top of an element shot.
        await page
          .locator(".site-header")
          .evaluate((header) =>
            header.style.setProperty("visibility", "hidden"),
          );
        const figure = page.locator("[data-race]");
        await figure.scrollIntoViewIfNeeded();
        await figure.locator("details").evaluate((d) => {
          (d as HTMLDetailsElement).open = true;
        });
        // The branch row too, so the close-up shows where the demo opens from.
        const shot = target.open ? page.locator(".race-row") : figure;
        await shot.screenshot({
          path: `shots/${target.name}-${viewport.name}-${colorScheme}.png`,
        });
      });
    }
  }
}

// The job ad comparison in each state, with a recorded-looking answer from a mocked API.
const matchResult = {
  ok: true,
  role: "Junior Backend Developer",
  requirements: [
    {
      text: "Knowledge of Java and Spring Boot",
      kind: "must",
      status: "meets",
      note: "Both backends are Java 21 with Spring Boot.",
      evidence: [
        {
          id: "slotbook",
          label: "SlotBook",
          href: "/projects/slotbook/",
          branch: "slotbook",
        },
        {
          id: "roomsplit",
          label: "RoomSplit",
          href: "/projects/roomsplit/",
          branch: "roomsplit",
        },
      ],
    },
    {
      text: "SQL and relational databases",
      kind: "must",
      status: "meets",
      note: "PostgreSQL with Flyway migrations and an EXCLUDE constraint.",
      evidence: [
        {
          id: "slotbook-race",
          label: "Twenty requests for one slot",
          href: "/projects/slotbook/#race",
          branch: "slotbook",
        },
      ],
    },
    {
      text: "English",
      kind: "must",
      status: "meets",
      note: "Fluent.",
      evidence: [
        { id: "lang-english", label: "English (Fluent)", href: "/about/" },
      ],
    },
    {
      text: "Docker",
      kind: "nice",
      status: "partly",
      note: "A Dockerfile for deployment, no orchestration.",
      evidence: [],
    },
    {
      text: "2+ years of professional experience",
      kind: "must",
      status: "not_yet",
      note: "No employment yet; two shipped projects instead.",
      evidence: [],
    },
    {
      text: "Kotlin",
      kind: "nice",
      status: "not_yet",
      note: "Not used in any project.",
      evidence: [],
    },
  ],
  summary:
    "His work covers Java, Spring Boot, SQL and English. He has no professional experience and has not used Kotlin.",
  counts: { met: 3, partly: 1, notYet: 2 },
};
const matchStates = ["form", "comparing", "result", "paused"] as const;

for (const state of matchStates) {
  for (const viewport of viewports) {
    for (const colorScheme of schemes) {
      test(`match-${state} ${viewport.name} ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.route("**/api/github", (route) =>
          route.fulfill({ json: githubResult }),
        );
        await page.route("https://challenges.cloudflare.com/**", (route) =>
          route.fulfill({
            contentType: "text/javascript",
            body: `window.turnstile = { render(c, o) { window.__t = o; return "w"; }, execute() { setTimeout(() => window.__t.callback("t"), 10); }, reset() {} };`,
          }),
        );
        await page.route("**/api/match", async (route) => {
          if (state === "comparing") return; // never answers
          await route.fulfill(
            state === "paused"
              ? {
                  status: 503,
                  json: {
                    ok: false,
                    code: "daily_limit",
                    message:
                      "Comparisons are paused for today. Email me the ad instead.",
                  },
                }
              : { json: matchResult },
          );
        });
        await page.goto("/");
        await page.evaluate(() => document.fonts.ready);
        await page
          .locator(".site-header")
          .evaluate((header) =>
            header.style.setProperty("visibility", "hidden"),
          );
        const section = page.locator("#match");
        await section.scrollIntoViewIfNeeded();
        if (state !== "form") {
          await page
            .getByLabel("Job ad", { exact: true })
            .fill(
              `Junior Backend Developer. Java, Spring Boot, SQL, English, Docker, Kotlin. ${"Details. ".repeat(30)}`,
            );
          await page
            .getByRole("button", { name: "Compare with my work" })
            .click();
          if (state === "comparing") {
            await page.locator(".match-comparing").waitFor();
          } else if (state === "result") {
            await page.locator(".match-row").first().waitFor();
          } else {
            await page.locator("[data-match-email]").waitFor();
          }
        }
        // A clip of the full page: an element screenshot of a section that only just
        // sticks out of the viewport leaves its bottom unpainted.
        const box = await section.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.left + scrollX,
            y: r.top + scrollY,
            width: r.width,
            height: r.height,
          };
        });
        await page.screenshot({
          path: `shots/match-${state}-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
          clip: box,
        });
      });
    }
  }
}
