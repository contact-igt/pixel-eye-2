import { generateSitemap } from "./sitemap";

const FRESH_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";
const STALE_CACHE = "public, s-maxage=300";
const MAX_STALE_MS = 7 * 24 * 60 * 60 * 1000;
// Overall budget for one generation attempt; must stay below the function's maxDuration.
const GENERATION_DEADLINE_MS = 20000;

// Best-effort, per-instance last-known-good copy. NOT durable or shared across instances.
// Vercel's documentation does not guarantee stale-if-error semantics for the CDN copy, so the
// authoritative failure behaviour is: last-known-good on this instance, otherwise HTTP 503.
let lastGood = null;
let inflight = null;

export function resetSitemapCache() {
  lastGood = null;
  inflight = null;
}

// Runs `start(signal)`; on deadline the signal is aborted so outstanding upstream requests are
// cancelled and the page loop stops, rather than continuing in the background.
function withDeadline(start, ms) {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`Sitemap generation exceeded ${ms}ms`);
      controller.abort(error);
      reject(error);
    }, ms);
  });
  const work = start(controller.signal);
  work.catch(() => {}); // avoid unhandled rejection if the deadline wins
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

export function createSitemapHandler({ fetchPage, now = () => Date.now(), deadlineMs = GENERATION_DEADLINE_MS }) {
  // Concurrent requests share one upstream generation, so upstream load stays bounded.
  function generate() {
    if (!inflight) {
      inflight = withDeadline((signal) => generateSitemap(fetchPage, now(), signal), deadlineMs)
        .then(({ xml }) => {
          lastGood = { xml, at: now() };
          return lastGood;
        })
        .finally(() => {
          inflight = null;
        });
    }
    return inflight;
  }

  return async function handler(req, res) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("Allow", "GET, HEAD");
      res.status(405).end();
      return;
    }

    const send = (status, body, headers) => {
      res.status(status);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
      if (req.method === "HEAD") res.end();
      else res.end(body);
    };

    try {
      const fresh = await generate();
      send(200, fresh.xml, {
        "Cache-Control": FRESH_CACHE,
        "X-Sitemap-Source": "fresh",
        "X-Sitemap-Generated-At": new Date(fresh.at).toISOString(),
      });
    } catch (err) {
      console.error("[sitemap] generation failed:", err);
      // A failed attempt never overwrites lastGood; its original generation time is preserved.
      if (lastGood && now() - lastGood.at < MAX_STALE_MS) {
        send(200, lastGood.xml, {
          "Cache-Control": STALE_CACHE,
          "X-Sitemap-Source": "last-known-good",
          "X-Sitemap-Generated-At": new Date(lastGood.at).toISOString(),
        });
        return;
      }
      res.setHeader("Retry-After", "300");
      res.setHeader("Cache-Control", "no-store");
      res.status(503).setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(req.method === "HEAD" ? undefined : "Sitemap temporarily unavailable");
    }
  };
}
