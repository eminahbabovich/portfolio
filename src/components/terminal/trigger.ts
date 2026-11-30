import { OPEN_TERMINAL_EVENT } from "../../lib/events";
import type * as TerminalModule from "./terminal";

/** The ` key and the palette's "Open terminal". The terminal loads on first use. */
export function initTerminalTrigger(): void {
  let terminal: Promise<typeof TerminalModule> | undefined;
  const open = () => {
    terminal ??= import("./terminal");
    void terminal.then((module) => module.openTerminal());
  };

  const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

  document.addEventListener(OPEN_TERMINAL_EVENT, open);
  addEventListener("keydown", (event) => {
    // The physical key left of 1, so it also works on layouts where ` is a dead key.
    if (
      event.code === "Backquote" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !isTyping(event.target)
    ) {
      event.preventDefault();
      open();
    }
  });
}
