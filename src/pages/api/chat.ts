import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { contact } from "../../data/contact";
import type { Locale } from "../../i18n/ui";
import { handleChat } from "../../lib/ai/chat";
import { aiBudget } from "../../lib/ai/budget";
import { AI_MODEL, MAX_ANSWER_TOKENS } from "../../lib/ai/config";
import { loadPromptInput } from "../../lib/ai/knowledge";
import { buildSystemPrompt } from "../../lib/ai/prompt";
import { clientIp, readJsonBody } from "../../lib/request";
import { readSecret } from "../../lib/secrets";
import { verifyTurnstile } from "../../lib/turnstile";

export const prerender = false;

// 20 messages of at most 4000 characters, plus a token.
const MAX_BODY_CHARS = 90_000;
const TURNSTILE_ACTION = "chat";

// The prompt only changes on deploy, so each isolate builds it once per locale.
const prompts = new Map<Locale, Promise<string>>();
function systemPrompt(locale: Locale): Promise<string> {
  let prompt = prompts.get(locale);
  if (!prompt) {
    prompt = loadPromptInput().then((input) =>
      buildSystemPrompt(input, locale),
    );
    prompts.set(locale, prompt);
  }
  return prompt;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = clientIp(request, () => clientAddress);
  const turnstileSecret = readSecret("TURNSTILE_SECRET_KEY");
  const now = new Date();
  const budget = aiBudget(now);

  const result = await handleChat(await readJsonBody(request, MAX_BODY_CHARS), {
    allow: async () => (await env.CHAT_LIMITER.limit({ key: ip })).success,
    sessionSecret: turnstileSecret,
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
      const stream: unknown = await env.AI.run(
        AI_MODEL as never,
        {
          messages,
          max_tokens: MAX_ANSWER_TOKENS,
          stream: true,
          // Thinking first would cost tokens and delay the first word.
          chat_template_kwargs: { enable_thinking: false },
        } as never,
      );
      return stream as ReadableStream<Uint8Array>;
    },
    systemPrompt,
    now: now.getTime(),
  });

  if (result.kind === "error") {
    return Response.json(result.body, {
      status: result.status,
      headers: { "cache-control": "no-store" },
    });
  }
  return new Response(result.stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-chat-session": result.session,
    },
  });
};
