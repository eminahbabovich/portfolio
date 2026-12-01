import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { profile } from "../../../../data/profile";
import { answerLogFiles, cacheHeader } from "../../../../lib/log/api";
import { fetchLogFiles, type LogFiles } from "../../../../lib/log/files";
import { getLog } from "../../../../lib/log/github";
import { clientIp } from "../../../../lib/request";
import { readSecret } from "../../../../lib/secrets";

export const prerender = false;

export const GET: APIRoute = async ({ request, params, clientAddress }) => {
  const ip = clientIp(request, () => clientAddress);
  const token = readSecret("GITHUB_TOKEN");

  const answer = await answerLogFiles(params.repo ?? "", params.sha ?? "", {
    allow: async () => (await env.LOG_LIMITER.limit({ key: ip })).success,
    getLog: (repo) =>
      getLog(repo, {
        owner: profile.githubUser,
        token,
        store: env.CACHE,
        fetcher: fetch,
        now: new Date(),
      }),
    getFiles: async (repo, oid) => {
      // A commit never changes, so its file list is asked from GitHub once per edge.
      const cache = await caches.open("log-files");
      const key = new Request(`https://log-files.cache/v2/${repo.slug}/${oid}`);
      const hit = await cache.match(key);
      if (hit) return (await hit.json()) as LogFiles;
      if (!token) throw new Error("GITHUB_TOKEN is not set");
      const files = await fetchLogFiles({
        owner: profile.githubUser,
        name: repo.name,
        oid,
        token,
        fetcher: fetch,
      });
      await cache.put(
        key,
        Response.json(files, {
          headers: { "cache-control": cacheHeader.forever },
        }),
      );
      return files;
    },
  });
  return Response.json(answer.body, {
    status: answer.status,
    headers: { "cache-control": cacheHeader[answer.cache] },
  });
};
