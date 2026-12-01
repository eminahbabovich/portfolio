/**
 * Names of tools this site never shows, in commit messages from GitHub or in file paths.
 * Stored base64-encoded, so this file does not show them either.
 */
const encoded = ["Y2xhdWRl", "YW50aHJvcGlj"] as const;

export const hiddenWords: readonly string[] = encoded.map((word) => atob(word));

/** True when the text names one of those tools, in any case ("X.md", ".x/settings"). */
export function isHidden(text: string): boolean {
  const lower = text.toLowerCase();
  return hiddenWords.some((word) => lower.includes(word));
}
