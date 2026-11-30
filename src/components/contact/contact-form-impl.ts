// The contact form's behaviour, loaded on first use by contact-form.ts.
import {
  fieldErrors,
  type ContactErrorCode,
  type ContactField,
} from "../../lib/contact";

interface Strings {
  send: string;
  sending: string;
  sent: string;
  counter: string;
  max: number;
  network: string;
  errors: Record<ContactErrorCode, string>;
}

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

const TURNSTILE_SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const FIELDS: ContactField[] = ["name", "email", "message"];

let strings: Strings | undefined;
let prepared = false;
let sending = false;
let widget: Promise<{ api: TurnstileApi; id: string } | null> | undefined;
let pendingToken: ((token: string | null) => void) | undefined;

function readStrings(): Strings {
  strings ??= JSON.parse(
    document.getElementById("contact-strings")?.textContent ?? "{}",
  ) as Strings;
  return strings;
}

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () =>
      window.turnstile
        ? resolve(window.turnstile)
        : reject(new Error("no api"));
    script.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.appendChild(script);
  });
}

/** Render the invisible widget once; it produces a token only when executed. */
function prepareWidget(form: HTMLFormElement) {
  const siteKey = form.dataset.siteKey;
  const container = form.querySelector<HTMLElement>("[data-turnstile]");
  if (!siteKey || !container) return Promise.resolve(null);
  widget ??= loadTurnstile()
    .then((api) => {
      const id = api.render(container, {
        sitekey: siteKey,
        action: form.dataset.action ?? "contact",
        execution: "execute",
        callback: (token) => pendingToken?.(token),
        "error-callback": () => pendingToken?.(null),
        "expired-callback": () => pendingToken?.(null),
      });
      return { api, id };
    })
    .catch((error: unknown) => {
      console.error(error);
      widget = undefined;
      return null;
    });
  return widget;
}

/** A fresh single-use token, "" when the site has no Turnstile key, null on failure. */
async function getToken(form: HTMLFormElement): Promise<string | null> {
  if (!form.dataset.siteKey) return "";
  const ready = await prepareWidget(form);
  if (!ready) return null;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 15_000);
    pendingToken = (token) => {
      clearTimeout(timer);
      pendingToken = undefined;
      resolve(token);
    };
    ready.api.execute(ready.id);
  });
}

function control(form: HTMLFormElement, name: ContactField) {
  return form.elements.namedItem(name) as
    HTMLInputElement | HTMLTextAreaElement;
}

function setFieldError(
  form: HTMLFormElement,
  name: ContactField,
  code: ContactErrorCode | undefined,
) {
  const input = control(form, name);
  const message = document.getElementById(`contact-${name}-error`);
  if (code) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
  if (message) {
    message.textContent = code ? readStrings().errors[code] : "";
    message.hidden = !code;
  }
}

function showFieldErrors(
  form: HTMLFormElement,
  errors: Partial<Record<ContactField, ContactErrorCode>>,
) {
  for (const name of FIELDS) setFieldError(form, name, errors[name]);
}

function setStatus(
  form: HTMLFormElement,
  text: string,
  tone: "error" | "success" | "",
) {
  const status = form.querySelector<HTMLElement>("[data-status]");
  if (!status) return;
  status.textContent = text;
  status.classList.toggle("text-error", tone === "error");
  status.classList.toggle("text-success", tone === "success");
}

function setSending(form: HTMLFormElement, on: boolean) {
  sending = on;
  const button = form.querySelector<HTMLButtonElement>("[data-submit]");
  if (!button) return;
  button.textContent = on ? readStrings().sending : readStrings().send;
  // aria-disabled keeps the button focusable, so focus is not lost while sending.
  button.setAttribute("aria-disabled", String(on));
}

function updateCounter(form: HTMLFormElement) {
  const counter = form.querySelector<HTMLElement>("[data-counter]");
  const { counter: template, max } = readStrings();
  if (!counter) return;
  counter.textContent = template
    .replace("{count}", String(control(form, "message").value.length))
    .replace("{max}", String(max));
}

function values(form: HTMLFormElement) {
  return {
    name: control(form, "name").value,
    email: control(form, "email").value,
    message: control(form, "message").value,
  };
}

export function prepare(form: HTMLFormElement): void {
  if (prepared) return;
  prepared = true;
  const message = control(form, "message");
  message.addEventListener("input", () => updateCounter(form));
  updateCounter(form);
  // Once a field was marked wrong, clear the mark as soon as it is fixed.
  for (const name of FIELDS) {
    control(form, name).addEventListener("input", (event) => {
      const input = event.currentTarget as HTMLInputElement;
      if (input.getAttribute("aria-invalid") !== "true") return;
      if (!fieldErrors(values(form))[name])
        setFieldError(form, name, undefined);
    });
  }
  void prepareWidget(form);
}

export async function submit(form: HTMLFormElement): Promise<void> {
  prepare(form);
  if (sending) return;
  const text = readStrings();
  setStatus(form, "", "");

  const errors = fieldErrors(values(form));
  showFieldErrors(form, errors);
  const firstInvalid = FIELDS.find((name) => errors[name]);
  if (firstInvalid) {
    control(form, firstInvalid).focus();
    return;
  }

  setSending(form, true);
  try {
    const token = await getToken(form);
    if (token === null) {
      setStatus(form, text.errors.turnstile_failed, "error");
      return;
    }
    const honeypot = form.elements.namedItem(
      "website",
    ) as HTMLInputElement | null;
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...values(form),
        website: honeypot?.value ?? "",
        token,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: ContactErrorCode;
      fields?: Partial<Record<ContactField, ContactErrorCode>>;
    };

    if (response.ok && body.ok) {
      form.reset();
      updateCounter(form);
      showFieldErrors(form, {});
      setStatus(form, text.sent, "success");
      return;
    }
    if (body.fields) {
      showFieldErrors(form, body.fields);
      const first = FIELDS.find((name) => body.fields?.[name]);
      if (first) control(form, first).focus();
    }
    setStatus(
      form,
      text.errors[body.code ?? "send_failed"] ?? text.errors.send_failed,
      "error",
    );
  } catch {
    setStatus(form, text.network, "error");
  } finally {
    setSending(form, false);
    // A token is single use: get the widget ready for the next attempt.
    void widget?.then((ready) => ready?.api.reset(ready.id));
  }
}
