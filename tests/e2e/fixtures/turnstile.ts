import type { Page } from "@playwright/test";

/**
 * The real site key only works on eminahbabovic.com, so local tests swap the Turnstile
 * script for a stand-in that hands out a token on execute().
 */
export async function stubTurnstile(page: Page, token = "stub-token") {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile = {
        render(container, options) { window.__turnstile = options; return "w1"; },
        execute() { setTimeout(() => window.__turnstile.callback(${JSON.stringify(token)}), 10); },
        reset() {},
      };`,
    }),
  );
}
