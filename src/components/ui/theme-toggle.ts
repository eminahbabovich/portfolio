import { setThemePreference } from "../../lib/theme";

/** The header's theme button: flips between light and dark and remembers the choice. */
export function initThemeToggle(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-theme-toggle]",
  )) {
    const label = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      button.setAttribute(
        "aria-label",
        (dark ? button.dataset.labelLight : button.dataset.labelDark) ?? "",
      );
    };
    label();
    button.addEventListener("click", () => {
      const dark = document.documentElement.dataset.theme === "dark";
      setThemePreference(dark ? "light" : "dark");
      label();
    });
    // The palette and the terminal can switch the theme too.
    new MutationObserver(label).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }
}
