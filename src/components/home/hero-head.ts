import { loadGithub } from "../../lib/github-client";
import { commitHash, relativeTime } from "../../lib/github-view";

/** Fills the hero's HEAD line with the latest public commit from /api/github. */
export function initHeroHead(): void {
  const link = document.querySelector<HTMLAnchorElement>("[data-head-hash]");
  const when = document.querySelector<HTMLTimeElement>("[data-head-when]");
  if (!link || !when) return;

  void loadGithub().then((result) => {
    const latest = result?.snapshot.latest;
    const hash = latest ? commitHash(latest.url) : null;
    // Nothing to show, not even a cached commit: the line keeps only HEAD -> main. The
    // empty slot stays, so the line never reflows and nothing below it moves.
    if (!latest || !hash) return;
    const locale = link.dataset.locale ?? "en";
    const label = link.dataset.label ?? "";
    const short = hash.slice(0, 7);
    link.textContent = short;
    link.href = latest.url;
    link.title = `${label}: ${latest.repo} · ${latest.message}`;
    link.setAttribute("aria-label", `${label} ${short}: ${latest.message}`);
    link.removeAttribute("aria-hidden");
    link.removeAttribute("tabindex");
    when.dateTime = latest.date;
    when.textContent = relativeTime(latest.date, new Date(), locale);
    link.dataset.ready = "";
    when.dataset.ready = "";
  });
}
