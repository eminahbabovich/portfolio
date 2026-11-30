/**
 * Geometry for the page-wide git graph (REDESIGN.md §4). The page marks every node with
 * data-commit; the component measures them and this module turns the measurements into
 * SVG paths and dots. No DOM here, so the shape is unit tested.
 */
export type NodeKind = "head" | "fork" | "commit" | "merge" | "end";

export interface GraphNode {
  kind: NodeKind;
  /** 0 is main, 1 is a project branch. */
  lane: number;
  /** Vertical centre of the node's row, relative to the graph root. */
  y: number;
  /** Branch name (slotbook, roomsplit…) for nodes off main and for forks and merges. */
  branch?: string;
  /** Index of the HTML row this node belongs to, for hover. */
  row: number;
}

export interface GraphMetrics {
  /** x of the main line. */
  main: number;
  /** Horizontal distance between lanes. */
  lane: number;
  /** Height of the curve where a branch leaves or rejoins main. */
  curve: number;
}

export interface GraphDot {
  x: number;
  y: number;
  kind: NodeKind;
  /** Undefined on main. */
  branch?: string;
  row: number;
}

export interface GraphBranch {
  branch: string;
  d: string;
}

export interface GraphLayout {
  /** The main line from the first to the last node on it, or "" when there is none. */
  main: string;
  branches: GraphBranch[];
  dots: GraphDot[];
}

const round = (value: number) => Math.round(value * 10) / 10;

/** A smooth S-curve between two points, vertical at both ends (like VS Code's Git Graph). */
function sCurve(x1: number, y1: number, x2: number, y2: number): string {
  const middle = round((y1 + y2) / 2);
  return `C ${round(x1)} ${middle} ${round(x2)} ${middle} ${round(x2)} ${round(y2)}`;
}

export function layoutGraph(
  nodes: readonly GraphNode[],
  metrics: GraphMetrics,
): GraphLayout {
  const x = (lane: number) => metrics.main + lane * metrics.lane;
  const sorted = [...nodes].sort((a, b) => a.y - b.y);

  const onMain = sorted.filter((node) => node.lane === 0);
  const first = onMain[0];
  const last = onMain.at(-1);
  const main =
    first && last
      ? `M ${round(x(0))} ${round(first.y)} V ${round(last.y)}`
      : "";

  const branches: GraphBranch[] = [];
  for (const fork of sorted.filter((node) => node.kind === "fork")) {
    const name = fork.branch;
    if (!name) continue;
    const own = sorted.filter(
      (node) => node.branch === name && node.lane > 0 && node.y > fork.y,
    );
    const lastOwn = own.at(-1);
    if (!lastOwn) continue;
    const laneX = x(lastOwn.lane);
    // The branch is fully on its lane by the time the first commit row starts.
    const leave = Math.min(fork.y + metrics.curve, own[0]?.y ?? fork.y);
    let d = `M ${round(x(0))} ${round(fork.y)} ${sCurve(x(0), fork.y, laneX, leave)} V ${round(lastOwn.y)}`;
    const merge = sorted.find(
      (node) =>
        node.kind === "merge" && node.branch === name && node.y > lastOwn.y,
    );
    if (merge) {
      const back = Math.max(lastOwn.y, merge.y - metrics.curve);
      d += ` V ${round(back)} ${sCurve(laneX, back, x(0), merge.y)}`;
    }
    branches.push({ branch: name, d });
  }

  const dots = sorted
    // A fork is only the split in the line; it has no commit of its own.
    .filter((node) => node.kind !== "fork")
    .map((node) => ({
      x: round(x(node.lane)),
      y: round(node.y),
      kind: node.kind,
      branch: node.lane > 0 ? node.branch : undefined,
      row: node.row,
    }));

  return { main, branches, dots };
}
