import { defaultLocale, locales, t, type Locale } from "../../i18n/ui";
import { DAILY_NEURON_BUDGET } from "../ai/config";
import type { ModelMessage } from "../ai/prompt";
import type { Evidence } from "./evidence";
import { buildMatchUserMessage } from "./prompt";
import { enforceRules, type MatchResult } from "./rules";
import {
  MAX_AD_CHARS,
  MIN_AD_CHARS,
  matchRequestSchema,
  parseModelOutput,
} from "./schema";

export type MatchErrorCode =
  | "invalid_request"
  | "too_short"
  | "too_long"
  | "rate_limited"
  | "turnstile_failed"
  | "daily_limit"
  | "model_error"
  | "not_configured";

export interface MatchDeps {
  allow: () => Promise<boolean>;
  /** False while Turnstile has no secret: then nothing reaches the model. */
  turnstileConfigured: boolean;
  verifyTurnstile: (token: string) => Promise<boolean>;
  spentToday: () => Promise<number>;
  addSpent: (neurons: number) => Promise<void>;
  /** One model call: its raw result and what it cost. Throws when the model fails. */
  runModel: (
    messages: ModelMessage[],
  ) => Promise<{ raw: unknown; neurons: number }>;
  /** System prompt and evidence whitelist for the page's language. */
  context: (
    locale: Locale,
  ) => Promise<{ system: string; evidence: readonly Evidence[] }>;
}

export type MatchResponse =
  | { status: 200; body: { ok: true } & MatchResult }
  | {
      status: number;
      body: { ok: false; code: MatchErrorCode; message: string };
    };

/** A failed JSON answer gets one more try, then the visitor sees an error. */
export const MODEL_ATTEMPTS = 2;

const messageFor: Record<MatchErrorCode, (locale: Locale) => string> = {
  invalid_request: (l) => t(l, "match.error.invalid_request"),
  too_short: (l) =>
    t(l, "match.error.too_short").replace("{min}", String(MIN_AD_CHARS)),
  too_long: (l) =>
    t(l, "match.error.too_long").replace("{max}", String(MAX_AD_CHARS)),
  rate_limited: (l) => t(l, "match.error.rate_limited"),
  turnstile_failed: (l) => t(l, "match.error.turnstile_failed"),
  daily_limit: (l) => t(l, "match.error.daily_limit"),
  model_error: (l) => t(l, "match.error.model_error"),
  not_configured: (l) => t(l, "match.error.daily_limit"),
};

function fail(
  status: number,
  code: MatchErrorCode,
  locale: Locale,
): MatchResponse {
  return {
    status,
    body: { ok: false, code, message: messageFor[code](locale) },
  };
}

function localeOf(body: unknown): Locale {
  const locale = (body as { locale?: unknown } | null)?.locale;
  return locales.includes(locale as Locale)
    ? (locale as Locale)
    : defaultLocale;
}

/**
 * Order: rate limit, request check, Turnstile, daily budget, then the model. An invalid
 * ad never spends a Turnstile token or a neuron. The ad is never stored or logged.
 */
export async function handleMatch(
  body: unknown,
  deps: MatchDeps,
): Promise<MatchResponse> {
  const pageLocale = localeOf(body);
  if (!(await deps.allow())) return fail(429, "rate_limited", pageLocale);

  const parsed = matchRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, "invalid_request", pageLocale);
  const { jobText, locale, turnstileToken } = parsed.data;
  if (jobText.length < MIN_AD_CHARS) return fail(400, "too_short", locale);
  if (jobText.length > MAX_AD_CHARS) return fail(400, "too_long", locale);

  if (!deps.turnstileConfigured) return fail(503, "not_configured", locale);
  if (!turnstileToken || !(await deps.verifyTurnstile(turnstileToken))) {
    return fail(403, "turnstile_failed", locale);
  }

  if ((await deps.spentToday()) >= DAILY_NEURON_BUDGET) {
    return fail(503, "daily_limit", locale);
  }

  const { system, evidence } = await deps.context(locale);
  const messages: ModelMessage[] = [
    { role: "system", content: system },
    { role: "user", content: buildMatchUserMessage(jobText, locale) },
  ];

  let spent = 0;
  let output = null;
  for (let attempt = 0; attempt < MODEL_ATTEMPTS && !output; attempt++) {
    try {
      const { raw, neurons } = await deps.runModel(messages);
      spent += neurons;
      output = parseModelOutput(raw);
      // Only the kind of failure is logged, never the ad or the answer.
      if (!output) console.error("Match: the model's JSON did not validate");
    } catch (error) {
      console.error(
        "Match: Workers AI failed",
        error instanceof Error ? error.name : "unknown",
      );
    }
  }

  if (spent > 0) {
    try {
      await deps.addSpent(Math.ceil(spent));
    } catch {
      console.error("Match: could not count neurons");
    }
  }
  if (!output) return fail(503, "model_error", locale);

  return {
    status: 200,
    body: { ok: true, ...enforceRules(output, evidence, locale) },
  };
}
