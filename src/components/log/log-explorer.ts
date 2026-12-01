/**
 * The history explorer on /log/<slug>/: loads the repo's commits once, then filters,
 * lays out and draws them in the browser. Rows have a fixed height, so the graph is
 * computed from row numbers and never measures the page.
 */
import type { Locale } from "../../i18n/ui";
import { intlLocale } from "../../i18n/intl";
import { formatDateRange, formatDay, formatDayShort } from "../../i18n/utils";
import {
  countByDay,
  dayOf,
  emptyFilter,
  gitCommand,
  isFiltered,
  matchesFilter,
  TIME_ZONE,
  type LogFilter,
} from "../../lib/log/filter";
import {
  layoutGraph,
  simplifyGraph,
  topoOrder,
  type GraphLayout,
} from "../../lib/log/graph";
import type { LogFile, LogFiles } from "../../lib/log/files";
import type { LogCommit, LogResult } from "../../lib/log/github";
import { showToast } from "../ui/toast";

interface LogText {
  locale: Locale;
  slug: string;
  areas: string[];
  github: string;
  mainBranch: boolean;
  commitLabel: string;
  mergeLabel: string;
  parentLabel: string;
  strings: Record<string, string>;
}

// Graph geometry in px at a 16px root; the SVG and the rows are sized in rem from these.
const ROW = 36;
const LANE = 14;
const PAD = 10;
const x = (column: number) => PAD + column * LANE;
const y = (row: number) => row * ROW + ROW / 2;
const rem = (px: number) => `${px / 16}rem`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    node.setAttribute(name, value);
  }
  // appendChild, not append: the Workers types redefine Element.append.
  for (const child of children) {
    node.appendChild(
      typeof child === "string" ? document.createTextNode(child) : child,
    );
  }
  return node;
}

/** The message with every match of the search wrapped in <mark>. */
function highlight(message: string, grep: string): (Node | string)[] {
  const needle = grep.trim().toLowerCase();
  if (!needle) return [message];
  const parts: (Node | string)[] = [];
  const lower = message.toLowerCase();
  let from = 0;
  for (
    let at = lower.indexOf(needle);
    at !== -1;
    at = lower.indexOf(needle, from)
  ) {
    if (at > from) parts.push(message.slice(from, at));
    parts.push(el("mark", {}, message.slice(at, at + needle.length)));
    from = at + needle.length;
  }
  if (from < message.length) parts.push(message.slice(from));
  return parts;
}

/** A file path that may wrap after each slash, never inside a name. */
function breakablePath(path: string): (Node | string)[] {
  return path
    .split("/")
    .flatMap((part, index, parts) =>
      index < parts.length - 1
        ? [`${part}/`, document.createElement("wbr")]
        : [part],
    );
}

const statusLetter: Record<LogFile["status"], string> = {
  added: "A",
  removed: "D",
  modified: "M",
  renamed: "R",
  copied: "C",
  changed: "T",
  unchanged: "U",
};

const statusWord: Record<LogFile["status"], string> = {
  added: "log.status.added",
  removed: "log.status.removed",
  modified: "log.status.modified",
  renamed: "log.status.renamed",
  copied: "log.status.renamed",
  changed: "log.status.modified",
  unchanged: "log.status.modified",
};

export function initLogExplorer(): void {
  const root = document.querySelector<HTMLElement>("[data-log]");
  const textEl = root?.querySelector("[data-log-text]");
  if (!root || !textEl?.textContent) return;
  const text = JSON.parse(textEl.textContent) as LogText;
  const s = (key: string) => text.strings[key] ?? "";
  const { locale } = text;

  const q = <T extends Element>(selector: string): T => {
    const found = root.querySelector<T>(selector);
    if (!found) throw new Error(`Log explorer: missing ${selector}`);
    return found;
  };
  const ui = q<HTMLElement>("[data-log-ui]");
  const activity = q<HTMLElement>("[data-log-activity]");
  const form = q<HTMLFormElement>("[data-log-form]");
  const grep = q<HTMLInputElement>("[data-log-grep]");
  const areaButtons = [
    ...root.querySelectorAll<HTMLButtonElement>("[data-area]"),
  ];
  const commandEl = q<HTMLElement>("[data-log-command]");
  const copy = q<HTMLButtonElement>("[data-log-copy]");
  const countEl = q<HTMLElement>("[data-log-count]");
  const clear = q<HTMLButtonElement>("[data-log-clear]");
  const state = q<HTMLElement>("[data-log-state]");
  const rowsWrap = q<HTMLElement>("[data-log-rows-wrap]");
  const svg = q<SVGSVGElement>("[data-log-graph]");
  const list = q<HTMLOListElement>("[data-log-rows]");
  const panel = q<HTMLElement>("[data-log-panel]");
  const panelBody = q<HTMLElement>("[data-log-panel-body]");
  const close = q<HTMLButtonElement>("[data-log-close]");
  const summary = document.querySelector<HTMLElement>("[data-log-summary]");
  const narrow = matchMedia("(max-width: 63.99rem)");

  const number = new Intl.NumberFormat(intlLocale(locale));
  const plural = new Intl.PluralRules(intlLocale(locale));
  const counted = (prefix: string, count: number) => {
    const form = plural.select(count);
    const key = form === "one" || form === "few" ? form : "other";
    return s(`${prefix}.${key}`).replace("{count}", number.format(count));
  };
  const commits = (count: number) => counted("history.commits", count);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  let all: LogCommit[] = [];
  let total = 0;
  let byOid = new Map<string, LogCommit>();
  let visible: LogCommit[] = [];
  let filter: LogFilter = { ...emptyFilter };
  let selected: string | null = null;
  const files = new Map<string, Promise<LogFiles>>();

  // Loading and failure ----------------------------------------------------------

  const showState = (...children: (Node | string)[]) => {
    state.replaceChildren(...children);
    state.hidden = false;
    rowsWrap.hidden = true;
  };

  async function load() {
    showState(el("p", { class: "text-body" }, s("log.loading")));
    try {
      const response = await fetch(`/api/log/${text.slug}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as LogResult;
      if (!Array.isArray(body.log?.commits)) throw new Error("No commits");
      start(body.log.commits, body.log.total);
    } catch {
      // The filters do nothing without commits.
      ui.hidden = true;
      const retry = el(
        "button",
        { type: "button", class: "log-link font-semibold" },
        s("log.retry"),
      );
      retry.addEventListener("click", () => void load());
      showState(
        el("p", { class: "max-w-text text-body" }, s("log.failed")),
        el(
          "p",
          { class: "mt-3 flex flex-wrap gap-5 text-15" },
          retry,
          el(
            "a",
            {
              href: `${text.github}/commits`,
              class: "log-link font-semibold",
            },
            s("log.openGithub"),
          ),
        ),
      );
    }
  }

  function start(commitsFromApi: LogCommit[], count: number) {
    all = topoOrder(commitsFromApi);
    total = Math.max(count, all.length);
    byOid = new Map(all.map((commit) => [commit.oid, commit]));
    ui.hidden = false;

    const days = countByDay(all);
    const first = days[0]?.day;
    const last = days.at(-1)?.day;
    if (summary && first && last) {
      summary.textContent = `${commits(total)} · ${formatDateRange(
        locale,
        new Date(`${first}T12:00:00Z`),
        new Date(`${last}T12:00:00Z`),
      )}`;
    }
    renderActivity(days);
    // On a narrow screen the strip scrolls; start at the newest day, like the list.
    const scroller = activity.querySelector(".log-bars-scroll");
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
    render();

    const wanted = location.hash.slice(1).toLowerCase();
    if (/^[0-9a-f]{7,40}$/.test(wanted)) {
      const commit = all.find((item) => item.oid.startsWith(wanted));
      if (commit) {
        select(commit.oid, { open: true, focus: false });
        rowOf(commit.oid)?.scrollIntoView({ block: "center" });
      }
    }
  }

  // Activity strip ---------------------------------------------------------------

  function renderActivity(days: ReturnType<typeof countByDay>) {
    const max = Math.max(1, ...days.map((day) => day.count));
    const first = days[0]?.day;
    const last = days.at(-1)?.day;
    const range =
      first && last
        ? `${formatDayShort(locale, first)} – ${formatDayShort(locale, last)}`
        : "";
    // The range of days, or the day under the pointer or the focus.
    const caption = el("span", { "aria-hidden": "true" }, range);
    const bars = el("div", {
      class: "log-bars",
      role: "group",
      "aria-label": s("log.activity"),
    });
    for (const { day, count } of days) {
      const height = `${Math.max(6, (count / max) * 100)}%`;
      if (count === 0) {
        bars.appendChild(
          el(
            "span",
            { class: "log-bar log-bar-empty", "aria-hidden": "true" },
            el("span", { style: "height: 2px" }),
          ),
        );
        continue;
      }
      const label = `${formatDay(locale, day)}: ${commits(count)}`;
      const bar = el(
        "button",
        {
          type: "button",
          class: "log-bar",
          "aria-pressed": "false",
          "aria-label": label,
          "data-day": day,
        },
        el("span", { style: `height: ${height}` }),
      );
      const show = () => (caption.textContent = label);
      const hide = () => (caption.textContent = range);
      bar.addEventListener("mouseenter", show);
      bar.addEventListener("focus", show);
      bar.addEventListener("mouseleave", hide);
      bar.addEventListener("blur", hide);
      bar.addEventListener("click", () => {
        filter = { ...filter, day: filter.day === day ? null : day };
        render();
      });
      bars.appendChild(bar);
    }
    activity.replaceChildren(
      el("div", { class: "log-bars-scroll" }, bars),
      el("p", { class: "mt-2 min-h-5 font-mono text-12 text-muted" }, caption),
    );
  }

  // Filtering and drawing ----------------------------------------------------------

  function render() {
    const filtered = isFiltered(filter);
    visible = filtered
      ? simplifyGraph(all, (commit) => matchesFilter(commit, filter))
      : all;

    for (const button of areaButtons) {
      const bit = 1 << Number(button.dataset.area);
      button.setAttribute("aria-pressed", String(Boolean(filter.areas & bit)));
    }
    for (const bar of activity.querySelectorAll<HTMLElement>("[data-day]")) {
      bar.setAttribute("aria-pressed", String(bar.dataset.day === filter.day));
    }
    // Each argument stays on one line; a long command wraps between arguments.
    commandEl.replaceChildren(
      ...gitCommand(filter, text.areas).flatMap((part, index) => [
        index ? " " : "",
        el("span", { class: "whitespace-nowrap" }, part),
      ]),
    );
    countEl.textContent = filtered
      ? s("log.of")
          .replace("{shown}", number.format(visible.length))
          .replace("{commits}", commits(all.length))
      : commits(total);
    clear.hidden = !filtered;

    if (visible.length === 0) {
      const again = el(
        "button",
        { type: "button", class: "log-link font-semibold" },
        s("log.clear"),
      );
      again.addEventListener("click", reset);
      showState(
        el("p", { class: "text-body" }, s("log.empty")),
        el("p", { class: "mt-3 text-15" }, again),
      );
      return;
    }
    state.hidden = true;
    rowsWrap.hidden = false;
    const layout = layoutGraph(visible);
    drawGraph(layout, filtered);
    drawRows();
  }

  function drawGraph(layout: GraphLayout, filtered: boolean) {
    const width = x(Math.max(layout.columns, 1) - 1) + PAD + 6;
    const height = visible.length * ROW;
    rowsWrap.style.setProperty("--graph-width", rem(width + 6));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.width = rem(width);
    svg.style.height = rem(height);

    const neutral = (main: boolean) => main && !text.mainBranch;
    let mainPath = "";
    let branchPath = "";
    layout.rows.forEach((row, index) => {
      for (const line of row.lines) {
        const x1 = x(line.from);
        const x2 = x(line.to);
        const y1 = y(index);
        const y2 = y(index + 1);
        const d =
          x1 === x2
            ? `M${x1} ${y1}V${y2}`
            : `M${x1} ${y1}C${x1} ${y1 + ROW / 2} ${x2} ${y2 - ROW / 2} ${x2} ${y2}`;
        if (neutral(line.main)) mainPath += d;
        else branchPath += d;
      }
    });

    // Main commits are open rings and branch commits filled dots, as on the home page;
    // merges are rings on either line, and HEAD has a dot inside its ring.
    const dots = layout.rows
      .map((row, index) => {
        const commit = visible[index];
        if (!commit) return "";
        const cx = x(row.column);
        const cy = y(index);
        const tone = neutral(row.main) ? "main" : "branch";
        const ring = (r: number) =>
          `<circle class="log-ring log-ring-${tone}" cx="${cx}" cy="${cy}" r="${r}"/>`;
        if (index === 0 && !filtered) {
          return `${ring(6)}<circle class="log-fill-${tone}" cx="${cx}" cy="${cy}" r="2.5"/>`;
        }
        if (commit.parents.length > 1 || tone === "main") return ring(4.5);
        return `<circle class="log-fill-branch" cx="${cx}" cy="${cy}" r="4"/>`;
      })
      .join("");

    svg.innerHTML = `<path class="log-line log-line-main" d="${mainPath}"/><path class="log-line log-line-branch" d="${branchPath}"/>${dots}`;
  }

  function drawRows() {
    const focusable =
      selected && visible.some((c) => c.oid === selected)
        ? selected
        : visible[0]?.oid;
    const rows = visible.map((commit) => {
      const short = commit.oid.slice(0, 7);
      const day = dayOf(commit.date);
      const link = el(
        "a",
        {
          href: `#${short}`,
          class: "log-row",
          "data-oid": commit.oid,
          tabindex: commit.oid === focusable ? "0" : "-1",
        },
        el("span", { class: "font-mono text-13 text-muted" }, short),
        el(
          "span",
          { class: "log-message" },
          ...highlight(commit.message, filter.grep),
        ),
        el(
          "span",
          { class: "log-stat font-mono text-12" },
          el(
            "span",
            { "aria-hidden": "true" },
            el(
              "span",
              { class: "text-add" },
              `+${number.format(commit.added)}`,
            ),
            " ",
            el(
              "span",
              { class: "text-del" },
              `−${number.format(commit.removed)}`,
            ),
          ),
          el("span", { class: "sr-only" }, lines(commit)),
        ),
        el(
          "time",
          { class: "font-mono text-12 text-muted", datetime: day },
          formatDayShort(locale, day),
        ),
      );
      if (commit.oid === selected) link.setAttribute("aria-current", "true");
      return el("li", {}, link);
    });
    list.replaceChildren(...rows);
  }

  const lines = (commit: Pick<LogCommit, "added" | "removed">) =>
    s("log.lines")
      .replace("{added}", number.format(commit.added))
      .replace("{removed}", number.format(commit.removed));

  const rowOf = (oid: string) =>
    list.querySelector<HTMLAnchorElement>(`a[data-oid="${oid}"]`);
  const rowLinks = () => [
    ...list.querySelectorAll<HTMLAnchorElement>("a.log-row"),
  ];

  function reset() {
    filter = { ...emptyFilter };
    grep.value = "";
    render();
    grep.focus();
  }

  // Selection and the panel ---------------------------------------------------------

  function select(oid: string, options: { open: boolean; focus: boolean }) {
    const commit = byOid.get(oid);
    if (!commit) return;
    selected = oid;
    for (const link of rowLinks()) {
      const current = link.dataset.oid === oid;
      if (current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    history.replaceState(null, "", `#${oid.slice(0, 7)}`);
    renderPanel(commit);
    if (narrow.matches && options.open) {
      panel.dataset.open = "";
      if (options.focus) panel.focus();
    }
  }

  function closePanel() {
    if (!("open" in panel.dataset)) return;
    delete panel.dataset.open;
    if (selected) rowOf(selected)?.focus();
  }

  function commitLink(oid: string) {
    const link = el(
      "a",
      { href: `#${oid.slice(0, 7)}`, class: "log-link text-text" },
      oid.slice(0, 7),
    );
    link.addEventListener("click", (event) => {
      event.preventDefault();
      select(oid, { open: true, focus: false });
      const row = rowOf(oid);
      row?.scrollIntoView({ block: "nearest" });
    });
    return link;
  }

  function renderPanel(commit: LogCommit) {
    const day = dayOf(commit.date);
    const parents = commit.parents.filter((oid) => byOid.has(oid));
    const parentLine =
      parents.length > 1
        ? el(
            "p",
            { class: "font-mono text-13 text-muted" },
            `${text.mergeLabel} `,
            ...parents.flatMap((oid, i) => [i ? " " : "", commitLink(oid)]),
          )
        : parents[0]
          ? el(
              "p",
              { class: "font-mono text-13 text-muted" },
              `${text.parentLabel} `,
              commitLink(parents[0]),
            )
          : null;

    const filesBox = el("div", { class: "mt-6" });
    panelBody.replaceChildren(
      el(
        "p",
        { class: "font-mono text-13 break-all text-muted" },
        `${text.commitLabel} ${commit.oid}`,
      ),
      ...(parentLine ? [parentLine] : []),
      el(
        "h3",
        { class: "mt-4 text-22 leading-snug font-semibold" },
        commit.message,
      ),
      el(
        "p",
        { class: "mt-3 font-mono text-13 text-muted" },
        el(
          "time",
          { datetime: commit.date },
          `${formatDay(locale, day)} ${time.format(new Date(commit.date))}`,
        ),
      ),
      el(
        "p",
        { class: "mt-1 font-mono text-13" },
        el(
          "span",
          { "aria-hidden": "true" },
          el("span", { class: "text-add" }, `+${number.format(commit.added)}`),
          " ",
          el(
            "span",
            { class: "text-del" },
            `−${number.format(commit.removed)}`,
          ),
        ),
        el("span", { class: "sr-only" }, lines(commit)),
        commit.files === null
          ? ""
          : el(
              "span",
              { class: "text-muted" },
              ` · ${counted("log.files", commit.files)}`,
            ),
      ),
      filesBox,
      el(
        "p",
        { class: "mt-6 text-15" },
        el(
          "a",
          {
            href: `${text.github}/commit/${commit.oid}`,
            class: "log-link font-semibold",
          },
          s("log.openGithub"),
        ),
      ),
    );
    void showFiles(commit, filesBox);
  }

  async function showFiles(commit: LogCommit, box: HTMLElement) {
    box.replaceChildren(
      el("h4", { class: "text-15 font-semibold" }, s("log.files")),
      el("p", { class: "mt-2 text-15 text-muted" }, s("log.filesLoading")),
    );
    let request = files.get(commit.oid);
    if (!request) {
      request = fetch(`/api/log/${text.slug}/${commit.oid}`).then(
        async (response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return (await response.json()) as LogFiles;
        },
      );
      files.set(commit.oid, request);
    }
    try {
      const result = await request;
      if (selected !== commit.oid) return;
      box.replaceChildren(
        el("h4", { class: "text-15 font-semibold" }, s("log.files")),
        fileList(result),
      );
    } catch {
      files.delete(commit.oid);
      if (selected !== commit.oid) return;
      const retry = el(
        "button",
        { type: "button", class: "log-link font-semibold" },
        s("log.retry"),
      );
      retry.addEventListener("click", () => void showFiles(commit, box));
      box.replaceChildren(
        el("h4", { class: "text-15 font-semibold" }, s("log.files")),
        el("p", { class: "mt-2 text-15 text-body" }, s("log.filesFailed")),
        el("p", { class: "mt-2 text-15" }, retry),
      );
    }
  }

  function fileList(result: LogFiles) {
    const biggest = Math.max(
      1,
      ...result.files.map((file) => file.added + file.removed),
    );
    const items = result.files.map((file) =>
      el(
        "li",
        {},
        el(
          "span",
          { class: "font-mono text-12 text-muted", "aria-hidden": "true" },
          statusLetter[file.status],
        ),
        el(
          "span",
          { class: "log-path font-mono text-13" },
          el("span", { class: "sr-only" }, `${s(statusWord[file.status])}: `),
          ...breakablePath(
            file.from ? `${file.from} → ${file.path}` : file.path,
          ),
        ),
        el(
          "span",
          { class: "font-mono text-12 whitespace-nowrap" },
          el(
            "span",
            { "aria-hidden": "true" },
            el("span", { class: "text-add" }, `+${number.format(file.added)}`),
            " ",
            el(
              "span",
              { class: "text-del" },
              `−${number.format(file.removed)}`,
            ),
          ),
          el("span", { class: "sr-only" }, lines(file)),
        ),
        el(
          "span",
          { class: "log-bar-stat", "aria-hidden": "true" },
          el("span", { style: `width: ${(file.added / biggest) * 100}%` }),
          el("span", { style: `width: ${(file.removed / biggest) * 100}%` }),
        ),
      ),
    );
    const more = result.total - result.files.length;
    return el(
      "div",
      {},
      el("ul", { class: "log-files mt-2" }, ...items),
      ...(more > 0
        ? [
            el(
              "p",
              { class: "mt-2 text-13 text-muted" },
              s("log.filesMore").replace("{count}", number.format(more)),
            ),
          ]
        : []),
    );
  }

  // Events ---------------------------------------------------------------------------

  let typing: ReturnType<typeof setTimeout> | undefined;
  grep.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => {
      filter = { ...filter, grep: grep.value };
      render();
    }, 120);
  });
  form.addEventListener("submit", (event) => event.preventDefault());

  for (const button of areaButtons) {
    button.addEventListener("click", () => {
      filter = {
        ...filter,
        areas: filter.areas ^ (1 << Number(button.dataset.area)),
      };
      render();
    });
  }

  clear.addEventListener("click", reset);

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(commandEl.textContent ?? "");
      showToast(s("log.copied"));
    } catch {
      showToast(s("log.copyBlocked"), 4000);
    }
  });

  list.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      "a.log-row",
    );
    if (!link?.dataset.oid) return;
    event.preventDefault();
    for (const other of rowLinks()) other.tabIndex = other === link ? 0 : -1;
    select(link.dataset.oid, { open: true, focus: true });
  });

  list.addEventListener("keydown", (event) => {
    const links = rowLinks();
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index === -1) return;
    const moves: Record<string, number> = {
      ArrowDown: index + 1,
      j: index + 1,
      ArrowUp: index - 1,
      k: index - 1,
      PageDown: index + 10,
      PageUp: index - 10,
      Home: 0,
      End: links.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    const target = links[Math.min(Math.max(next, 0), links.length - 1)];
    if (!target) return;
    for (const link of links) link.tabIndex = link === target ? 0 : -1;
    target.focus();
  });

  close.addEventListener("click", closePanel);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanel();
  });
  narrow.addEventListener("change", () => delete panel.dataset.open);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    if (ui.hidden) return;
    event.preventDefault();
    grep.focus();
  });

  void load();
}
