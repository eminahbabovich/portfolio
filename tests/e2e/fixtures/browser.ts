import type { BrowserContext } from "@playwright/test";

type BrowserName = "chromium" | "firefox" | "webkit";

/**
 * Clipboard permissions exist only in Chromium. Firefox and WebKit allow writeText from
 * a click without them, and Playwright cannot read their clipboard, so callers check
 * the clipboard contents only when this returns true.
 */
export async function allowClipboard(
  context: BrowserContext,
  browserName: BrowserName,
): Promise<boolean> {
  if (browserName !== "chromium") return false;
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  return true;
}
