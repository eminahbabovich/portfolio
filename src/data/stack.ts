/** Skills in one line, for the terminal's `stack` command and the CV. */
export const stack = [
  "React",
  "TypeScript",
  "Spring Boot",
  "Java",
  "Python",
  "SQL",
  "Git",
] as const;

/** Columns of the stack matrix on the home page: the two projects and this site. */
export const stackColumns = ["slotbook", "roomsplit", "portfolio"] as const;
export type StackColumn = (typeof stackColumns)[number];

/**
 * Which technology was used where (REDESIGN.md §5.3). Every dot comes from a case study or
 * from the repository itself (GitHub's language breakdown, Dockerfiles, the test setup).
 * SlotBook and RoomSplit frontends are JavaScript; TypeScript is only in this site.
 */
export const stackMatrix: { name: string; usedIn: readonly StackColumn[] }[] = [
  { name: "Java", usedIn: ["slotbook", "roomsplit"] },
  { name: "Spring Boot", usedIn: ["slotbook", "roomsplit"] },
  { name: "PostgreSQL", usedIn: ["slotbook", "roomsplit"] },
  { name: "Flyway", usedIn: ["slotbook", "roomsplit"] },
  { name: "Testcontainers", usedIn: ["slotbook"] },
  { name: "Docker", usedIn: ["slotbook", "roomsplit"] },
  { name: "React", usedIn: ["slotbook", "roomsplit", "portfolio"] },
  { name: "JavaScript", usedIn: ["slotbook", "roomsplit"] },
  { name: "TypeScript", usedIn: ["portfolio"] },
  { name: "Vitest", usedIn: ["slotbook", "portfolio"] },
  { name: "Playwright", usedIn: ["slotbook", "portfolio"] },
  { name: "Astro", usedIn: ["portfolio"] },
  { name: "Tailwind CSS", usedIn: ["portfolio"] },
  { name: "Cloudflare Workers", usedIn: ["portfolio"] },
  { name: "Python", usedIn: ["portfolio"] },
  { name: "Git", usedIn: ["slotbook", "roomsplit", "portfolio"] },
];
