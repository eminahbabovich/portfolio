/** JSON body of a request, or null when it is too big or not JSON. */
export async function readJsonBody(
  request: Request,
  maxChars: number,
): Promise<unknown> {
  try {
    const raw = await request.text();
    if (raw.length > maxChars) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Visitor IP for rate limiting: Cloudflare's header, else the socket address. */
export function clientIp(request: Request, fallback: () => string): string {
  const header = request.headers.get("cf-connecting-ip");
  if (header) return header;
  try {
    return fallback();
  } catch {
    return "unknown";
  }
}
