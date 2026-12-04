// Wires the job ad comparison on the home page. Only the event hooks run on load; the
// counter, Turnstile and the result rendering load on first use (match-impl.ts).
import { OPEN_MATCH_EVENT } from "../../lib/events";
import type * as MatchModule from "./match-impl";

export function initMatch(): void {
  const form = document.querySelector<HTMLFormElement>("[data-match-form]");
  const input = form?.querySelector<HTMLTextAreaElement>("textarea");
  if (!form || !input) return;

  let module: Promise<typeof MatchModule> | undefined;
  const load = () => (module ??= import("./match-impl"));

  input.addEventListener("input", () => {
    void load().then((impl) => impl.updateCount(form));
  });
  form.addEventListener(
    "focusin",
    () => void load().then((impl) => impl.prepare(form)),
    { once: true },
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void load().then((impl) => impl.submit(form));
  });

  // The palette and terminal ask for the comparison; on this page it is right here.
  document.addEventListener(OPEN_MATCH_EVENT, (event) => {
    event.preventDefault();
    document.getElementById("match")?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    input.focus({ preventScroll: true });
  });
}
