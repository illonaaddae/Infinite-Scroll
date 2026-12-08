// Cloudflare Worker that proxies Unsplash "random photos" requests so the
// access key stays server-side. Set the key with:
//   npx wrangler secret put UNSPLASH_ACCESS_KEY
const UNSPLASH_URL = "https://api.unsplash.com/photos/random/";
const MAX_COUNT = 30;

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request.headers.get("Origin"), env);
    if (!cors) return json({ error: "Origin not allowed" }, 403);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405, cors);
    }

    if (env.RATE_LIMITER) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json({ error: "Too many requests" }, 429, cors);
    }

    if (!env.UNSPLASH_ACCESS_KEY) {
      return json({ error: "Server not configured" }, 500, cors);
    }

    const requested = parseInt(new URL(request.url).searchParams.get("count"), 10);
    const count = Math.min(Math.max(Number.isNaN(requested) ? 5 : requested, 1), MAX_COUNT);

    const upstream = await fetch(`${UNSPLASH_URL}?count=${count}`, {
      headers: {
        Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`,
        "Accept-Version": "v1",
      },
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...cors,
      },
    });
  },
};
