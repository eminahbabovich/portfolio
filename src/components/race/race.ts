// Replays the recorded race (RaceDemo.astro). Each line draws in its real timing, scaled
// to about two seconds; ticks and labels appear when their response arrives. The page
// already shows the final state, so reduced motion simply skips the replay.
import { RUN_RACE_EVENT } from "../../lib/events";
import type { RaceTiming } from "../../lib/race";

const still = matchMedia("(prefers-reduced-motion: reduce)");

function setup(root: HTMLElement): () => void {
  const timings = new Map<number, RaceTiming>(
    (JSON.parse(root.dataset.timings ?? "[]") as RaceTiming[]).map((timing) => [
      timing.n,
      timing,
    ]),
  );
  const end = Math.max(
    0,
    ...[...timings.values()].map((t) => t.delay + t.duration),
  );
  let running: Animation[] = [];

  const play = () => {
    running.forEach((animation) => animation.cancel());
    running = [];
    if (still.matches) return;
    root.querySelectorAll<SVGPathElement>(".race-lane").forEach((lane) => {
      const timing = timings.get(Number(lane.dataset.n));
      if (!timing) return;
      running.push(
        lane.animate(
          [
            { strokeDasharray: "1 1", strokeDashoffset: 1 },
            { strokeDasharray: "1 1", strokeDashoffset: 0 },
          ],
          {
            delay: timing.delay,
            duration: timing.duration,
            easing: "linear",
            fill: "both",
          },
        ),
      );
    });
    const appear = (element: Element, at: number) => {
      running.push(
        element.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay: at,
          duration: 160,
          fill: "both",
        }),
      );
    };
    root.querySelectorAll<SVGElement>(".race-tick").forEach((tick) => {
      const timing = timings.get(Number(tick.dataset.n));
      if (timing) appear(tick, timing.delay + timing.duration);
    });
    const winner = root.querySelector<SVGPathElement>(".race-winner");
    const won = timings.get(Number(winner?.dataset.n));
    root.querySelectorAll('[data-at="winner"]').forEach((label) => {
      appear(label, won ? won.delay + won.duration : end);
    });
    root.querySelectorAll('[data-at="end"]').forEach((label) => {
      appear(label, end);
    });
  };

  const again = root.querySelector<HTMLButtonElement>("[data-race-again]");
  if (again) {
    again.hidden = false;
    again.addEventListener("click", play);
  }

  const details = root.closest("details");
  if (details) {
    // Compact on the home page: opening the branch row starts the race.
    details.addEventListener("toggle", () => {
      if (details.open) play();
    });
  } else {
    // Full on the case study: it runs once when it first scrolls into view.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          play();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(root);
  }
  return play;
}

export function initRace(): void {
  const roots = [...document.querySelectorAll<HTMLElement>("[data-race]")];
  if (roots.length === 0) return;
  const players = new Map(roots.map((root) => [root, setup(root)]));

  // The palette and terminal ask for the race; on a page that has it, it runs here.
  document.addEventListener(RUN_RACE_EVENT, (event) => {
    const root =
      roots.find((r) => r.dataset.race === "full") ?? roots[0] ?? null;
    if (!root) return;
    event.preventDefault();
    const details = root.closest("details");
    const play = players.get(root);
    if (details && !details.open) {
      // Opening fires "toggle", which plays.
      details.open = true;
    } else {
      play?.();
    }
    root.scrollIntoView({
      block: "center",
      behavior: still.matches ? "auto" : "smooth",
    });
  });
}
