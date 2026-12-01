import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { profile } from "../../../data/profile";
import { answerLog, cacheHeader } from "../../../lib/log/api";
import { getLog } from "../../../lib/log/github";
import { readSecret } from "../../../lib/secrets";

export const prerender = false;

export const GET: APIRoute = async ({ request, params }) => {
  // Repeat visits within five minutes come from the edge cache, so KV reads stay low.
  const cache = await caches.open("api");
  const hit = await cache.match(request);
  if (hit) return hit;

  const answer = await answerLog(params.repo ?? "", {
    getLog: (repo) =>
      getLog(repo, {
        owner: profile.githubUser,
        token: readSecret("GITHUB_TOKEN"),
        store: env.CACHE,
        fetcher: fetch,
        now: new Date(),
      }),
  });
  const response = Response.json(answer.body, {
    status: answer.status,
    headers: { "cache-control": cacheHeader[answer.cache] },
  });
  if (answer.cache !== "none") await cache.put(request, response.clone());
  return response;
};
