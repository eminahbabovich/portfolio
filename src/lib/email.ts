/** The contact mail and sending it through Resend. */
import type { ContactFields } from "./contact";

const RESEND = "https://api.resend.com/emails";

export interface ContactMail {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
}

/**
 * Plain text only: nothing the visitor typed is ever rendered as HTML. Reply goes to the
 * visitor, so answering is one click in Gmail.
 */
export function buildContactMail(
  fields: ContactFields,
  options: { from: string; to: string; receivedAt: Date },
): ContactMail {
  // Line breaks in a header could inject headers; the API escapes them, this keeps the
  // subject readable anyway.
  const name = fields.name.replace(/\s+/g, " ");
  return {
    from: options.from,
    to: [options.to],
    reply_to: fields.email,
    subject: `Poruka s eminahbabovic.com: ${name}`,
    text: [
      `Ime: ${name}`,
      `Email: ${fields.email}`,
      `Poslano: ${options.receivedAt.toISOString()}`,
      "",
      fields.message,
      "",
      "--",
      "Odgovori na ovaj mail i odgovor ide direktno posjetiocu.",
    ].join("\n"),
  };
}

export async function sendWithResend(
  mail: ContactMail,
  apiKey: string,
  fetcher: typeof fetch,
): Promise<void> {
  const response = await fetcher(RESEND, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(mail),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    // Resend answers {"name": "...", "message": "..."}; log it, never show it.
    throw new Error(
      `Resend answered ${response.status}: ${await response.text()}`,
    );
  }
}
