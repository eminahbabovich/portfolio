import type { MatchStatus } from "../../lib/match/schema";

/** Everything the comparison prints in the browser, built per page (MatchSection.astro). */
export interface MatchStrings {
  min: number;
  max: number;
  /** "{count} of {max} characters" */
  count: string;
  comparing: string;
  /** git diff job-ad..emin */
  diff: string;
  /** "{n} met" and so on. */
  met: string;
  partly: string;
  notYet: string;
  /** Read before each row by screen readers, in place of the sign. */
  status: Record<MatchStatus, string>;
  nice: string;
  evidence: string;
  /** "Comparison for {role}" */
  result: string;
  /** Announced when the result is in. */
  ready: string;
  email: string;
  /** "About the role: {role}" */
  emailSubject: string;
  emailAddress: string;
  cv: string;
  cvHref: string;
  /** Messages the browser shows without asking the server. */
  errors: {
    too_short: string;
    too_long: string;
    turnstile_failed: string;
    network: string;
  };
}
