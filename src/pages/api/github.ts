import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { profile } from "../../data/profile";
import { getGithubSnapshot } from "../../lib/github";
import { readSecret } from "../../lib/secrets";

export const prerender = false;

// Repeat visits within five minutes are answered from the edge cache, so KV reads stay
// well under the free daily limit even if someone hammers the endpoint.
const EDGE_SECONDS = 300;

export const GET: APIRoute = async ({ request }) => {
  const cache = await caches.open("api");
  const hit = await cache.match(request);
  if (hit) return hit;

  const result = await getGithubSnapshot({
    login: profile.githubUser,
    token: readSecret("GITHUB_TOKEN"),
    store: env.CACHE,
    fetcher: fetch,
    now: new Date(),
  });

  if (!result) {
    return Response.json(
      { message: "GitHub data is not available right now. Try again later." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const response = Response.json(result, {
    headers: {
      // A stale copy is not cached, so the next visit tries GitHub again.
      "cache-control": result.stale
        ? "no-store"
        : `public, max-age=${EDGE_SECONDS}`,
    },
  });
  if (!result.stale) await cache.put(request, response.clone());
  return response;
};
