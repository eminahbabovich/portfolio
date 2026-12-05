import type { Localized } from "./types";

/**
 * Repositories whose full history has its own page at /log/<slug>/. The commits come
 * from GitHub at request time (src/lib/log/github.ts), never from a file in this repo.
 */
export interface LogRepo {
  slug: "slotbook" | "roomsplit" | "portfolio";
  /** Repository name on GitHub, under profile.githubUser. */
  name: string;
  /** Branch colour on the graph. */
  branch: "slotbook" | "roomsplit" | "portfolio";
  /** True when the project has a case study at /projects/<slug>/. */
  caseStudy: boolean;
  /** This site's own history is main, drawn neutral, not a branch off it. */
  thisSite: boolean;
  title: Localized;
  description: Localized;
  /**
   * Top-level folders a visitor can filter by, like `git log -- backend/`. The order is
   * also the bit order of LogCommit.areas, so changing it needs a new cache key.
   */
  areas: readonly string[];
}

export const logRepos: readonly LogRepo[] = [
  {
    slug: "slotbook",
    name: "SlotBook",
    branch: "slotbook",
    caseStudy: true,
    thisSite: false,
    title: {
      en: "SlotBook, commit by commit",
      bs: "SlotBook, commit po commit",
    },
    description: {
      en: "The full git history of SlotBook: every commit, how many lines it changed and which files it touched.",
      bs: "Cijela git historija projekta SlotBook: svaki commit, koliko je linija promijenio i koje je fajlove dirao.",
    },
    areas: ["backend", "frontend", "docs"],
  },
  {
    slug: "roomsplit",
    name: "roomsplit",
    branch: "roomsplit",
    caseStudy: true,
    thisSite: false,
    title: {
      en: "RoomSplit, commit by commit",
      bs: "RoomSplit, commit po commit",
    },
    description: {
      en: "The full git history of RoomSplit: every commit, how many lines it changed and which files it touched.",
      bs: "Cijela git historija projekta RoomSplit: svaki commit, koliko je linija promijenio i koje je fajlove dirao.",
    },
    areas: ["backend", "frontend", "docs"],
  },
  {
    slug: "portfolio",
    name: "portfolio",
    branch: "portfolio",
    caseStudy: true,
    thisSite: true,
    title: {
      en: "This site, commit by commit",
      bs: "Ovaj sajt, commit po commit",
    },
    description: {
      en: "The full git history of this site: every pull request as a branch and a merge, and the files each commit touched.",
      bs: "Cijela git historija ovog sajta: svaki pull request kao grana i merge, i fajlovi koje je svaki commit dirao.",
    },
    areas: ["src", "tests", "scripts"],
  },
];

export function findLogRepo(slug: string): LogRepo | undefined {
  return logRepos.find((repo) => repo.slug === slug);
}
