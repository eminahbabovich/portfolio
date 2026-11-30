/**
 * The contact form's rules and request handling, without I/O: the route passes in the
 * rate limiter, the Turnstile check and the mail sender, so every branch is unit tested.
 * The form in the browser uses the same schema, so both sides agree on what is valid.
 */
import { z } from "astro/zod";

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  message: 2000,
} as const;

/** Codes the form turns into messages in the visitor's language (src/i18n/ui.ts). */
export type ContactErrorCode =
  | "name_missing"
  | "name_too_long"
  | "email_missing"
  | "email_invalid"
  | "message_missing"
  | "message_too_long"
  | "invalid_request"
  | "rate_limited"
  | "turnstile_failed"
  | "not_configured"
  | "send_failed";

export type ContactField = "name" | "email" | "message";

const text = (
  max: number,
  missing: ContactErrorCode,
  tooLong: ContactErrorCode,
) =>
  z
    .string({ error: missing })
    .trim()
    .min(1, { error: missing })
    .max(max, { error: tooLong });

export const contactFieldsSchema = z.object({
  name: text(CONTACT_LIMITS.name, "name_missing", "name_too_long"),
  email: z
    .string({ error: "email_missing" })
    .trim()
    .min(1, { error: "email_missing" })
    .max(CONTACT_LIMITS.email, { error: "email_invalid" })
    .pipe(z.email({ error: "email_invalid" })),
  message: text(CONTACT_LIMITS.message, "message_missing", "message_too_long"),
});

export const contactRequestSchema = contactFieldsSchema.extend({
  /** Honeypot: hidden from people, filled in by naive bots. */
  website: z.string().max(500).optional().default(""),
  /** Turnstile token from the widget. */
  token: z.string().max(2048).optional().default(""),
});

export type ContactFields = z.infer<typeof contactFieldsSchema>;
export type ContactRequest = z.infer<typeof contactRequestSchema>;

/** First error per field, as codes. Empty when the fields are valid. */
export function fieldErrors(
  input: unknown,
): Partial<Record<ContactField, ContactErrorCode>> {
  const result = contactFieldsSchema.safeParse(input);
  if (result.success) return {};
  const errors: Partial<Record<ContactField, ContactErrorCode>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field !== "name" && field !== "email" && field !== "message") continue;
    errors[field] ??= issue.message as ContactErrorCode;
  }
  return errors;
}

export interface ContactDeps {
  /** True when this IP may send another message now. */
  allow: () => Promise<boolean>;
  /** True when Turnstile accepts the token. */
  verify: (token: string) => Promise<boolean>;
  /** Throws when the mail provider refuses the message. */
  send: (fields: ContactFields) => Promise<void>;
  /** False while the secrets are missing (local development, first deploy). */
  configured: boolean;
}

export type ContactResponse =
  | { status: 200; body: { ok: true } }
  | {
      status: 400 | 403 | 429 | 502 | 503;
      body: {
        ok: false;
        code: ContactErrorCode;
        message: string;
        fields?: Partial<Record<ContactField, ContactErrorCode>>;
      };
    };

const fail = (
  status: 400 | 403 | 429 | 502 | 503,
  code: ContactErrorCode,
  message: string,
  fields?: Partial<Record<ContactField, ContactErrorCode>>,
): ContactResponse => ({
  status,
  body: { ok: false, code, message, ...(fields ? { fields } : {}) },
});

/**
 * Order: rate limit, then validation (no side effects, and a Turnstile token is single
 * use, so a typo must not burn it), then the honeypot, then Turnstile, then sending.
 */
export async function handleContact(
  body: unknown,
  deps: ContactDeps,
): Promise<ContactResponse> {
  if (!(await deps.allow())) {
    return fail(
      429,
      "rate_limited",
      "Too many messages from this address. Wait a minute and send again.",
    );
  }

  const parsed = contactRequestSchema.safeParse(body);
  if (!parsed.success) {
    const fields = fieldErrors(body);
    return Object.keys(fields).length > 0
      ? fail(400, "invalid_request", "Some fields need fixing.", fields)
      : fail(
          400,
          "invalid_request",
          "The request body is not a contact message.",
        );
  }
  const { website, token, ...fields } = parsed.data;

  // A filled honeypot gets the normal answer, so the bot learns nothing.
  if (website.trim() !== "") return { status: 200, body: { ok: true } };

  if (!deps.configured) {
    return fail(
      503,
      "not_configured",
      "The contact form is not set up yet. Email me directly.",
    );
  }

  if (!token || !(await deps.verify(token))) {
    return fail(
      403,
      "turnstile_failed",
      "The spam check did not pass. Reload the page and send again.",
    );
  }

  try {
    await deps.send(fields);
  } catch (error) {
    console.error("Contact mail failed:", error);
    return fail(
      502,
      "send_failed",
      "The message could not be sent. Email me directly.",
    );
  }
  return { status: 200, body: { ok: true } };
}
