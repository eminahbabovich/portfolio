// The terminal window, without a framework: loaded on first open (see TerminalTrigger.astro).
// What each command does lives in commands.ts; this file only draws and wires the result.
import type { TerminalPayload } from "../../lib/terminal";
import { openChat, openMatch, runRace } from "../../lib/events";
import { setThemePreference } from "../../lib/theme";
import { complete, runCommand, type Effect, type Line } from "./commands";

// appendChild rather than append: the generated Workers types redeclare Element.append
// with HTMLRewriter's signature, which hides the DOM one in this project.
let dialog: HTMLDialogElement | undefined;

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

function download(href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = "";
  link.click();
}

function build({ data, ui }: TerminalPayload): HTMLDialogElement {
  const root = element(
    "dialog",
    "terminal m-auto flex h-[min(34rem,80dvh)] w-[calc(100%-2rem)] max-w-[44rem] flex-col overflow-hidden rounded-frame border border-line-strong bg-bg p-0 text-text backdrop:bg-bg/80 [&:not([open])]:hidden",
  );
  root.setAttribute("aria-label", ui.label);

  const header = element(
    "div",
    "flex items-center justify-between border-b border-line py-2 pr-2 pl-4",
  );
  header.appendChild(element("span", "font-mono text-13 text-muted", ui.label));
  const close = element(
    "button",
    "flex size-9 items-center justify-center rounded-button text-muted hover:text-text",
  );
  close.type = "button";
  close.setAttribute("aria-label", ui.close);
  close.innerHTML =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  close.addEventListener("click", () => root.close());
  header.appendChild(close);

  // role="log" announces new lines politely, so screen readers hear each answer.
  const output = element(
    "div",
    "terminal-font flex-1 overflow-y-auto px-4 py-3 text-15 leading-relaxed whitespace-pre-wrap",
  );
  output.setAttribute("role", "log");

  const form = element(
    "form",
    "terminal-font flex items-center gap-2 border-t border-line px-4 py-3",
  );
  const inputId = "terminal-input";
  const prompt = element("label", "shrink-0 text-muted", ui.prompt);
  prompt.htmlFor = inputId;
  const input = element(
    "input",
    "min-w-0 flex-1 rounded-pill bg-transparent px-1 py-1 text-17",
  );
  input.id = inputId;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("aria-label", ui.input);
  form.appendChild(prompt);
  form.appendChild(input);

  for (const part of [header, output, form]) root.appendChild(part);

  const print = (lines: Line[]) => {
    for (const line of lines) {
      const tone = { muted: "text-muted", error: "text-del" } as const;
      const row = element("div", line.tone ? tone[line.tone] : "");
      if (line.branch) row.style.color = `var(--color-branch-${line.branch})`;
      if (line.href) {
        const link = element(
          "a",
          "underline decoration-current underline-offset-4",
          line.text,
        );
        link.href = line.href;
        if (/^https?:/.test(line.href)) {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        row.appendChild(link);
      } else {
        row.textContent = line.text;
      }
      if (line.copy) {
        const value = line.copy;
        const copy = element(
          "button",
          "ml-3 rounded-button border border-line-strong px-2 text-13 font-semibold hover:border-text",
          data.contact.copyLabel,
        );
        copy.type = "button";
        // Printed in the log, not as a toast: the page behind the modal is inert.
        copy.addEventListener("click", () => {
          navigator.clipboard.writeText(value).then(
            () => print([{ text: ui.emailCopied }]),
            () => print([{ text: `${ui.copyBlocked} ${value}` }]),
          );
        });
        row.appendChild(copy);
      }
      output.appendChild(row);
    }
    output.scrollTop = output.scrollHeight;
  };

  const apply = (effect: Effect) => {
    switch (effect.type) {
      case "navigate":
        window.location.assign(effect.href);
        return;
      case "download":
        download(effect.href);
        return;
      case "theme": {
        const preference =
          effect.preference === "toggle"
            ? document.documentElement.dataset.theme === "dark"
              ? "light"
              : "dark"
            : effect.preference;
        setThemePreference(preference);
        print([{ text: ui.theme[preference] }]);
        return;
      }
      case "chat":
        root.close();
        openChat(effect.question);
        return;
      case "race":
        root.close();
        runRace(effect.href);
        return;
      case "match":
        root.close();
        openMatch(effect.href);
        return;
      case "clear":
        output.replaceChildren();
        return;
      case "exit":
        root.close();
        return;
    }
  };

  const history: string[] = [];
  let position = 0;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const command = input.value;
    input.value = "";
    if (command.trim()) {
      history.push(command);
      position = history.length;
    }
    print([{ text: `${ui.prompt} ${command}`, tone: "muted" }]);
    const result = runCommand(command, data);
    print(result.lines);
    if (result.effect) apply(result.effect);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (history.length === 0) return;
      event.preventDefault();
      position =
        event.key === "ArrowUp"
          ? Math.max(0, position - 1)
          : Math.min(history.length, position + 1);
      input.value = history[position] ?? "";
    } else if (event.key === "Tab" && !event.shiftKey) {
      // Tab completes here; Shift+Tab still moves focus out of the field.
      event.preventDefault();
      const completion = complete(input.value, data);
      input.value = completion.value;
      if (completion.options.length > 0) {
        print([{ text: completion.options.join("  "), tone: "muted" }]);
      }
    }
  });

  print([{ text: ui.greeting, tone: "muted" }]);
  document.body.appendChild(root);
  return root;
}

export function openTerminal(): void {
  if (!dialog) {
    const json = document.getElementById("terminal-data")?.textContent;
    if (!json) return;
    dialog = build(JSON.parse(json) as TerminalPayload);
  }
  if (dialog.open) return;
  // A modal dialog makes the page inert, closes on Esc and returns focus when it closes.
  dialog.showModal();
  dialog.querySelector("input")?.focus();
}
