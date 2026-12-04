/**
 * The whitelist of evidence for the job ad comparison (PLAN.md, phase 10). The model may
 * only cite ids from this list; the server drops any other id and resolves the rest into
 * links. Everything here already exists on the site: no fact is added for the comparison.
 */
import { about } from "../../data/about";
import { raceProject } from "../../data/race";
import { stackMatrix, type StackColumn } from "../../data/stack";
import { locales, t, type Locale } from "../../i18n/ui";
import { localizePath } from "../../i18n/utils";

type Localized = Record<Locale, string>;

export interface Evidence {
  id: string;
  label: Localized;
  /** Page on this site, already in each locale's path. */
  href: Localized;
  /** Project branch, for the link colour in the diff. */
  branch?: StackColumn;
  /** What it shows, in English, for the model. */
  skills: readonly string[];
}

/** What a project contributes, in one locale. */
export interface EvidenceProject {
  slug: string;
  title: string;
  branch: string;
  stack: readonly string[];
  commits: readonly {
    hash: string;
    message: string;
    section?: string | undefined;
  }[];
}

export type EvidenceInput = Record<Locale, readonly EvidenceProject[]>;

const each = (make: (locale: Locale) => string): Localized =>
  Object.fromEntries(
    locales.map((locale) => [locale, make(locale)]),
  ) as Localized;

const isColumn = (value: string): value is StackColumn =>
  value === "slotbook" || value === "roomsplit" || value === "portfolio";

/** Technologies the stack matrix marks for a column. */
function matrixSkills(column: StackColumn): string[] {
  return stackMatrix
    .filter((row) => row.usedIn.includes(column))
    .map((row) => row.name);
}

const unique = (values: readonly string[]) => [...new Set(values)];

export function buildEvidence(input: EvidenceInput): Evidence[] {
  const reference = input.en;
  const evidence: Evidence[] = [];

  for (const project of reference) {
    const inLocale = (locale: Locale) =>
      input[locale].find((p) => p.slug === project.slug) ?? project;
    const branch = isColumn(project.branch) ? project.branch : undefined;
    const skills = unique([
      ...project.stack,
      ...(branch ? matrixSkills(branch) : []),
    ]);
    const page = `/projects/${project.slug}`;

    evidence.push({
      id: project.slug,
      label: each((locale) => inLocale(locale).title),
      href: each((locale) => localizePath(locale, page)),
      branch,
      skills,
    });

    project.commits.forEach((commit, index) => {
      evidence.push({
        id: `${project.slug}-${commit.hash.slice(0, 7)}`,
        label: each(
          (locale) =>
            inLocale(locale).commits[index]?.message ?? commit.message,
        ),
        href: each((locale) => {
          const section = inLocale(locale).commits[index]?.section;
          return `${localizePath(locale, page)}${section ? `#${section}` : ""}`;
        }),
        branch,
        skills: [commit.message, ...project.stack],
      });
    });

    if (project.slug === raceProject) {
      evidence.push({
        id: `${project.slug}-race`,
        label: each((locale) => t(locale, "race.label")),
        href: each((locale) => `${localizePath(locale, page)}#race`),
        branch,
        skills: [
          "concurrency",
          "integration tests against a real database",
          "Testcontainers",
          "PostgreSQL EXCLUDE constraint",
          "row locking",
          "HTTP 409 handling",
        ],
      });
    }
  }

  evidence.push({
    id: "portfolio",
    label: each((locale) => t(locale, "about.thisSite")),
    href: each((locale) => localizePath(locale, "/about")),
    branch: "portfolio",
    skills: matrixSkills("portfolio"),
  });

  const { school, programme, year } = about.education;
  evidence.push({
    id: "edu-ptf",
    label: each((locale) => `${programme[locale]}, ${school[locale]}`),
    href: each((locale) => localizePath(locale, "/about")),
    skills: [
      `${programme.en} degree in progress (${year.en})`,
      school.en,
      "computer science fundamentals",
    ],
  });

  for (const language of about.languages) {
    evidence.push({
      id: `lang-${language.name.en.toLowerCase()}`,
      label: each(
        (locale) => `${language.name[locale]} (${language.level[locale]})`,
      ),
      href: each((locale) => localizePath(locale, "/about")),
      skills: [`${language.name.en} language, ${language.level.en}`],
    });
  }

  return evidence;
}

/** The list as the model reads it: one line per id. */
export function evidenceForPrompt(evidence: readonly Evidence[]): string {
  return evidence
    .map(
      (item) => `- ${item.id} | ${item.label.en} | ${item.skills.join(", ")}`,
    )
    .join("\n");
}
