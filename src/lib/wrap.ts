/**
 * HTML for text that may break before each dot, so a domain like "eminahbabovic.com"
 * wraps on a phone instead of pushing the page sideways.
 */
export function wrapAtDots(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .split(".")
    .join("<wbr>.");
}

/** True when a project's live link is this site, so there is nothing to open. */
export function isThisSite(live: string, site: URL | undefined): boolean {
  return site !== undefined && new URL(live).host === site.host;
}
