/** Where contact form messages go. hello@ forwards to Gmail through Email Routing. */
export const contact = {
  to: "hello@eminahbabovic.com",
  // Sent through Resend; the domain has to be verified there.
  from: "Portfolio <forma@eminahbabovic.com>",
  turnstileAction: "contact",
  hostnames: ["eminahbabovic.com"],
  // Public site key of the invisible "portfolio kontakt" widget, allowed on eminahbabovic.com only.
  turnstileSiteKey: "0x4AAAAAAGaJr3WwImI7z-p4",
  // Cloudflare's test key for an invisible widget that always passes, for `npm run dev`.
  turnstileTestSiteKey: "1x00000000000000000000BB",
} as const;
