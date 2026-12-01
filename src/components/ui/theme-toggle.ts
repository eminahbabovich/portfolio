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
      const root = document.documentElement;
      const flip = () => {
        setThemePreference(root.dataset.theme === "dark" ? "light" : "dark");
        label();
      };
      if (
        !("startViewTransition" in document) ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        flip();
        return;
      }
      // The new theme spreads from the button in a circle that ends past the far corner.
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const radius = Math.hypot(
        Math.max(x, innerWidth - x),
        Math.max(y, innerHeight - y),
      );
      root.dataset.themeSwitch = "";
      const transition = document.startViewTransition(flip);
      void transition.ready.then(() =>
        root.animate(
          {
            clipPath: [
              `circle(0 at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        ),
      );
      void transition.finished.finally(() => delete root.dataset.themeSwitch);
    });
    // The palette and the terminal can switch the theme too.
    new MutationObserver(label).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }
}
