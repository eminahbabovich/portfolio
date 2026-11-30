import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { contact } from "../../data/contact";
import { handleContact } from "../../lib/contact";
import { buildContactMail, sendWithResend } from "../../lib/email";
import { readSecret } from "../../lib/secrets";
import { verifyTurnstile } from "../../lib/turnstile";

export const prerender = false;

// Three fields of at most 2000 characters fit in far less; anything bigger is not a message.
const MAX_BODY_BYTES = 16_000;

async function readBody(request: Request): Promise<unknown> {
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function clientIp(request: Request, fallback: () => string): string {
  const header = request.headers.get("cf-connecting-ip");
  if (header) return header;
  try {
    return fallback();
  } catch {
    return "unknown";
  }
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = clientIp(request, () => clientAddress);
  const resendKey = readSecret("RESEND_API_KEY");
  const turnstileSecret = readSecret("TURNSTILE_SECRET_KEY");

  const result = await handleContact(await readBody(request), {
    allow: async () => (await env.CONTACT_LIMITER.limit({ key: ip })).success,
    configured: Boolean(resendKey && turnstileSecret),
    verify: (token) =>
      verifyTurnstile(
        {
          secret: turnstileSecret ?? "",
          token,
          ip,
          action: contact.turnstileAction,
          // Turnstile's test keys (used locally) report a placeholder hostname.
          hostnames:
            new URL(request.url).hostname === "localhost"
              ? []
              : contact.hostnames,
        },
        fetch,
      ),
    send: (fields) =>
      sendWithResend(
        buildContactMail(fields, {
          from: contact.from,
          to: contact.to,
          receivedAt: new Date(),
        }),
        resendKey ?? "",
        fetch,
      ),
  });

  return Response.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
};
