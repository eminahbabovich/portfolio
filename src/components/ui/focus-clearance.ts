/**
 * Keeps the focused element out from under the sticky header (WCAG 2.4.11).
 *
 * html's scroll-padding-top already does this in Chromium. WebKit and Firefox skip the
 * scroll when the element is partly on screen, so a field can sit behind the header.
 * This nudges the page only in that case; anything taller than the space below the
 * header is left alone once its top half shows.
 */
export function initFocusClearance(): void {
  const header = document.querySelector<HTMLElement>("header.site-header");
  if (!header) return;

  document.addEventListener("focusin", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || header.contains(target)) return;
    // Dialogs sit in the top layer, above the header; scrolling the page would not help.
    if (target.closest("dialog, [role='dialog']")) return;
    // Keyboard focus only: a clicked link may already be scrolling the page to its target.
    if (!target.matches(":focus-visible")) return;
    requestAnimationFrame(() => {
      const rect = target.getBoundingClientRect();
      const limit = header.getBoundingClientRect().bottom + 8;
      if (rect.top >= limit) return;
      if (rect.height > innerHeight - limit && rect.bottom > limit) return;
      scrollBy({ top: rect.top - limit, behavior: "instant" });
    });
  });
}
