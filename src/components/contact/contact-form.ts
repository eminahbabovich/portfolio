import type * as FormModule from "./contact-form-impl";

/**
 * Wires the contact form. Validation (Zod) and the Turnstile script load when someone
 * starts on the form, so the page itself carries none of it.
 */
export function initContactForm(): void {
  const form = document.querySelector<HTMLFormElement>("[data-contact-form]");
  if (!form) return;
  let module: Promise<typeof FormModule> | undefined;
  const load = () => (module ??= import("./contact-form-impl"));

  form.addEventListener(
    "focusin",
    () => void load().then((impl) => impl.prepare(form)),
    { once: true },
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void load().then((impl) => impl.submit(form));
  });
}
