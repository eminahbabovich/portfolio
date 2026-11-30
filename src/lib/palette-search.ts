/**
 * Palette search. cmdk's default fuzzy match ranked "O meni" first for "tema", so items
 * are matched by substrings instead: predictable, and the same rule in both languages.
 */

/** Lower case without diacritics, so "cv", "Preuzmi" and "pročitaj" match typed without č ć š ž đ. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

/**
 * 0 hides the item, higher sorts first: a label that starts with the search, then one that
 * contains it, then a keyword that contains it, then every typed word found somewhere.
 */
export function paletteScore(
  search: string,
  label: string,
  keywords: readonly string[],
): number {
  const query = normalize(search);
  if (!query) return 1;
  const name = normalize(label);
  const extra = keywords.map(normalize);

  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 0.9;
  if (extra.some((keyword) => keyword.includes(query))) return 0.7;

  const haystack = [name, ...extra].join(" ");
  const words = query.split(/\s+/);
  return words.every((word) => haystack.includes(word)) ? 0.5 : 0;
}
