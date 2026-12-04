import type { Locale } from "../../i18n/ui";
import { loadPromptInput } from "../ai/knowledge";
import { getProjects } from "../projects";
import { buildEvidence, type Evidence } from "./evidence";
import { buildMatchSystemPrompt } from "./prompt";

/** The whitelist, from the same content collections the pages are built from. */
export async function loadEvidence(): Promise<Evidence[]> {
  const forLocale = async (locale: Locale) =>
    (await getProjects(locale)).map(({ slug, data }) => ({
      slug,
      title: data.title,
      branch: data.branch,
      stack: data.stack,
      commits: data.commits.map(({ hash, message, section }) => ({
        hash,
        message,
        section,
      })),
    }));
  const [en, bs] = await Promise.all([forLocale("en"), forLocale("bs")]);
  return buildEvidence({ en, bs });
}

// Facts only change on deploy, so each isolate builds the context once per locale.
const contexts = new Map<
  Locale,
  Promise<{ system: string; evidence: Evidence[] }>
>();

export function matchContext(locale: Locale) {
  let context = contexts.get(locale);
  if (!context) {
    context = Promise.all([loadPromptInput(), loadEvidence()]).then(
      ([input, evidence]) => ({
        system: buildMatchSystemPrompt(input, evidence, locale),
        evidence,
      }),
    );
    contexts.set(locale, context);
  }
  return context;
}
