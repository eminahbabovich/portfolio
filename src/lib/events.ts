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
 * Ask the current page for a feature it may have. A page that has it cancels the event
 * and handles it; anywhere else the caller goes to `fallbackHref`, where it is.
 */
export function requestOnPage(eventName: string, fallbackHref: string): void {
  const handled = !document.dispatchEvent(
    new Event(eventName, { cancelable: true }),
  );
  if (!handled) window.location.assign(fallbackHref);
}

/** The race demo: on the home page and the SlotBook case study. */
export const RUN_RACE_EVENT = "race:run";

export function runRace(fallbackHref: string): void {
  requestOnPage(RUN_RACE_EVENT, fallbackHref);
}

/** The job ad comparison on the home page. */
export const OPEN_MATCH_EVENT = "match:open";

export function openMatch(fallbackHref: string): void {
  requestOnPage(OPEN_MATCH_EVENT, fallbackHref);
}
