import { showToast } from "./toast";

/** Wires every CopyEmail.astro on the page. */
export function initCopyEmail(): void {
  for (const root of document.querySelectorAll<HTMLElement>(
    "[data-copy-email]",
  )) {
    const button = root.querySelector<HTMLButtonElement>("button[data-email]");
    const text = root.querySelector<HTMLElement>("[data-email-text]");
    button?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.email ?? "");
        showToast(root.dataset.copied ?? "");
      } catch {
        // No clipboard access (old browser, insecure context): select the address instead.
        if (text) {
          const range = document.createRange();
          range.selectNodeContents(text);
          const selection = getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        }
        showToast(root.dataset.selected ?? "", 4000);
      }
    });
  }
}
