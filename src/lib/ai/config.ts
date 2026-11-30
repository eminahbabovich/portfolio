/**
 * Workers AI model for the assistant. On 2026-11-30 it was not on the pricing page's
 * list of models that need a paid billing method, so it runs on the Workers Free plan.
 * Check that list again before changing the model, then run `npm run eval:chat`.
 */
export const AI_MODEL = "@cf/google/gemma-4-26b-a4b-it";

/** Neurons per million tokens for AI_MODEL, from the Workers AI pricing page. */
export const NEURONS_PER_MILLION = { input: 9091, output: 27273 } as const;

export const FREE_NEURONS_PER_DAY = 10_000;
/** The assistant stops for the day at 70% of the free allocation. */
export const DAILY_NEURON_BUDGET = Math.floor(FREE_NEURONS_PER_DAY * 0.7);

export const MAX_QUESTION_CHARS = 500;
/** Only the last few messages of a conversation reach the model. */
export const HISTORY_MESSAGES = 6;
/** ~120 words of answer, with room for a link or two. */
export const MAX_ANSWER_TOKENS = 400;

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
}

/** What one answer cost, rounded up so the daily counter never undercounts. */
export function neuronsFor(usage: TokenUsage): number {
  return Math.ceil(
    (usage.prompt_tokens * NEURONS_PER_MILLION.input +
      usage.completion_tokens * NEURONS_PER_MILLION.output) /
      1_000_000,
  );
}
