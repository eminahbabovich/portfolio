import { expect, test, type APIRequestContext } from "@playwright/test";

// The preview has no Workers AI login, so these tests stop at the checks that come before
// the model. Each test is its own "visitor" for the 3-a-minute limiter.
const visitor = () => `198.51.100.${Math.floor(Math.random() * 250) + 1}`;

function compare(request: APIRequestContext, ip: string, data: unknown) {
  return request.post("/api/match", {
    data,
    headers: { "cf-connecting-ip": ip },
  });
}

test("refuses a short ad with a clear message", async ({ request }) => {
  const response = await compare(request, visitor(), {
    jobText: "React developer",
    locale: "en",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  });
  expect(response.status()).toBe(400);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toEqual({
    ok: false,
    code: "too_short",
    message:
      "Paste at least 200 characters of the ad, including the requirements.",
  });
});

test("refuses a long ad in the page's language", async ({ request }) => {
  const response = await compare(request, visitor(), {
    jobText: "x".repeat(6001),
    locale: "bs",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  });
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({
    code: "too_long",
    message:
      "Oglas ima više od 6000 znakova. Zalijepi samo dio s pozicijom i zahtjevima.",
  });
});

test("answers broken JSON with JSON, never a stack trace", async ({
  request,
}) => {
  const response = await request.post("/api/match", {
    data: "{ not json",
    headers: {
      "cf-connecting-ip": visitor(),
      "content-type": "application/json",
    },
  });
  expect(response.status()).toBe(400);
  const body = (await response.json()) as { code: string; message: string };
  expect(body.code).toBe("invalid_request");
  expect(body.message).not.toMatch(/at |Error/);
});

test("stops a fourth comparison within a minute", async ({ request }) => {
  const ip = visitor();
  const statuses: number[] = [];
  for (let i = 0; i < 4; i++) {
    statuses.push(
      (await compare(request, ip, { jobText: "short", locale: "en" })).status(),
    );
  }
  expect(statuses.slice(0, 3)).toEqual([400, 400, 400]);
  expect(statuses[3]).toBe(429);
});
