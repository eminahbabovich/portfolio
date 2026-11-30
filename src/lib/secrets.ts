import { env } from "cloudflare:workers";

export type SecretName =
  "GITHUB_TOKEN" | "RESEND_API_KEY" | "TURNSTILE_SECRET_KEY";

/**
 * A secret from the dashboard or .dev.vars, or undefined while it is not set. Generated
 * types only know a secret when .dev.vars has it, so this reads them untyped.
 */
export function readSecret(name: SecretName): string | undefined {
  const value = (env as unknown as Record<string, unknown>)[name];
  return typeof value === "string" && value !== "" ? value : undefined;
}
