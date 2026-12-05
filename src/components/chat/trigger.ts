import { OPEN_CHAT_EVENT, type OpenChatDetail } from "../../lib/events";
import type * as PanelModule from "./panel";

/**
 * Opens the assistant from [data-open-chat] buttons and links, the ask card's form, the
 * palette and the terminal. The panel loads on first use and is preloaded on hover or focus.
 */
export function initChatTrigger(): void {
  let panel: Promise<typeof PanelModule> | undefined;
  const load = () => (panel ??= import("./panel"));
  const open = (question?: string) =>
    void load().then((module) => module.openChat(question));

  document.addEventListener(OPEN_CHAT_EVENT, (event) =>
    open((event as CustomEvent<OpenChatDetail>).detail?.question),
  );

  document.addEventListener("click", (event) => {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>(
      "[data-open-chat]",
    );
    if (!trigger) return;
    event.preventDefault();
    // Safari does not focus a clicked link or button, so the dialog would hand focus
    // back to the page instead of the trigger when it closes.
    trigger.focus({ preventScroll: true });
    open(trigger.dataset.question);
  });

  document.addEventListener("submit", (event) => {
    const form = (event.target as Element | null)?.closest<HTMLFormElement>(
      "[data-ask-form]",
    );
    if (!form) return;
    event.preventDefault();
    const input = form.querySelector<HTMLInputElement>("input");
    const question = input?.value.trim() ?? "";
    if (input) input.value = "";
    open(question || undefined);
  });

  const preload = (event: Event) => {
    if (
      (event.target as Element | null)?.closest?.(
        "[data-open-chat], [data-ask-form]",
      )
    ) {
      void load();
    }
  };
  document.addEventListener("pointerover", preload, { passive: true });
  document.addEventListener("focusin", preload);
}
