// /api/github in the browser, fetched once per page and shared by everything that shows it
// (the hero's HEAD line now, the Lately section in step 2).
import type { GithubResult } from "./github";

let request: Promise<GithubResult | null> | undefined;

/** The latest snapshot, or null when the API is down and nothing was ever cached. */
export function loadGithub(): Promise<GithubResult | null> {
  request ??= fetch("/api/github")
    .then((response) =>
      response.ok ? (response.json() as Promise<GithubResult>) : null,
    )
    .catch(() => null);
  return request;
}
