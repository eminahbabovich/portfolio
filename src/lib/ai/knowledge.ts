import { getEntry } from "astro:content";
import { profile } from "../../data/profile";
import { pageCards } from "../pages";
import { getProjects } from "../projects";
import type { PromptInput } from "./prompt";

/**
 * Everything the system prompt is built from: knowledge.md and the English case studies.
 * The model translates for Bosnian answers, so one language keeps the prompt short.
 */
export async function loadPromptInput(): Promise<PromptInput> {
  const [knowledge, projects, pages] = await Promise.all([
    getEntry("ai", "knowledge"),
    getProjects("en"),
    pageCards("en"),
  ]);
  if (!knowledge) throw new Error("src/content/ai/knowledge.md is missing");

  return {
    knowledge: knowledge.body ?? "",
    email: profile.email,
    pages: pages.map(({ title, path }) => ({ title, path })),
    caseStudies: projects.map(({ slug, data, entry }) => ({
      title: data.title,
      path: `/projects/${slug}/`,
      summary: data.summary,
      role: data.role,
      stack: data.stack,
      started: data.started,
      finished: data.finished,
      live: data.live,
      repo: data.repo,
      body: entry.body ?? "",
    })),
  };
}
