/** Where contact form messages go. hello@ forwards to Gmail through Email Routing. */
export const contact = {
  to: "hello@eminahbabovic.com",
  // Sent through Resend; the domain has to be verified there.
  from: "Portfolio <forma@eminahbabovic.com>",
  turnstileAction: "contact",
  hostnames: ["eminahbabovic.com"],
  // TODO(emin): the site key of the Turnstile widget (it is public). Until it is set,
  // the form sends without a token and the API refuses it once its secrets exist.
  turnstileSiteKey: null as string | null,
  // Cloudflare's test key for an invisible widget that always passes, for `npm run dev`.
  turnstileTestSiteKey: "1x00000000000000000000BB",
} as const;
