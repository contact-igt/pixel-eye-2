/**
 * Process-local request sharing for the complete published-article inventory used to rank Suggested Reads.
 *
 * Without it every article render/regeneration issues its own full pagination (N articles x ceil(N/100) requests).
 * Within one Node process (a single `next build` worker, or one serverless instance) concurrent callers share one
 * in-flight load and a successful result is reused for a short TTL.
 *
 * Safety rules:
 *  - Only complete, successful loads are cached. A rejected (failed/partial) load is never cached and every caller
 *    sharing that in-flight attempt receives the rejection, so ISR keeps its last good page.
 *  - The TTL is short (30 s, below the 60 s ISR interval) so unpublished/deleted articles are not retained.
 *  - Nothing is shared across serverless instances; this is not a distributed cache.
 */
const DEFAULT_TTL_MS = 30_000;

let cached = null; // { at, items }
let inflight = null;

export async function getSharedPublishedBlogItems(load, { ttlMs = DEFAULT_TTL_MS, now = Date.now } = {}) {
  const t = now();
  if (cached && t - cached.at < ttlMs) return cached.items;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const items = await load();
      if (!Array.isArray(items)) throw new Error("Published blog inventory was not an array");
      cached = { at: now(), items };
      return items;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function resetSharedPublishedBlogItems() {
  cached = null;
  inflight = null;
}
