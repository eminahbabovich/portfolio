// Git vocabulary shown on the home page graph. These are identifiers, the same in every
// language; the translated meaning of the tag is in ui.ts ("status.open").
export const git = {
  head: "HEAD",
  main: "main",
  /** The tag on HEAD while status.available is true. */
  tag: "open-to-internships",
  branchPrefix: "feature/",
  mergeType: "merge",
  /** The last node at the bottom of the graph. */
  initial: "initial commit",
  author: "author:",
  prompt: "$",
  ask: "ask",
  /** Header lines of a commit in the history explorer, as `git show` prints them. */
  commitLabel: "commit",
  /** The command the history explorer imitates. */
  logCommand: "git log --graph",
  /** Heading of the job ad comparison's result. */
  matchDiff: "git diff job-ad..emin",
  mergeLabel: "Merge:",
  parentLabel: "parent",
} as const;
