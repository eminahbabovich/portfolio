/** Where contact form messages go. hello@ forwards to Gmail through Email Routing. */
export const contact = {
  to: "hello@eminahbabovic.com",
  // Sent through Resend; the domain has to be verified there.
  from: "Portfolio <forma@eminahbabovic.com>",
  turnstileAction: "contact",
  hostnames: ["eminahbabovic.com"],
} as const;
