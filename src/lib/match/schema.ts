import { z } from "astro/zod";
import { locales } from "../../i18n/ui";

export const MIN_AD_CHARS = 200;
export const MAX_AD_CHARS = 6000;

/** POST /api/match. Length is checked after trimming, so spaces never pad a short ad. */
export const matchRequestSchema = z.object({
  jobText: z.string().trim(),
  locale: z.enum(locales),
  turnstileToken: z.string().max(2048).optional().default(""),
});

export const statuses = ["meets", "partly", "not_yet"] as const;
export type MatchStatus = (typeof statuses)[number];

const requirementSchema = z.object({
  text: z.string().trim().min(1).max(200),
  kind: z.enum(["must", "nice"]).catch("must"),
  status: z.enum(statuses),
  evidence: z.array(z.string()).max(8).default([]),
  note: z.string().trim().max(400).default(""),
});

/** What the model must return. Loose on purpose: rules.ts tightens it. */
export const modelOutputSchema = z.object({
  role: z.string().trim().min(1).max(120),
  requirements: z.array(requirementSchema).min(1).max(30),
  summary: z.string().trim().min(1).max(600),
});

export type ModelOutput = z.infer<typeof modelOutputSchema>;
export type ModelRequirement = ModelOutput["requirements"][number];

/** The same shape as JSON Schema, for Workers AI's response_format. */
export const modelOutputJsonSchema = {
  type: "object",
  properties: {
    role: { type: "string" },
    requirements: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          kind: { type: "string", enum: ["must", "nice"] },
          status: { type: "string", enum: [...statuses] },
          evidence: { type: "array", items: { type: "string" } },
          note: { type: "string" },
        },
        required: ["text", "kind", "status", "evidence", "note"],
      },
    },
    summary: { type: "string" },
  },
  required: ["role", "requirements", "summary"],
} as const;

/** The text the model answered with, from an OpenAI-style or a plain Workers AI result. */
function contentOf(raw: unknown): unknown {
  if (raw === null || typeof raw !== "object") return raw;
  const record = raw as Record<string, unknown>;
  const choices = record.choices;
  if (Array.isArray(choices)) {
    const message = (choices[0] as { message?: { content?: unknown } })
      ?.message;
    return message?.content;
  }
  if ("response" in record) return record.response;
  return raw;
}

/** Parse the model's JSON: a string (maybe in a ```json fence) or an object. Null if unusable. */
export function parseModelOutput(raw: unknown): ModelOutput | null {
  let value = contentOf(raw);
  if (typeof value === "string") {
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(value);
    const text = (fenced?.[1] ?? value).trim();
    try {
      value = JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }
  const parsed = modelOutputSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
