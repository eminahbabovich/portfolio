import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { contact } from "../../data/contact";
import { aiBudget } from "../../lib/ai/budget";
import { AI_MODEL, neuronsFor } from "../../lib/ai/config";
import { handleMatch } from "../../lib/match/handle";
import { matchContext } from "../../lib/match/load";
import { modelOutputJsonSchema } from "../../lib/match/schema";
import { clientIp, readJsonBody } from "../../lib/request";
import { readSecret } from "../../lib/secrets";
import { verifyTurnstile } from "../../lib/turnstile";

export const prerender = false;

// 6,000 characters of ad, JSON escaping and a Turnstile token.
const MAX_BODY_CHARS = 16_000;
const TURNSTILE_ACTION = "match";
/** Room for twelve requirements with notes; a longer answer is cut and fails validation. */
const MAX_OUTPUT_TOKENS = 1600;

interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  neurons?: number;
}

/** POST /api/match: compare a job ad with Emin's work. The ad is never stored or logged. */
export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = clientIp(request, () => clientAddress);
  const turnstileSecret = readSecret("TURNSTILE_SECRET_KEY");
  const budget = aiBudget(new Date());

  const result = await handleMatch(
    await readJsonBody(request, MAX_BODY_CHARS),
    {
      allow: async () => (await env.MATCH_LIMITER.limit({ key: ip })).success,
      turnstileConfigured: Boolean(turnstileSecret),
      verifyTurnstile: (token) =>
        verifyTurnstile(
          {
            secret: turnstileSecret ?? "",
            token,
            ip,
            action: TURNSTILE_ACTION,
            // Turnstile's test keys (used locally) report a placeholder hostname.
            hostnames:
              new URL(request.url).hostname === "localhost"
                ? []
                : contact.hostnames,
          },
          fetch,
        ),
      spentToday: budget.spentToday,
      addSpent: budget.addSpent,
      runModel: async (messages) => {
        const raw: unknown = await env.AI.run(
          AI_MODEL as never,
          {
            messages,
            max_tokens: MAX_OUTPUT_TOKENS,
            temperature: 0.2,
            response_format: {
              type: "json_schema",
              json_schema: modelOutputJsonSchema,
            },
            chat_template_kwargs: { enable_thinking: false },
          } as never,
        );
        const usage = (raw as { usage?: Usage } | null)?.usage;
        const neurons =
          usage?.neurons ??
          neuronsFor({
            prompt_tokens: usage?.prompt_tokens ?? 0,
            completion_tokens: usage?.completion_tokens ?? 0,
          });
        return { raw, neurons };
      },
      context: matchContext,
    },
  );

  return Response.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
};
