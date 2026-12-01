import {
  layoutGraph,
  type GraphDot,
  type GraphNode,
  type NodeKind,
} from "../../lib/git-graph";

const SVG = "http://www.w3.org/2000/svg";
const kinds: readonly NodeKind[] = ["head", "fork", "commit", "merge", "end"];
/** Height of the curve where a branch leaves or rejoins main, in px. */
const CURVE = 28;

function svg<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, String(value));
  }
  return element;
}

function px(style: CSSStyleDeclaration, name: string, fallback: number) {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

function dotElements(dot: GraphDot): SVGElement[] {
  if (dot.branch) {
    return [
      svg("circle", {
        cx: dot.x,
        cy: dot.y,
        r: 5,
        class: "graph-dot",
        style: `fill: var(--color-branch-${dot.branch}); stroke: var(--color-bg)`,
        "data-row": dot.row,
      }),
    ];
  }
  const ring = svg("circle", {
    cx: dot.x,
    cy: dot.y,
    r: 6,
    class: `graph-dot graph-dot-main${dot.kind === "end" ? " graph-dot-end" : ""}`,
    "data-row": dot.row,
  });
  if (dot.kind !== "head") return [ring];
  return [
    ring,
    svg("circle", { cx: dot.x, cy: dot.y, r: 2.5, class: "graph-dot-head" }),
  ];
}

/**
 * Draws the graph for one [data-graph] root and keeps it in step with the layout: on
 * resize, when fonts arrive and when images load. Positions always come from the real
 * rows, so the graph never drifts from the content.
 */
let graphs = 0;

function initGraph(root: HTMLElement): void {
  const canvas = root.querySelector<SVGSVGElement>("[data-graph-svg]");
  if (!canvas) return;
  let rows: HTMLElement[] = [];
  let frame = 0;
  // Redraws replace the lines and dots, but the HEAD pulse lives outside them: re-inserting
  // it would restart its one-time animation.
  const pulse = svg("circle", { r: 6, class: "graph-pulse" });
  // The graph draws itself as the page scrolls (REDESIGN.md §7): everything below the
  // reveal line is clipped away. A branch leaves main when its project comes into view
  // and merges back once you scroll past it. With reduced motion it is all there at once.
  const clipId = `graph-clip-${++graphs}`;
  const reveal = svg("rect", { x: -40, y: -40, width: 400, height: 0 });
  const clip = svg("clipPath", { id: clipId });
  clip.appendChild(reveal);
  const defs = svg("defs", {});
  defs.appendChild(clip);
  const drawing = svg("g", { "clip-path": `url(#${clipId})` });
  canvas.replaceChildren(defs, pulse, drawing);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // `target` is how far the graph should be drawn; `shown` follows it frame by frame, so
  // a mouse wheel that jumps 100px still draws the line instead of snapping it.
  let target = 0;
  let shown = -1;
  // A dot lands (scales in) when the growing line reaches it, and stays landed.
  let dots: SVGElement[] = [];
  const land = () => {
    for (const dot of dots) {
      if (Number(dot.dataset.y) <= shown + 34) dot.classList.add("on");
    }
    dots = dots.filter((dot) => !dot.classList.contains("on"));
  };
  let revealFrame = 0;
  const step = () => {
    revealFrame = 0;
    if (shown < 0 || still.matches) shown = target;
    else shown += Math.max(2, (target - shown) * 0.12);
    if (shown > target) shown = target;
    reveal.setAttribute("height", String(Math.round(shown + 40)));
    land();
    if (shown < target) revealFrame = requestAnimationFrame(step);
  };
  // `top` is passed in by draw(), which has just measured it: reading it again after the
  // SVG changed would force another layout.
  const update = (top = root.getBoundingClientRect().top) => {
    // The tip of the line sits at 70% of the screen, where you can see it grow. Once
    // drawn, a part stays drawn when you scroll back up.
    const edge = still.matches
      ? Number.MAX_SAFE_INTEGER / 2
      : innerHeight * 0.7 - top;
    target = Math.max(target, edge);
    if (!revealFrame) revealFrame = requestAnimationFrame(step);
  };
  let scrollFrame = 0;
  const scheduleReveal = () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      update();
    });
  };
  addEventListener("scroll", scheduleReveal, { passive: true });
  addEventListener("resize", scheduleReveal, { passive: true });

  const draw = () => {
    frame = 0;
    rows = Array.from(root.querySelectorAll<HTMLElement>("[data-commit]"));
    const top = root.getBoundingClientRect().top;
    const nodes: GraphNode[] = rows.flatMap((row, index) => {
      const kind = row.dataset.commit as NodeKind;
      if (!kinds.includes(kind)) return [];
      // A row can wrap; the node sits on its first line, marked with data-commit-anchor.
      const anchor =
        row.querySelector<HTMLElement>("[data-commit-anchor]:not([hidden])") ??
        row;
      const box = anchor.getBoundingClientRect();
      if (box.height === 0) return [];
      return [
        {
          kind,
          lane: Number(row.dataset.lane ?? 0),
          y: box.top - top + box.height / 2,
          branch: row.dataset.branch,
          row: index,
        },
      ];
    });
    const style = getComputedStyle(root);
    const layout = layoutGraph(nodes, {
      main: px(style, "--graph-main", 14),
      lane: px(style, "--graph-lane", 12),
      curve: CURVE,
    });

    canvas.setAttribute("width", String(px(style, "--graph-gutter", 36)));
    canvas.setAttribute("height", String(root.scrollHeight));
    const children: SVGElement[] = [];
    if (layout.main) {
      children.push(
        svg("path", { d: layout.main, class: "graph-line graph-main" }),
      );
    }
    for (const branch of layout.branches) {
      children.push(
        svg("path", {
          d: branch.d,
          class: "graph-line",
          style: `stroke: var(--color-branch-${branch.branch})`,
        }),
      );
    }
    for (const dot of layout.dots) children.push(...dotElements(dot));
    drawing.replaceChildren(...children);
    // Redrawn dots the line already passed land at once, without the animation.
    dots = children.filter((child) => child.tagName === "circle");
    for (const dot of dots) dot.dataset.y = dot.getAttribute("cy") ?? "0";
    land();
    const head = layout.dots.find((dot) => dot.kind === "head");
    update(top);
    pulse.setAttribute("cx", String(head?.x ?? -99));
    pulse.setAttribute("cy", String(head?.y ?? -99));
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  // Hovering a node shows the same tooltip as hovering its row.
  canvas.addEventListener("pointerover", (event) => {
    const row =
      rows[Number((event.target as Element).getAttribute("data-row"))];
    if (row) row.dataset.hover = "";
  });
  canvas.addEventListener("pointerout", (event) => {
    const row =
      rows[Number((event.target as Element).getAttribute("data-row"))];
    if (row) delete row.dataset.hover;
  });

  // Pointing at or focusing a row lifts its node, the other way round from the above.
  const hot = (event: Event, on: boolean) => {
    const row = (event.target as Element).closest<HTMLElement>("[data-commit]");
    const index = row ? rows.indexOf(row) : -1;
    if (index < 0) return;
    for (const dot of canvas.querySelectorAll(`[data-row="${index}"]`)) {
      dot.toggleAttribute("data-hot", on);
    }
  };
  root.addEventListener("pointerover", (event) => hot(event, true));
  root.addEventListener("pointerout", (event) => hot(event, false));
  root.addEventListener("focusin", (event) => hot(event, true));
  root.addEventListener("focusout", (event) => hot(event, false));

  // No drawing while the script runs: reading positions then would force a layout of the
  // whole page in the middle of loading. The observer fires once right away anyway.
  new ResizeObserver(schedule).observe(root);
  void document.fonts.ready.then(schedule);
  // Images below the fold change height when they load (lazy loading).
  root.addEventListener("load", schedule, true);
}

export function initGitGraph(): void {
  for (const root of document.querySelectorAll<HTMLElement>("[data-graph]")) {
    initGraph(root);
  }
}
