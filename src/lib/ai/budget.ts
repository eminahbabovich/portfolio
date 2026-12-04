import { env } from "cloudflare:workers";

/**
 * The daily Workers AI budget, shared by the chat and the job ad comparison: one KV
 * counter of neurons spent today (UTC, when the free allocation resets).
 */
function budgetKey(now: Date): string {
  return `chat:neurons:${now.toISOString().slice(0, 10)}`;
}

export function aiBudget(now: Date) {
  const key = budgetKey(now);
  return {
    spentToday: async () => Number(await env.CACHE.get(key)) || 0,
    // One KV write per answer, far under the free 1,000 a day at this budget.
    addSpent: async (neurons: number) => {
      const spent = Number(await env.CACHE.get(key)) || 0;
      await env.CACHE.put(key, String(spent + neurons), {
        expirationTtl: 2 * 24 * 60 * 60,
      });
    },
  };
}
