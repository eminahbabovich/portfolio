/** Custom events on document that connect the lazily loaded widgets without importing each other. */

/** Open the command palette once it is mounted. */
export const OPEN_PALETTE_EVENT = "palette:open";

/** Ask for the terminal; TerminalTrigger.astro loads it on first use. */
export const OPEN_TERMINAL_EVENT = "terminal:open";

/** Ask for the AI assistant, optionally with a question to send right away. */
export const OPEN_CHAT_EVENT = "chat:open";
export interface OpenChatDetail {
  question?: string;
}

export function openChat(question?: string): void {
  document.dispatchEvent(
    new CustomEvent<OpenChatDetail>(OPEN_CHAT_EVENT, { detail: { question } }),
  );
}

/**
 * Ask for the race demo. A page that shows it cancels the event and plays it there;
 * anywhere else the caller goes to the case study, where it is.
 */
export const RUN_RACE_EVENT = "race:run";

export function runRace(fallbackHref: string): void {
  const handled = !document.dispatchEvent(
    new Event(RUN_RACE_EVENT, { cancelable: true }),
  );
  if (!handled) window.location.assign(fallbackHref);
}
