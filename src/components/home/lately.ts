// Draws the Lately section from /api/github: the contribution calendar and the three
// newest public commits. appendChild rather than append: the Workers types hide the DOM
// signature of append.
import { intlLocale } from "../../i18n/intl";
import { loadGithub } from "../../lib/github-client";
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
  // The summary under it says the same in words.
  svg.setAttribute("aria-hidden", "true");
  const step = HEATMAP_CELL + HEATMAP_GAP;
  // Right-aligned, so the current week is always at the right edge.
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

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function initLately(): void {
  const root = document.querySelector<HTMLElement>("[data-lately]");
  const heatmap = root?.querySelector<HTMLElement>("[data-heatmap]");
  const summary = root?.querySelector<HTMLElement>("[data-summary]");
  const recent = root?.querySelector<HTMLElement>("[data-recent]");
  if (!root || !heatmap || !summary || !recent) return;
  const locale = root.dataset.locale ?? "en";

  void loadGithub().then((result) => {
    if (!result) {
      heatmap.replaceChildren(drawHeatmap(emptyWeeks()));
      summary.textContent = "";
      const row = recent.firstElementChild;
      if (row) {
        row.replaceChildren(
          element("p", "text-15 text-muted", root.dataset.unavailable ?? ""),
        );
      }
      return;
    }

    const { snapshot } = result;
    const { columns, total } = recentWeeks(snapshot);
    heatmap.replaceChildren(drawHeatmap(columns));
    summary.textContent = (root.dataset.summary ?? "").replace(
      "{count}",
      new Intl.NumberFormat(intlLocale(locale)).format(total),
    );

    const rows = Array.from(recent.children);
    snapshot.recent.forEach((commit, index) => {
      const row = rows[index];
      if (!row) return;
      const link = element(
        "a",
        "mt-1 line-clamp-2 text-15 leading-6 underline decoration-line-strong underline-offset-4 hover:decoration-text",
        commit.message,
      );
      link.href = commit.url;
      const repo = element(
        "span",
        "truncate font-mono text-12 text-muted",
        commit.repo.split("/")[1] ?? commit.repo,
      );
      const time = element(
        "time",
        "font-mono text-12 whitespace-nowrap text-muted",
        relativeTime(commit.date, new Date(), locale),
      );
      time.dateTime = commit.date;
      const meta = element("p", "flex justify-between gap-4 leading-5");
      meta.appendChild(repo);
      meta.appendChild(time);
      row.replaceChildren(meta, link);
    });
  });
}
