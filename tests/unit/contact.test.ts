import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONTACT_LIMITS,
  fieldErrors,
  handleContact,
  type ContactDeps,
} from "../../src/lib/contact";
import { buildContactMail, sendWithResend } from "../../src/lib/email";
import { verifyTurnstile } from "../../src/lib/turnstile";

const valid = {
  name: "Amra Hodžić",
  email: "amra@example.com",
  message: "Imate li vremena za razgovor o praksi?",
  website: "",
  token: "token",
};

function deps(overrides: Partial<ContactDeps> = {}) {
  return {
    allow: vi.fn(async () => true),
    verify: vi.fn(async () => true),
    send: vi.fn(async () => undefined),
    configured: true,
    ...overrides,
  };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("fieldErrors", () => {
  it("accepts a normal message", () => {
    expect(fieldErrors(valid)).toEqual({});
  });

  it("names the first problem per field", () => {
    expect(fieldErrors({ name: "  ", email: "amra@", message: "" })).toEqual({
      name: "name_missing",
      email: "email_invalid",
      message: "message_missing",
    });
  });

  it("enforces the length limits after trimming", () => {
    expect(
      fieldErrors({
        ...valid,
        name: "a".repeat(CONTACT_LIMITS.name + 1),
        message: ` ${"a".repeat(CONTACT_LIMITS.message)} `,
      }),
    ).toEqual({ name: "name_too_long" });
    expect(
      fieldErrors({
        ...valid,
        message: "a".repeat(CONTACT_LIMITS.message + 1),
      }),
    ).toEqual({ message: "message_too_long" });
  });

  it("treats missing fields as empty ones", () => {
    expect(fieldErrors({})).toEqual({
      name: "name_missing",
      email: "email_missing",
      message: "message_missing",
    });
  });
});

describe("handleContact", () => {
  it("sends a valid message with trimmed fields", async () => {
    const d = deps();
    const result = await handleContact({ ...valid, name: "  Amra Hodžić " }, d);
    expect(result).toEqual({ status: 200, body: { ok: true } });
    expect(d.verify).toHaveBeenCalledWith("token");
    expect(d.send).toHaveBeenCalledWith({
      name: "Amra Hodžić",
      email: valid.email,
      message: valid.message,
    });
  });

  it("checks the rate limit before anything else", async () => {
    const d = deps({ allow: vi.fn(async () => false) });
    const result = await handleContact(null, d);
    expect(result.status).toBe(429);
    expect(result.body).toMatchObject({ code: "rate_limited" });
    expect(d.verify).not.toHaveBeenCalled();
  });

  it("returns field errors without spending the Turnstile token", async () => {
    const d = deps();
    const result = await handleContact({ ...valid, email: "nope" }, d);
    expect(result).toMatchObject({
      status: 400,
      body: { code: "invalid_request", fields: { email: "email_invalid" } },
    });
    expect(d.verify).not.toHaveBeenCalled();
  });

  it("rejects a body that is not a message at all", async () => {
    for (const body of [null, "text", 42, []]) {
      expect((await handleContact(body, deps())).status).toBe(400);
    }
  });

  it("answers a filled honeypot like a success and sends nothing", async () => {
    const d = deps();
    const result = await handleContact(
      { ...valid, website: "spam.example" },
      d,
    );
    expect(result).toEqual({ status: 200, body: { ok: true } });
    expect(d.verify).not.toHaveBeenCalled();
    expect(d.send).not.toHaveBeenCalled();
  });

  it("says the form is not set up while secrets are missing", async () => {
    const d = deps({ configured: false });
    const result = await handleContact(valid, d);
    expect(result).toMatchObject({
      status: 503,
      body: { code: "not_configured" },
    });
    expect(d.send).not.toHaveBeenCalled();
  });

  it("refuses a missing or rejected Turnstile token", async () => {
    const missing = await handleContact({ ...valid, token: "" }, deps());
    expect(missing).toMatchObject({
      status: 403,
      body: { code: "turnstile_failed" },
    });
    const d = deps({ verify: vi.fn(async () => false) });
    expect((await handleContact(valid, d)).status).toBe(403);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("reports a mail provider failure without its details", async () => {
    const d = deps({
      send: vi.fn(async () => {
        throw new Error("Resend answered 422: secret detail");
      }),
    });
    const result = await handleContact(valid, d);
    expect(result).toMatchObject({
      status: 502,
      body: { code: "send_failed" },
    });
    expect(JSON.stringify(result.body)).not.toContain("secret detail");
  });
});

describe("buildContactMail", () => {
  const mail = buildContactMail(
    {
      name: "Amra\r\nBcc: x@example.com",
      email: valid.email,
      message: "Zdravo",
    },
    {
      from: "Portfolio <forma@eminahbabovic.com>",
      to: "hello@eminahbabovic.com",
      receivedAt: new Date("2026-11-30T12:00:00Z"),
    },
  );

  it("replies to the visitor and keeps header injection out of the subject", () => {
    expect(mail.reply_to).toBe(valid.email);
    expect(mail.to).toEqual(["hello@eminahbabovic.com"]);
    expect(mail.subject).toBe(
      "Poruka s eminahbabovic.com: Amra Bcc: x@example.com",
    );
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });

  it("puts the message in a plain text body", () => {
    expect(mail.text).toContain("Email: amra@example.com");
    expect(mail.text).toContain("\nZdravo\n");
    expect(mail).not.toHaveProperty("html");
  });
});

describe("sendWithResend", () => {
  const mail = buildContactMail(
    { name: "Amra", email: valid.email, message: "Zdravo" },
    { from: "a@b.c", to: "d@e.f", receivedAt: new Date() },
  );

  it("posts the mail with the API key", async () => {
    const fetcher = vi.fn(async () => Response.json({ id: "1" }));
    await sendWithResend(mail, "re_key", fetcher as unknown as typeof fetch);
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer re_key",
    );
    expect(JSON.parse(String(init.body))).toMatchObject({
      reply_to: valid.email,
    });
  });

  it("throws when Resend refuses", async () => {
    const fetcher = vi.fn(
      async () => new Response('{"message":"bad"}', { status: 422 }),
    );
    await expect(
      sendWithResend(mail, "re_key", fetcher as unknown as typeof fetch),
    ).rejects.toThrow("Resend answered 422");
  });
});

describe("verifyTurnstile", () => {
  const check = {
    secret: "secret",
    token: "token",
    ip: "203.0.113.7",
    action: "contact",
    hostnames: ["eminahbabovic.com"],
  };
  const answer = (body: unknown) =>
    vi.fn(async () => Response.json(body)) as unknown as typeof fetch;

  it("accepts a token for this site and action", async () => {
    expect(
      await verifyTurnstile(
        check,
        answer({
          success: true,
          hostname: "eminahbabovic.com",
          action: "contact",
        }),
      ),
    ).toBe(true);
  });

  it("sends the secret, token and IP", async () => {
    const fetcher = vi.fn(async () => Response.json({ success: true }));
    await verifyTurnstile(check, fetcher as unknown as typeof fetch);
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    const form = init.body as FormData;
    expect(form.get("secret")).toBe("secret");
    expect(form.get("response")).toBe("token");
    expect(form.get("remoteip")).toBe("203.0.113.7");
  });

  it("rejects a failed check, another site or another action", async () => {
    expect(
      await verifyTurnstile(
        check,
        answer({ success: false, "error-codes": ["timeout-or-duplicate"] }),
      ),
    ).toBe(false);
    expect(
      await verifyTurnstile(
        check,
        answer({ success: true, hostname: "evil.example" }),
      ),
    ).toBe(false);
    expect(
      await verifyTurnstile(check, answer({ success: true, action: "login" })),
    ).toBe(false);
  });

  it("rejects when Turnstile cannot be reached", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect(await verifyTurnstile(check, fetcher)).toBe(false);
  });
});
