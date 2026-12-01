import type { Localized } from "./types";

export interface LanguageSkill {
  name: Localized;
  level: Localized;
}

export const about = {
  intro: {
    en: "I'm Emin, a third-year software engineering student at the Polytechnic Faculty of the University of Zenica, in Bosnia and Herzegovina. Most of what I have built so far is backend work: databases, requests that arrive at the same moment, and tests that run against a real PostgreSQL. I write the frontend too, in React.",
    bs: "Ja sam Emin, student treće godine softverskog inženjerstva na Politehničkom fakultetu Univerziteta u Zenici. Dosad sam najviše radio backend: baze, zahtjeve koji stignu u istoj sekundi i testove koji idu na pravi PostgreSQL. Frontend pišem i sam, u Reactu.",
  } satisfies Localized,
  location: {
    en: "Zenica, Bosnia and Herzegovina",
    bs: "Zenica, Bosna i Hercegovina",
  } satisfies Localized,
  lookingFor: {
    en: "An internship or a junior position, remote or on site.",
    bs: "Praksu ili junior poziciju, remote ili u firmi.",
  } satisfies Localized,
  education: {
    school: {
      en: "Polytechnic Faculty, University of Zenica",
      bs: "Politehnički fakultet Univerziteta u Zenici",
    } satisfies Localized,
    programme: {
      en: "Software Engineering",
      bs: "Softversko inženjerstvo",
    } satisfies Localized,
    year: {
      en: "Third year, 2026/27",
      bs: "Treća godina, 2026/27.",
    } satisfies Localized,
  },
  languages: [
    {
      name: { en: "Bosnian", bs: "Bosanski" },
      level: { en: "Native", bs: "maternji" },
    },
    {
      name: { en: "English", bs: "Engleski" },
      level: { en: "Fluent", bs: "tečno" },
    },
    { name: { en: "German", bs: "Njemački" }, level: { en: "B1", bs: "B1" } },
  ] satisfies LanguageSkill[],
  /** First commit of this site's repository (5af2c95). */
  siteStarted: new Date("2026-11-29"),
  /**
   * Third year in 2026/27, so he started in the 2024/25 academic year. Only the year is
   * certain, and History shows only the year.
   */
  enrolled: { year: 2024 },
} as const;
