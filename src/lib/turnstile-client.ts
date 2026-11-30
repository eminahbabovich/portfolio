// Invisible Turnstile in the browser, shared by the contact form and the chat panel.
// The script loads on first use; each widget produces a fresh single-use token on demand.

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      execution: "execute";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
    },
  ): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TIMEOUT_MS = 15_000;

let script: Promise<TurnstileApi> | undefined;

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () =>
      window.turnstile
        ? resolve(window.turnstile)
        : reject(new Error("Turnstile loaded without its API"));
    tag.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.appendChild(tag);
  }).catch((error: unknown) => {
    script = undefined;
    throw error;
  });
  return script;
}

export interface InvisibleTurnstile {
  /** Load the script and render the widget ahead of time. */
  prepare(): void;
  /** A fresh token, or null when Turnstile failed or timed out. */
  token(): Promise<string | null>;
}

export function invisibleTurnstile(
  container: HTMLElement,
  siteKey: string,
  action: string,
): InvisibleTurnstile {
  let widget: Promise<{ api: TurnstileApi; id: string } | null> | undefined;
  let pending: ((token: string | null) => void) | undefined;
  const settle = (token: string | null) => pending?.(token);

  const ready = () =>
    (widget ??= loadScript()
      .then((api) => ({
        api,
        id: api.render(container, {
          sitekey: siteKey,
          action,
          execution: "execute",
          callback: settle,
          "error-callback": () => settle(null),
          "expired-callback": () => settle(null),
        }),
      }))
      .catch((error: unknown) => {
        console.error(error);
        widget = undefined;
        return null;
      }));

  return {
    prepare: () => void ready(),
    async token() {
      const current = await ready();
      if (!current) return null;
      const token = await new Promise<string | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), TIMEOUT_MS);
        pending = (value) => {
          clearTimeout(timer);
          pending = undefined;
          resolve(value);
        };
        current.api.execute(current.id);
      });
      // Tokens are single use: get the widget ready for the next one.
      current.api.reset(current.id);
      return token;
    },
  };
}
