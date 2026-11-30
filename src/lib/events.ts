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
