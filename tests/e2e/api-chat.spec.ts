import { expect, test, type APIRequestContext } from "@playwright/test";

// The preview never reaches Workers AI (no login in tests), so a question that passes
// every check ends in the fallback answer. Each test is its own "visitor" for the limiter.
const visitor = () => `198.51.100.${Math.floor(Math.random() * 250) + 1}`;

function ask(request: APIRequestContext, ip: string, data: unknown) {
  return request.post("/api/chat", {
    data,
    headers: { "cf-connecting-ip": ip },
  });
}

const question = (content: string, locale = "en") => ({
  locale,
  messages: [{ role: "user", content }],
  token: "XXXX.DUMMY.TOKEN.XXXX",
});

test("refuses a request without a question, in the page's language", async ({
  request,
}) => {
  const response = await ask(request, visitor(), {
    locale: "bs",
    messages: [{ role: "assistant", content: "Zdravo" }],
  });
  expect(response.status()).toBe(400);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toEqual({
    ok: false,
    code: "invalid_request",
    message: "Pitanje nije stiglo cijelo. Osvježi stranicu i pitaj ponovo.",
  });
});

test("asks for a shorter question", async ({ request }) => {
  const response = await ask(request, visitor(), question("a".repeat(501)));
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({
    code: "question_too_long",
    message: "Shorten the question to 500 characters.",
  });
});

test("without the model it answers with the fallback message", async ({
  request,
}) => {
  const response = await ask(
    request,
    visitor(),
    question("What did he build?"),
  );
  expect(response.status()).toBe(503);
  const body = (await response.json()) as { code: string; message: string };
  // not_configured in CI (no Turnstile secret), model_error with a local .dev.vars.
  expect(["not_configured", "model_error"]).toContain(body.code);
  expect(body.message).toBe(
    "The assistant is resting for today. Email me instead.",
  );
});

test("the eleventh message in a minute is refused", async ({ request }) => {
  const ip = visitor();
  const empty = { locale: "en", messages: [] };
  for (let i = 0; i < 10; i++) {
    expect((await ask(request, ip, empty)).status()).toBe(400);
  }
  const eleventh = await ask(request, ip, empty);
  expect(eleventh.status()).toBe(429);
  expect(await eleventh.json()).toMatchObject({ code: "rate_limited" });
});
