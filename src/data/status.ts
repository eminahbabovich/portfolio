import type { Localized } from "./types";

export const status = {
  // Shown as the pill in the hero card.
  available: true,
  // TODO(emin): confirm what you are working on right now.
  now: {
    en: "Building this site",
    bs: "Pravim ovaj sajt",
  } satisfies Localized,
} as const;
