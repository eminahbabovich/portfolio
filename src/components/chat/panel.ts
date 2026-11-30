// The assistant's panel, without a framework: loaded on first open by trigger.ts.
// A side panel on wide screens, a bottom sheet on phones. Answers stream in as plain text
// and are drawn from parsed Markdown, so nothing the model writes becomes HTML.
import type { ChatData } from "../../lib/ai/chat-data";
import { HISTORY_MESSAGES } from "../../lib/ai/config";
import { parseMarkdown, type Inline } from "../../lib/ai/markdown";
import {
  invisibleTurnstile,
  type InvisibleTurnstile,
} from "../../lib/turnstile-client";
import { showToast } from "../ui/toast";

interface Turn {
  role: "user" | "assistant";
  content: string;
}

interface Panel {
  dialog: HTMLDialogElement;
  log: HTMLElement;
  intro: HTMLElement;
  input: HTMLInputElement;
  button: HTMLButtonElement;
  turnstile: InvisibleTurnstile | undefined;
}

// Fallback codes all mean "no answer today"; the panel then offers the email.
const FALLBACK_CODES = new Set([
  "daily_limit",
  "model_error",
  "not_configured",
]);
// The conversation survives page changes within the tab, never beyond it.
const STORAGE_KEY = "chat";

let data: ChatData | undefined;
let panel: Panel | undefined;
let history: Turn[] = [];
let session = "";
let busy = false;

function readData(): ChatData {
  data ??= JSON.parse(
    document.getElementById("chat-data")?.textContent ?? "{}",
  ) as ChatData;
  return data;
}

function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as {
      history?: Turn[];
      session?: string;
    } | null;
    if (Array.isArray(saved?.history)) {
      history = saved.history.filter(
        (turn) =>
          (turn.role === "user" || turn.role === "assistant") &&
          typeof turn.content === "string",
      );
    }
    if (typeof saved?.session === "string") session = saved.session;
  } catch {
    // Storage blocked or corrupt: start fresh.
  }
}

function save() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ history, session }));
  } catch {
    // Private mode or storage blocked: the conversation lives until reload.
  }
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const LINK =
  "underline decoration-line underline-offset-4 hover:decoration-text";

function inline(parent: HTMLElement, parts: Inline[]) {
  for (const part of parts) {
    if (part.type === "text") {
      parent.appendChild(document.createTextNode(part.text));
    } else if (part.type === "bold") {
      parent.appendChild(element("strong", "font-semibold", part.text));
    } else {
      const link = element("a", LINK, part.text);
      link.href = part.href;
      if (part.href.startsWith("https://")) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      parent.appendChild(link);
    }
  }
}

/** Draws an answer from its Markdown; called again as more text streams in. */
function drawAnswer(target: HTMLElement, markdown: string) {
  target.replaceChildren();
  for (const block of parseMarkdown(markdown)) {
    if (block.type === "paragraph") {
      const p = element("p", "");
      inline(p, block.content);
      target.appendChild(p);
    } else {
      const list = element(
        block.ordered ? "ol" : "ul",
        block.ordered ? "list-decimal pl-5" : "list-disc pl-5",
      );
      for (const item of block.items) {
        const li = element("li", "");
        inline(li, item);
        list.appendChild(li);
      }
      target.appendChild(list);
    }
  }
}

function messageRow(role: Turn["role"]) {
  const { strings } = readData();
  const row = element(
    "div",
    // The visitor's question reads like a command line, the answer as plain prose.
    role === "user"
      ? "flex gap-2 font-mono text-15 text-text"
      : "max-w-full text-body",
  );
  row.appendChild(
    element(
      "span",
      "sr-only",
      `${role === "user" ? strings.you : strings.assistant}: `,
    ),
  );
  if (role === "user") {
    const prompt = element("span", "text-muted", "$");
    prompt.setAttribute("aria-hidden", "true");
    row.appendChild(prompt);
  }
  const body = element("div", "grid min-w-0 gap-2 break-words");
  row.appendChild(body);
  return { row, body };
}

function showTurn(turn: Turn) {
  if (!panel) return;
  const { row, body } = messageRow(turn.role);
  if (turn.role === "user") body.textContent = turn.content;
  else drawAnswer(body, turn.content);
  panel.log.appendChild(row);
}

function showError(message: string, offerEmail: boolean) {
  if (!panel) return;
  const { email, strings } = readData();
  const box = element("div", "grid gap-2 text-error");
  box.appendChild(element("p", "", message));
  if (offerEmail) {
    const actions = element(
      "div",
      "flex flex-wrap items-center gap-x-4 gap-y-2 text-text",
    );
    const mail = element("a", `font-semibold ${LINK}`, email);
    mail.href = `mailto:${email}`;
    const copy = element(
      "button",
      "min-h-11 rounded-button border border-line-strong px-4 text-15 font-semibold hover:border-text",
      strings.copyEmail,
    );
    copy.type = "button";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(email);
        showToast(strings.emailCopied);
      } catch {
        showToast(`${strings.copyBlocked} ${email}`, 6000);
      }
    });
    actions.appendChild(mail);
    actions.appendChild(copy);
    box.appendChild(actions);
  }
  panel.log.appendChild(box);
}

function scrollToEnd() {
  if (panel) panel.log.scrollTop = panel.log.scrollHeight;
}

function setBusy(on: boolean) {
  busy = on;
  if (!panel) return;
  panel.log.setAttribute("aria-busy", String(on));
  // aria-disabled keeps the button focusable while an answer streams in.
  panel.button.setAttribute("aria-disabled", String(on));
}

function build(): Panel {
  const { strings, suggestions, maxChars, siteKey, action } = readData();

  const dialog = element(
    "dialog",
    "chat m-0 mt-auto flex h-[min(85dvh,40rem)] max-h-none w-full max-w-none flex-col overflow-hidden rounded-t-frame border border-line-strong bg-surface p-0 text-text backdrop:bg-bg/80 md:mt-0 md:ml-auto md:h-dvh md:w-[28rem] md:rounded-t-none md:rounded-l-frame [&:not([open])]:hidden",
  );
  dialog.setAttribute("aria-labelledby", "chat-title");
  // A click on the backdrop lands on the dialog itself.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  const header = element(
    "div",
    "flex items-center justify-between gap-4 border-b border-line py-2 pr-2 pl-5",
  );
  const title = element("h2", "text-17 font-bold wdth-112", strings.title);
  title.id = "chat-title";
  const close = element(
    "button",
    "flex size-11 items-center justify-center rounded-button text-muted hover:text-text",
  );
  close.type = "button";
  close.setAttribute("aria-label", strings.close);
  close.innerHTML =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", () => dialog.close());
  header.appendChild(title);
  header.appendChild(close);

  // role="log" is polite; aria-busy holds the announcement until an answer is complete.
  const log = element(
    "div",
    "flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 text-15 leading-relaxed",
  );
  log.setAttribute("role", "log");
  log.setAttribute("aria-busy", "false");

  const intro = element("div", "grid gap-3");
  intro.appendChild(element("p", "text-muted", strings.hint));
  const list = element("ul", "flex flex-wrap gap-2");
  for (const suggestion of suggestions) {
    const li = element("li", "");
    const button = element(
      "button",
      "rounded-pill border border-line px-2 py-1 text-left font-mono text-13 text-body hover:border-line-strong hover:text-text",
      suggestion,
    );
    button.type = "button";
    button.addEventListener("click", () => void send(suggestion));
    li.appendChild(button);
    list.appendChild(li);
  }
  intro.appendChild(list);
  log.appendChild(intro);

  const form = element(
    "form",
    "grid gap-2 border-t border-line px-5 pt-3 pb-4",
  );
  const label = element("label", "sr-only", strings.inputLabel);
  label.htmlFor = "chat-input";
  const row = element("div", "flex gap-2");
  const input = element(
    "input",
    "min-h-11 min-w-0 flex-1 rounded-button border border-line-strong bg-bg px-3 font-mono text-15",
  );
  input.id = "chat-input";
  input.type = "text";
  input.maxLength = maxChars;
  input.placeholder = strings.placeholder;
  input.autocomplete = "off";
  const button = element(
    "button",
    "min-h-11 rounded-button border border-text bg-text px-5 text-15 font-semibold text-bg hover:border-body hover:bg-body aria-disabled:opacity-70",
    strings.send,
  );
  button.type = "submit";
  row.appendChild(input);
  row.appendChild(button);
  form.appendChild(label);
  form.appendChild(row);
  form.appendChild(element("p", "text-13 text-muted", strings.disclaimer));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const question = input.value;
    if (busy || question.trim() === "") return;
    input.value = "";
    void send(question);
  });

  const widget = element("div", "");
  dialog.appendChild(header);
  dialog.appendChild(log);
  dialog.appendChild(form);
  dialog.appendChild(widget);
  document.body.appendChild(dialog);

  return {
    dialog,
    log,
    intro,
    input,
    button,
    turnstile: siteKey
      ? invisibleTurnstile(widget, siteKey, action)
      : undefined,
  };
}

async function post(question: Turn, token: string): Promise<Response> {
  const { locale } = readData();
  return fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      locale,
      // The server keeps only the last few anyway; send no more than it reads.
      messages: [...history, question].slice(-HISTORY_MESSAGES),
      token,
      session,
    }),
  });
}

async function send(rawQuestion: string): Promise<void> {
  if (!panel || busy) return;
  const content = rawQuestion.trim().slice(0, readData().maxChars);
  if (content === "") return;
  const { strings } = readData();
  const question: Turn = { role: "user", content };

  setBusy(true);
  panel.intro.hidden = true;
  showTurn(question);
  const writing = element("p", "text-13 text-muted", strings.writing);
  panel.log.appendChild(writing);
  scrollToEnd();

  try {
    let response: Response | undefined;
    // A saved session goes first; when it has expired, Turnstile gets one retry.
    if (session) {
      response = await post(question, "");
      if (response.status === 403) {
        session = "";
        response = undefined;
      }
    }
    if (!response) {
      const token = panel.turnstile ? await panel.turnstile.token() : "";
      if (token === null) {
        writing.remove();
        showError(strings.turnstileFailed, false);
        return;
      }
      response = await post(question, token);
    }

    if (!response.ok || !response.body) {
      const body = (await response.json().catch(() => ({}))) as {
        code?: string;
        message?: string;
      };
      writing.remove();
      showError(
        body.message ?? strings.fallback,
        !body.code || FALLBACK_CODES.has(body.code),
      );
      return;
    }

    session = response.headers.get("x-chat-session") ?? session;
    const { row, body } = messageRow("assistant");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let answer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      answer += decoder.decode(value, { stream: true });
      if (writing.isConnected && answer.trim() !== "") {
        writing.replaceWith(row);
      }
      drawAnswer(body, answer);
      scrollToEnd();
    }
    answer += decoder.decode();
    if (answer.trim() === "") {
      writing.remove();
      showError(strings.fallback, true);
      return;
    }
    if (writing.isConnected) writing.replaceWith(row);
    drawAnswer(body, answer);
    history.push(question, { role: "assistant", content: answer });
    save();
  } catch {
    writing.remove();
    showError(strings.network, false);
  } finally {
    setBusy(false);
    scrollToEnd();
    panel.input.focus();
  }
}

/** Opens the panel; with a question, asks it right away. */
export function openChat(question?: string): void {
  if (!panel) {
    restore();
    panel = build();
    if (history.length > 0) {
      panel.intro.hidden = true;
      for (const turn of history) showTurn(turn);
    }
  }
  if (!panel.dialog.open) panel.dialog.showModal();
  panel.turnstile?.prepare();
  scrollToEnd();
  if (question?.trim()) void send(question);
  else panel.input.focus();
}
