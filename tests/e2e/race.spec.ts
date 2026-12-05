import { expect, test, type Locator } from "@playwright/test";
import recorded from "../../src/data/race-run.json" with { type: "json" };
import { githubResult } from "./fixtures/github";

const slowest = Math.round(Math.max(...recorded.requests.map((r) => r.ms)));
const fastest = Math.round(Math.min(...recorded.requests.map((r) => r.ms)));

test.beforeEach(async ({ page }) => {
  await page.route("**/api/github", (route) =>
    route.fulfill({ json: githubResult }),
  );
});

/**
 * Running replay animations on the demo's lanes, ticks and labels. CSS transitions and
 * animations are left out: a click restyles the button, and under reduced motion those
 * last 0.01 ms but still count as running until the next frame.
 */
function animations(figure: Locator) {
  return figure.evaluate(
    (root) =>
      root
        .getAnimations({ subtree: true })
        .filter(
          (a) =>
            a.playState === "running" &&
            !(a instanceof CSSTransition) &&
            !(a instanceof CSSAnimation),
        ).length,
  );
}

test.describe("case study", () => {
  test("shows the recorded numbers and the real constraint", async ({
    page,
  }) => {
    await page.goto("/projects/slotbook/");
    const figure = page.locator("#race");
    await expect(figure).toBeVisible();
    await expect(figure).toContainText(
      `20 requests1 × 20119 × 409fastest ${fastest} msslowest ${slowest} ms`,
    );
    await expect(figure).toContainText(
      `SlotBook @ ${recorded.commit.slice(0, 7)}`,
    );
    await expect(figure.locator("code")).toContainText("EXCLUDE USING gist");
    await expect(
      figure.getByRole("link", { name: "See it in the SlotBook repo" }),
    ).toHaveAttribute("href", /V37__capacity_seats\.sql#L14-L18$/);
  });

  test("sits right under the twenty clicks section", async ({ page }) => {
    await page.goto("/projects/slotbook/");
    const previous = await page
      .locator(".race-block")
      .evaluate((block) => block.previousElementSibling?.textContent ?? "");
    expect(previous).toContain("four rounds");
  });

  test("lists every request for screen readers", async ({ page }) => {
    await page.goto("/bs/projects/slotbook/");
    const list = page.locator("#race details");
    await list.getByText("Svih 20 zahtjeva").click();
    await expect(list.locator("tbody tr")).toHaveCount(20);
    await expect(list.locator("tbody")).toContainText("201");
  });

  test("replays when it scrolls into view and on Run it again", async ({
    page,
  }) => {
    await page.goto("/projects/slotbook/");
    const figure = page.locator("#race");
    await figure.scrollIntoViewIfNeeded();
    await expect.poll(() => animations(figure)).toBeGreaterThan(0);
    await expect.poll(() => animations(figure), { timeout: 5000 }).toBe(0);
    await figure.getByRole("button", { name: "Run it again" }).click();
    await expect.poll(() => animations(figure)).toBeGreaterThan(0);
  });

  test("reduced motion shows the final state at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projects/slotbook/");
    const figure = page.locator("#race");
    await figure.scrollIntoViewIfNeeded();
    await figure.getByRole("button", { name: "Run it again" }).click();
    expect(await animations(figure)).toBe(0);
    // Lanes run across where there is room and down on a phone; check the one on screen.
    const across = await figure.locator(".race-across").isVisible();
    const drawing = figure.locator(across ? ".race-across" : ".race-down");
    const winner = drawing.locator(".race-winner");
    await expect(winner).toBeVisible();
    await expect(winner).not.toHaveCSS("stroke-dashoffset", "1px");
    await expect(drawing.locator(".race-tick")).toHaveCount(19);
  });
});

test.describe("home", () => {
  test("Run the race opens the compact demo under SlotBook", async ({
    page,
  }) => {
    await page.goto("/");
    const toggle = page.getByText("Run the race");
    const demo = page.locator('[data-race="compact"]');
    await expect(demo).toBeHidden();
    await toggle.click();
    await expect(demo).toBeVisible();
    await expect.poll(() => animations(demo)).toBeGreaterThan(0);
    await expect(
      demo.getByRole("link", { name: "How it works" }),
    ).toHaveAttribute("href", "/projects/slotbook/#race");
  });

  test("works at 375px with the lanes running down", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/bs/");
    await page.getByText("Pokreni trku").click();
    const demo = page.locator('[data-race="compact"]');
    await expect(demo.locator(".race-down")).toBeVisible();
    await expect(demo.locator(".race-across")).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });

  test("the terminal's race command plays it here", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Backquote");
    const input = page
      .getByRole("dialog", { name: "Terminal" })
      .getByRole("textbox");
    await expect(input).toBeVisible();
    await input.fill("race");
    await input.press("Enter");
    await expect(page.locator('[data-race="compact"]')).toBeVisible();
    await expect(page).toHaveURL("/");
  });
});

test("the palette opens the race in the case study from other pages", async ({
  page,
}) => {
  await page.goto("/about/");
  await page.keyboard.press("Control+k");
  await page.getByRole("option", { name: "Run the race" }).click();
  await expect(page).toHaveURL("/projects/slotbook/#race");
  await expect(page.locator("#race")).toBeInViewport();
});
