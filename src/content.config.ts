import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { locales } from "./i18n/ui";

const url = z.url({ protocol: /^https$/ });

/**
 * One file per project and locale: src/content/projects/<locale>/<slug>.md.
 * Facts that do not depend on the language (links, stack, dates, images) are repeated in
 * both files; src/lib/projects.ts fails the build if the two copies disagree.
 */
const projects = defineCollection({
  loader: glob({ base: "./src/content/projects", pattern: "*/*.md" }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      /** One or two sentences for the card on the home page and /projects. */
      summary: z.string().min(1).max(200),
      /** What it is and who it is for, at the top of the case study. */
      lead: z.string().min(1),
      role: z.string().min(1),
      started: z.coerce.date(),
      finished: z.coerce.date(),
      commits: z.number().int().positive(),
      stack: z.array(z.string().min(1)).min(1),
      live: url,
      repo: url,
      cover: image(),
      coverAlt: z.string().min(1),
      /** Request path from the browser to the data, drawn as a row of boxes. */
      architecture: z
        .array(z.object({ part: z.string().min(1), runsOn: z.string().min(1) }))
        .min(2),
      order: z.number().int(),
    }),
});

const notes = defineCollection({
  loader: glob({ base: "./src/content/notes", pattern: "**/*.md" }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1).max(200),
    date: z.coerce.date(),
    lang: z.enum(locales),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

/** Facts the AI assistant may use (phase 6). */
const ai = defineCollection({
  loader: glob({ base: "./src/content/ai", pattern: "*.md" }),
  schema: z.object({
    updated: z.coerce.date(),
  }),
});

export const collections = { projects, notes, ai };
