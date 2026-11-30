import { expect, test, type APIRequestContext } from "@playwright/test";

const valid = {
  name: "Amra Hodžić",
  email: "amra@example.com",
  message: "Imate li vremena za razgovor o praksi?",
  website: "",
  token: "XXXX.DUMMY.TOKEN.XXXX",
};

// A fresh "visitor" per test, so the rate limiter counts each test on its own.
const visitor = () => `198.51.100.${Math.floor(Math.random() * 250) + 1}`;

function post(request: APIRequestContext, ip: string, data: unknown) {
  return request.post("/api/contact", {
    data,
    headers: { "cf-connecting-ip": ip },
  });
}

test("names each field that needs fixing", async ({ request }) => {
  const response = await post(request, visitor(), {
    ...valid,
    email: "amra@",
    message: " ",
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({
    ok: false,
    code: "invalid_request",
    fields: { email: "email_invalid", message: "message_missing" },
  });
  expect(response.headers()["cache-control"]).toBe("no-store");
});

test("rejects a body that is not JSON", async ({ request }) => {
  const response = await request.post("/api/contact", {
    data: "name=Amra",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": visitor(),
    },
  });
  expect(response.status()).toBe(400);
});

test("a filled honeypot looks like a success", async ({ request }) => {
  const response = await post(request, visitor(), {
    ...valid,
    website: "spam.example",
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

test("without secrets it says the form is not set up", async ({ request }) => {
  const response = await post(request, visitor(), valid);
  // Locally there is no .dev.vars in CI; with Turnstile test keys and a Resend key it sends.
  if (response.status() === 503) {
    expect(await response.json()).toMatchObject({ code: "not_configured" });
  } else {
    expect([200, 403, 502]).toContain(response.status());
  }
});

test("the fourth message in a minute is refused", async ({ request }) => {
  const ip = visitor();
  const invalid = { ...valid, email: "x" };
  for (let i = 0; i < 3; i++) {
    expect((await post(request, ip, invalid)).status()).toBe(400);
  }
  const fourth = await post(request, ip, invalid);
  expect(fourth.status()).toBe(429);
  expect(await fourth.json()).toMatchObject({ code: "rate_limited" });
});
