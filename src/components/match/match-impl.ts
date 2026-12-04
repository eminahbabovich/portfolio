// The job ad comparison's behaviour, loaded on first use by match.ts. The server decides
// every status and resolves every link; this file only sends the ad and draws the diff.
import type { MatchErrorCode } from "../../lib/match/handle";
import type { MatchResult, MatchedRequirement } from "../../lib/match/rules";
import type { MatchStatus } from "../../lib/match/schema";
import {
  invisibleTurnstile,
  type InvisibleTurnstile,
} from "../../lib/turnstile-client";
import type { MatchStrings } from "./strings";

type MatchResponse =
  | ({ ok: true } & MatchResult)
  | { ok: false; code: MatchErrorCode; message: string };

const SIGN: Record<MatchStatus, string> = {
  meets: "+",
  partly: "~",
  not_yet: "-",
};

/** Errors after which emailing the ad is the way forward. */
const EMAIL_INSTEAD = new Set<MatchErrorCode>([
  "daily_limit",
  "model_error",
  "not_configured",
]);

let strings: MatchStrings | undefined;
let turnstile: InvisibleTurnstile | undefined;
let busy = false;

function readStrings(): MatchStrings {
  strings ??= JSON.parse(
    document.getElementById("match-strings")?.textContent ?? "{}",
  ) as MatchStrings;
  return strings;
}

function parts(form: HTMLFormElement) {
  const section = form.closest("section");
  const get = <T extends HTMLElement>(selector: string) =>
    (section ?? form).querySelector<T>(selector);
  return {
    input: form.querySelector<HTMLTextAreaElement>("textarea"),
    count: get("[data-match-count]"),
    submit: get<HTMLButtonElement>("[data-match-submit]"),
    error: get("[data-match-error]"),
    email: get("[data-match-email]"),
    status: get("[data-match-status]"),
    output: get("[data-match-output]"),
  };
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

export function updateCount(form: HTMLFormElement): void {
  const s = readStrings();
  const { input, count } = parts(form);
  if (!input || !count) return;
  const length = input.value.trim().length;
  count.textContent = fill(s.count, { count: length, max: s.max });
  count.classList.toggle("text-error", length > s.max);
}

function widgetFor(form: HTMLFormElement): InvisibleTurnstile | undefined {
  const siteKey = form.dataset.siteKey;
  const container = form.querySelector<HTMLElement>("[data-turnstile]");
  if (!siteKey || !container) return undefined;
  turnstile ??= invisibleTurnstile(
    container,
    siteKey,
    form.dataset.action ?? "match",
  );
  return turnstile;
}

export function prepare(form: HTMLFormElement): void {
  widgetFor(form)?.prepare();
}

function showError(
  form: HTMLFormElement,
  message: string,
  emailInstead = false,
): void {
  const { error, email, input } = parts(form);
  if (error) {
    error.textContent = message;
    error.hidden = false;
  }
  if (email) email.hidden = !emailInstead;
  if (input && !emailInstead) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-errormessage", "match-error");
  }
}

function clearError(form: HTMLFormElement): void {
  const { error, email, input } = parts(form);
  if (error) {
    error.textContent = "";
    error.hidden = true;
  }
  if (email) email.hidden = true;
  input?.removeAttribute("aria-invalid");
  input?.removeAttribute("aria-errormessage");
}

function countsLine(s: MatchStrings, counts: MatchResult["counts"]): string[] {
  return [
    fill(s.met, { n: counts.met }),
    fill(s.partly, { n: counts.partly }),
    fill(s.notYet, { n: counts.notYet }),
  ];
}

function row(s: MatchStrings, requirement: MatchedRequirement): HTMLLIElement {
  const item = element("li", "match-row");
  item.dataset.status = requirement.status;
  const sign = element(
    "span",
    "match-sign font-mono",
    SIGN[requirement.status],
  );
  sign.setAttribute("aria-hidden", "true");
  const body = element("div", "min-w-0");

  const text = element("p", "match-text text-text");
  text.appendChild(
    element("span", "sr-only", `${s.status[requirement.status]} `),
  );
  text.appendChild(document.createTextNode(requirement.text));
  if (requirement.kind === "nice") {
    text.appendChild(
      element("span", "match-nice font-mono text-12 text-muted", s.nice),
    );
  }
  body.appendChild(text);

  if (requirement.evidence.length > 0) {
    const proof = element("p", "match-proof text-15");
    proof.appendChild(element("span", "sr-only", `${s.evidence} `));
    requirement.evidence.forEach((evidence, index) => {
      if (index > 0) proof.appendChild(document.createTextNode(", "));
      const link = element("a", "match-link", evidence.label);
      link.href = evidence.href;
      if (evidence.branch) {
        link.style.setProperty(
          "--link",
          `var(--color-branch-${evidence.branch})`,
        );
      }
      proof.appendChild(link);
    });
    body.appendChild(proof);
  }
  if (requirement.note) {
    body.appendChild(element("p", "text-15 text-muted", requirement.note));
  }
  item.appendChild(sign);
  item.appendChild(body);
  return item;
}

function render(form: HTMLFormElement, result: MatchResult): void {
  const s = readStrings();
  const { output, status } = parts(form);
  if (!output) return;

  const block = element("div", "match-result");
  block.appendChild(element("p", "font-mono text-13 text-muted", s.diff));
  const heading = element(
    "h3",
    "mt-2 text-22 font-semibold text-text",
    result.role,
  );
  heading.tabIndex = -1;
  heading.setAttribute("aria-label", fill(s.result, { role: result.role }));
  block.appendChild(heading);

  const counts = element(
    "p",
    "mt-3 flex flex-wrap gap-x-4 font-mono text-13 text-text",
  );
  for (const part of countsLine(s, result.counts)) {
    counts.appendChild(element("span", "", part));
  }
  block.appendChild(counts);

  const list = element("ul", "match-diff mt-4");
  for (const requirement of result.requirements) {
    list.appendChild(row(s, requirement));
  }
  block.appendChild(list);

  block.appendChild(element("p", "mt-6 text-body", result.summary));

  const actions = element("div", "mt-6 flex flex-wrap gap-3");
  const mail = element(
    "a",
    "inline-flex min-h-11 items-center rounded-button border border-text bg-text px-5 text-15 font-semibold text-bg hover:border-body hover:bg-body",
    s.email,
  );
  mail.href = `mailto:${s.emailAddress}?subject=${encodeURIComponent(
    fill(s.emailSubject, { role: result.role }),
  )}`;
  const download = element(
    "a",
    "inline-flex min-h-11 items-center rounded-button border border-line-strong px-5 text-15 font-semibold text-text hover:border-text",
    s.cv,
  );
  download.href = s.cvHref;
  download.setAttribute("download", "");
  actions.appendChild(mail);
  actions.appendChild(download);
  block.appendChild(actions);

  output.replaceChildren(block);
  if (status) {
    status.textContent = `${s.ready} ${countsLine(s, result.counts).join(", ")}.`;
  }
  heading.focus();
}

function showComparing(form: HTMLFormElement): void {
  const s = readStrings();
  const { output } = parts(form);
  if (!output) return;
  const line = element("p", "match-comparing font-mono text-15 text-muted");
  line.appendChild(document.createTextNode(`${s.comparing}…`));
  const cursor = element("span", "match-cursor");
  cursor.setAttribute("aria-hidden", "true");
  line.appendChild(cursor);
  output.replaceChildren(line);
}

export async function submit(form: HTMLFormElement): Promise<void> {
  if (busy) return;
  const s = readStrings();
  const { input, submit: button, output } = parts(form);
  if (!input) return;
  clearError(form);

  const jobText = input.value.trim();
  if (jobText.length < s.min) {
    showError(form, s.errors.too_short);
    input.focus();
    return;
  }
  if (jobText.length > s.max) {
    showError(form, s.errors.too_long);
    input.focus();
    return;
  }

  busy = true;
  if (button) button.disabled = true;
  showComparing(form);
  try {
    const widget = widgetFor(form);
    const turnstileToken = widget ? await widget.token() : "";
    if (widget && !turnstileToken) {
      output?.replaceChildren();
      showError(form, s.errors.turnstile_failed);
      return;
    }
    let response: Response;
    try {
      response = await fetch("/api/match", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jobText,
          locale: form.dataset.locale ?? "en",
          turnstileToken,
        }),
      });
    } catch {
      output?.replaceChildren();
      showError(form, s.errors.network);
      return;
    }
    let body: MatchResponse;
    try {
      body = (await response.json()) as MatchResponse;
    } catch {
      output?.replaceChildren();
      showError(form, s.errors.network);
      return;
    }
    if (!body.ok) {
      output?.replaceChildren();
      showError(form, body.message, EMAIL_INSTEAD.has(body.code));
      return;
    }
    render(form, body);
  } finally {
    busy = false;
    if (button) button.disabled = false;
  }
}
