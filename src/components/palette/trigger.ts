import type * as PaletteModule from "./mount";

/** Header button and Ctrl/⌘+K. The palette itself loads on first use. */
export function initPaletteTrigger(): void {
  let palette: Promise<typeof PaletteModule> | undefined;
  const load = () => (palette ??= import("./mount"));
  const open = () => {
    void load().then((module) => module.openPalette());
  };

  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-palette-open]",
  )) {
    button.addEventListener("click", () => {
      // Safari does not focus a clicked button; the palette returns focus to it on close.
      button.focus({ preventScroll: true });
      open();
    });
    // Start loading when a click looks likely, so the palette opens without a wait.
    button.addEventListener("pointerenter", load, { once: true });
    button.addEventListener("focus", load, { once: true });

    if (/Mac|iPhone|iPad/.test(navigator.platform)) {
      button.setAttribute("aria-label", button.dataset.labelMac ?? "");
      const shortcut = button.querySelector("[data-shortcut]");
      if (shortcut) shortcut.textContent = button.dataset.shortcutMac ?? "";
    }
  }

  addEventListener("keydown", (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "k"
    ) {
      event.preventDefault();
      open();
    }
  });
}
