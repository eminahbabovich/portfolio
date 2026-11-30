import { z } from "astro/zod";
import { defaultLocale, locales, t, type Locale } from "../../i18n/ui";
import { DAILY_NEURON_BUDGET, MAX_QUESTION_CHARS, neuronsFor } from "./config";
import { buildMessages, withAnswerLanguage, type ModelMessage } from "./prompt";

export type ChatErrorCode =
  | "invalid_request"
  | "question_too_long"
  | "rate_limited"
  | "turnstile_failed"
  | "daily_limit"
  | "model_error"
  | "not_configured";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  // Earlier answers come back from the browser; a long one is still well under this.
  content: z.string().max(4000),
});

export const chatRequestSchema = z.object({
  locale: z.enum(locales),
  messages: z.array(messageSchema).min(1).max(20),
  /** Turnstile token, needed when there is no valid session yet. */
  token: z.string().max(2048).optional().default(""),
  /** Signed session from an earlier answer, so Turnstile runs once per conversation. */
  session: z.string().max(256).optional().default(""),
});

export interface ChatDeps {
  allow: () => Promise<boolean>;
  /** Signs sessions; undefined while Turnstile is not set up. */
  sessionSecret: string | undefined;
  verifyTurnstile: (token: string) => Promise<boolean>;
  spentToday: () => Promise<number>;
  addSpent: (neurons: number) => Promise<void>;
  runModel: (messages: ModelMessage[]) => Promise<ReadableStream<Uint8Array>>;
  systemPrompt: (locale: Locale) => Promise<string>;
  now: number;
}

export type ChatResult =
  | {
      kind: "error";
      status: number;
      body: { ok: false; code: ChatErrorCode; message: string };
    }
  | { kind: "stream"; stream: ReadableStream<Uint8Array>; session: string };

const SESSION_MS = 30 * 60 * 1000;

const messageFor: Record<ChatErrorCode, (locale: Locale) => string> = {
  invalid_request: (l) => t(l, "chat.error.invalid_request"),
  question_too_long: (l) =>
    t(l, "chat.error.question_too_long").replace(
      "{max}",
      String(MAX_QUESTION_CHARS),
    ),
  rate_limited: (l) => t(l, "chat.error.rate_limited"),
  turnstile_failed: (l) => t(l, "chat.error.turnstile_failed"),
  // Spent budget, a model failure and a missing setup all read the same to a visitor.
  daily_limit: (l) => t(l, "chat.fallback"),
  model_error: (l) => t(l, "chat.fallback"),
  not_configured: (l) => t(l, "chat.fallback"),
};

function fail(status: number, code: ChatErrorCode, locale: Locale): ChatResult {
  return {
    kind: "error",
    status,
    body: { ok: false, code, message: messageFor[code](locale) },
  };
}

/** The page's locale, read even from a body that fails validation. */
function localeOf(body: unknown): Locale {
  const locale = (body as { locale?: unknown } | null)?.locale;
  return locales.includes(locale as Locale)
    ? (locale as Locale)
    : defaultLocale;
}

// Sessions: "<expiry ms>.<HMAC-SHA256 of the expiry>", base64url.

const encoder = new TextEncoder();

function hmacKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`${secret}:chat-session`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function toBase64Url(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export async function createSession(
  secret: string,
  now: number,
): Promise<string> {
  const expiry = String(now + SESSION_MS);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    encoder.encode(expiry),
  );
  return `${expiry}.${toBase64Url(signature)}`;
}

export async function verifySession(
  session: string,
  secret: string,
  now: number,
): Promise<boolean> {
  const [expiry, signature, extra] = session.split(".");
  if (!expiry || !signature || extra !== undefined) return false;
  if (!/^\d+$/.test(expiry) || Number(expiry) <= now) return false;
  const bytes = fromBase64Url(signature);
  if (!bytes) return false;
  // subtle.verify compares in constant time.
  return crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    bytes,
    encoder.encode(expiry),
  );
}

const chunkSchema = z.object({
  choices: z
    .array(
      z.object({
        delta: z.object({ content: z.string().nullish() }).partial().optional(),
      }),
    )
    .optional(),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      neurons: z.number().optional(),
    })
    .optional(),
});

/**
 * Turns the model's server-sent events into plain answer text. Reasoning text is dropped.
 * When the stream ends, onDone gets the neurons it cost: the sum Workers AI reports per
 * chunk, or an estimate from the token counts when a chunk has none.
 */
export function answerStream(
  source: ReadableStream<Uint8Array>,
  onDone: (neurons: number) => Promise<void>,
  fallbackText: string,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  let buffer = "";
  let neurons = 0;
  let wroteText = false;

  const handleLine = (
    line: string,
    controller: TransformStreamDefaultController<Uint8Array>,
  ) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (data === "" || data === "[DONE]") return;
    let parsed: z.infer<typeof chunkSchema>;
    try {
      parsed = chunkSchema.parse(JSON.parse(data));
    } catch {
      return;
    }
    const usage = parsed.usage;
    if (usage) {
      neurons +=
        usage.neurons ??
        neuronsFor({
          prompt_tokens: usage.prompt_tokens ?? 0,
          completion_tokens: usage.completion_tokens ?? 0,
        });
    }
    const text = parsed.choices?.[0]?.delta?.content;
    if (text) {
      wroteText = true;
      controller.enqueue(encoder.encode(text));
    }
  };

  const settle = async (
    controller: TransformStreamDefaultController<Uint8Array>,
  ) => {
    handleLine(buffer, controller);
    buffer = "";
    if (!wroteText) controller.enqueue(encoder.encode(fallbackText));
    try {
      await onDone(Math.ceil(neurons));
    } catch (error) {
      // The answer already reached the visitor; a missed count must not break it.
      console.error("Could not count chat neurons", error);
    }
  };

  return source.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) handleLine(line, controller);
      },
      flush: settle,
    }),
  );
}

/**
 * Order: rate limit, request check, Turnstile (or a session from an earlier answer),
 * daily budget, then the model. Invalid questions never spend a Turnstile token.
 */
export async function handleChat(
  body: unknown,
  deps: ChatDeps,
): Promise<ChatResult> {
  const pageLocale = localeOf(body);
  if (!(await deps.allow())) return fail(429, "rate_limited", pageLocale);

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) return fail(400, "invalid_request", pageLocale);
  const { locale, messages, token, session } = parsed.data;

  const question = messages.at(-1);
  if (question?.role !== "user" || question.content.trim() === "") {
    return fail(400, "invalid_request", locale);
  }
  if (question.content.trim().length > MAX_QUESTION_CHARS) {
    return fail(400, "question_too_long", locale);
  }

  const secret = deps.sessionSecret;
  if (!secret) return fail(503, "not_configured", locale);
  const trusted =
    (session !== "" && (await verifySession(session, secret, deps.now))) ||
    (token !== "" && (await deps.verifyTurnstile(token)));
  if (!trusted) return fail(403, "turnstile_failed", locale);

  if ((await deps.spentToday()) >= DAILY_NEURON_BUDGET) {
    return fail(503, "daily_limit", locale);
  }

  let source: ReadableStream<Uint8Array>;
  try {
    const system = withAnswerLanguage(
      await deps.systemPrompt(locale),
      question.content,
    );
    source = await deps.runModel(buildMessages(system, messages));
  } catch (error) {
    console.error("Workers AI failed", error);
    return fail(503, "model_error", locale);
  }

  return {
    kind: "stream",
    stream: answerStream(source, deps.addSpent, t(locale, "chat.fallback")),
    session: await createSession(secret, deps.now),
  };
}
