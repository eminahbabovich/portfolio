// Draws the GitHub card from /api/github. Loaded on demand by github-card.ts.
// appendChild rather than append: the Workers types hide the DOM signature of append.
import { intlLocale } from "../../i18n/intl";
import type { GithubResult } from "../../lib/github";
import {
  HEATMAP_CELL,
  HEATMAP_GAP,
  HEATMAP_SIZE,
  HEATMAP_WEEKS,
  recentWeeks,
  relativeTime,
  type HeatmapDay,
} from "../../lib/github-view";

const SVG = "http://www.w3.org/2000/svg";

function drawHeatmap(columns: (HeatmapDay | null)[][]): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute(
    "viewBox",
    `0 0 ${HEATMAP_SIZE.width} ${HEATMAP_SIZE.height}`,
  );
  svg.setAttribute("class", "block size-full");
  // The summary line under it says the same in words.
  svg.setAttribute("aria-hidden", "true");
  const step = HEATMAP_CELL + HEATMAP_GAP;
  // Right-align, so the current week is always at the right edge.
  const offset = HEATMAP_WEEKS - columns.length;
  columns.forEach((days, column) => {
    days.forEach((day, row) => {
      if (!day) return;
      const cell = document.createElementNS(SVG, "rect");
      cell.setAttribute("x", String((column + offset) * step));
      cell.setAttribute("y", String(row * step));
      cell.setAttribute("width", String(HEATMAP_CELL));
      cell.setAttribute("height", String(HEATMAP_CELL));
      cell.setAttribute("rx", "2");
      cell.setAttribute("class", `heat-${Math.min(4, Math.max(0, day.level))}`);
      svg.appendChild(cell);
    });
  });
  return svg;
}

function emptyWeeks(): HeatmapDay[][] {
  return Array.from({ length: HEATMAP_WEEKS }, () =>
    Array.from({ length: 7 }, () => ({ date: "", count: 0, level: 0 })),
  );
}

function text(tag: "p" | "a" | "time", className: string, value: string) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

async function load(): Promise<GithubResult | null> {
  try {
    const response = await fetch("/api/github");
    if (!response.ok) {
      // An unread body keeps the request open in the browser.
      await response.body?.cancel();
      return null;
    }
    const body = (await response.json()) as Partial<GithubResult>;
    return body.snapshot ? (body as GithubResult) : null;
  } catch {
    return null;
  }
}

export async function renderGithubCard(root: HTMLElement): Promise<void> {
  const heatmap = root.querySelector<HTMLElement>("[data-heatmap]");
  const summary = root.querySelector<HTMLElement>("[data-github-summary]");
  const latest = root.querySelector<HTMLElement>("[data-github-latest]");
  if (!heatmap || !summary || !latest) return;
  const locale = root.dataset.locale ?? "en";

  const result = await load();
  if (!result) {
    heatmap.replaceChildren(drawHeatmap(emptyWeeks()));
    latest.replaceChildren(
      text("p", "text-15 leading-6 text-muted", root.dataset.unavailable ?? ""),
    );
    return;
  }

  const { snapshot } = result;
  const { columns, total } = recentWeeks(snapshot);
  heatmap.replaceChildren(drawHeatmap(columns));
  summary.textContent = (root.dataset.summary ?? "").replace(
    "{count}",
    new Intl.NumberFormat(intlLocale(locale)).format(total),
  );

  if (!snapshot.latest) return;
  const { message, url, repo, date } = snapshot.latest;
  const label = text(
    "p",
    "text-13 leading-5 text-muted",
    root.dataset.latestLabel ?? "",
  );
  const link = text(
    "a",
    "line-clamp-2 text-15 leading-6 font-semibold underline decoration-line underline-offset-4 hover:decoration-text",
    message,
  );
  (link as HTMLAnchorElement).href = url;
  const meta = text("p", "text-13 leading-5 text-muted", "");
  const time = text("time", "", relativeTime(date, new Date(), locale));
  time.setAttribute("datetime", date);
  meta.appendChild(document.createTextNode(`${repo.split("/")[1] ?? repo} · `));
  meta.appendChild(time);
  for (const part of [label, link, meta]) latest.appendChild(part);
  latest.classList.add("flex", "flex-col", "gap-1");
}
