/**
 * Rules the server enforces on the model's answer. The model only proposes; a "+" in the
 * diff exists only when this code finds valid evidence for it.
 */
import type { Locale } from "../../i18n/ui";
import type { Evidence } from "./evidence";
import type { MatchStatus, ModelOutput } from "./schema";

export const MAX_REQUIREMENTS = 12;
export const MAX_NOTE_CHARS = 120;
export const MAX_EVIDENCE = 3;
const MAX_ROLE_CHARS = 80;
const MAX_SUMMARY_CHARS = 300;

/**
 * A requirement that asks for years of work experience. Emin has no employment yet, so
 * these are "not yet" whatever the model says. Covers English, Bosnian/Croatian/Serbian
 * and German ads.
 */
const EXPERIENCE =
  /\b\d+\s*\+?\s*(years?|yrs?|godin[aeu]?|godišnj\w*|jahre?n?)\b|\b(years|godine|godina)\s+(of\s+)?(professional|commercial|work|industry|radnog|profesionalnog)?\s*(experience|iskustva)\b|\bberufserfahrung\b|\b(senior|lead)[-\s]level\b/i;

export function asksForExperience(text: string): boolean {
  return EXPERIENCE.test(text);
}

/** Cut at a word boundary and mark the cut. */
export function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.-]+$/, "")}…`;
}

/** First letter upper case: the model sometimes starts a note mid-sentence. */
function sentenceCase(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * At most two sentences, and never longer than the limit. A sentence ends at . ! or ?
 * followed by a space and a capital, so "Next.js" or "Node.js" does not end one.
 */
export function twoSentences(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const ends = [...clean.matchAll(/[.!?](?=\s+\p{Lu})/gu)];
  const second = ends[1];
  const kept = second ? clean.slice(0, (second.index ?? 0) + 1) : clean;
  return clip(sentenceCase(kept), MAX_SUMMARY_CHARS);
}

export interface MatchedEvidence {
  id: string;
  label: string;
  href: string;
  branch?: string;
}

export interface MatchedRequirement {
  text: string;
  kind: "must" | "nice";
  status: MatchStatus;
  note: string;
  evidence: MatchedEvidence[];
}

export interface MatchResult {
  role: string;
  requirements: MatchedRequirement[];
  summary: string;
  counts: { met: number; partly: number; notYet: number };
}

export function enforceRules(
  output: ModelOutput,
  whitelist: readonly Evidence[],
  locale: Locale,
): MatchResult {
  const byId = new Map(whitelist.map((item) => [item.id, item]));
  // Musts first, then nice-to-haves, each in the ad's order; the list is capped after that.
  const ordered = [
    ...output.requirements.filter((r) => r.kind === "must"),
    ...output.requirements.filter((r) => r.kind !== "must"),
  ].slice(0, MAX_REQUIREMENTS);

  const requirements = ordered.map((requirement): MatchedRequirement => {
    const ids = [...new Set(requirement.evidence.map((id) => id.trim()))]
      .filter((id) => byId.has(id))
      .slice(0, MAX_EVIDENCE);
    const note = sentenceCase(clip(requirement.note, MAX_NOTE_CHARS));
    let status = requirement.status;
    if (status === "meets" && ids.length === 0) {
      status = note ? "partly" : "not_yet";
    }
    if (asksForExperience(requirement.text)) status = "not_yet";
    return {
      text: clip(requirement.text, 160),
      kind: requirement.kind,
      status,
      note,
      // Evidence only backs a requirement that is met at least in part.
      evidence:
        status === "not_yet"
          ? []
          : ids.map((id) => {
              const item = byId.get(id);
              if (!item) throw new Error(`evidence ${id} vanished`);
              return {
                id,
                label: item.label[locale],
                href: item.href[locale],
                ...(item.branch ? { branch: item.branch } : {}),
              };
            }),
    };
  });

  const count = (status: MatchStatus) =>
    requirements.filter((r) => r.status === status).length;
  return {
    role: clip(output.role, MAX_ROLE_CHARS),
    requirements,
    summary: twoSentences(output.summary),
    counts: {
      met: count("meets"),
      partly: count("partly"),
      notYet: count("not_yet"),
    },
  };
}
