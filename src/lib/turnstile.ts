/** Server-side check of a Turnstile token (Cloudflare siteverify). */
import { z } from "astro/zod";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const answerSchema = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  "error-codes": z.array(z.string()).optional(),
});

export interface TurnstileCheck {
  secret: string;
  token: string;
  ip: string | undefined;
  /** The widget's action; a token made for another form is rejected. */
  action: string;
  /** Accepted hostnames; empty accepts any (local development). */
  hostnames: readonly string[];
}

export async function verifyTurnstile(
  check: TurnstileCheck,
  fetcher: typeof fetch,
): Promise<boolean> {
  const form = new FormData();
  form.append("secret", check.secret);
  form.append("response", check.token);
  if (check.ip) form.append("remoteip", check.ip);

  try {
    const response = await fetcher(SITEVERIFY, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    const parsed = answerSchema.safeParse(await response.json());
    if (!parsed.success || !parsed.data.success) {
      console.warn(
        "Turnstile rejected a token:",
        parsed.success ? parsed.data["error-codes"] : "unexpected answer",
      );
      return false;
    }
    const { action, hostname } = parsed.data;
    // Test keys answer without action and hostname, so only compare what is there.
    if (action && action !== check.action) return false;
    if (
      hostname &&
      check.hostnames.length > 0 &&
      !check.hostnames.includes(hostname)
    ) {
      return false;
    }
    return true;
  } catch (error) {
    console.error("Turnstile check failed:", error);
    return false;
  }
}
