// The contact form's behaviour, loaded on first use by contact-form.ts.
import {
  fieldErrors,
  type ContactErrorCode,
  type ContactField,
} from "../../lib/contact";
import {
  invisibleTurnstile,
  type InvisibleTurnstile,
} from "../../lib/turnstile-client";

interface Strings {
  send: string;
  sending: string;
  sent: string;
  counter: string;
  max: number;
  network: string;
  errors: Record<ContactErrorCode, string>;
}

const FIELDS: ContactField[] = ["name", "email", "message"];

let strings: Strings | undefined;
let prepared = false;
let sending = false;
let turnstile: InvisibleTurnstile | undefined;

function readStrings(): Strings {
  strings ??= JSON.parse(
    document.getElementById("contact-strings")?.textContent ?? "{}",
  ) as Strings;
  return strings;
}

/** The form's invisible widget, or undefined when the site has no Turnstile key. */
function widgetFor(form: HTMLFormElement): InvisibleTurnstile | undefined {
  const siteKey = form.dataset.siteKey;
  const container = form.querySelector<HTMLElement>("[data-turnstile]");
  if (!siteKey || !container) return undefined;
  turnstile ??= invisibleTurnstile(
    container,
    siteKey,
    form.dataset.action ?? "contact",
  );
  return turnstile;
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
  widgetFor(form)?.prepare();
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
    const widget = widgetFor(form);
    const token = widget ? await widget.token() : "";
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
  }
}
