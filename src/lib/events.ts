/** Custom events on document that connect the lazily loaded widgets without importing each other. */

/** Open the command palette once it is mounted. */
export const OPEN_PALETTE_EVENT = "palette:open";

/** Ask for the terminal; TerminalTrigger.astro loads it on first use. */
export const OPEN_TERMINAL_EVENT = "terminal:open";
