/**
 * sitemap.js
 * ──────────
 * Pure sitemap generation helpers (no I/O of their own except through the injected
 * `fetchPage`). Eligible URLs come from:
 *   - STATIC_SITEMAP_ROUTES (maintained registry in pageMeta.js)
 *   - DOCTOR_PROFILES (the doctor data source that also drives getStaticPaths)
 *   - the published-blogs API (all pages, via pagination metadata)
 */

import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";
import { STATIC_SITEMAP_ROUTES } from "./pageMeta";
import { toCanonicalUrl } from "./canonical";

const MAX_BLOG_PAGES = 100;
const BLOG_PAGE_SIZE = 100;

export function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Returns an ISO string for a valid, non-future date; otherwise undefined (lastmod is omitted). */
export function reliableLastmod(value, now = Date.now()) {
  if (!value) return undefined;
  const time = new Date(value).getTime();
  if (Number.isNaN(time) || time > now) return undefined;
  return new Date(time).toISOString();
}

function laterOf(a, b) {
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

/** Deduplicate by loc (first-seen order kept); duplicates keep the latest lastmod. */
export function dedupeEntries(entries) {
  const map = new Map();
  for (const entry of entries) {
    const existing = map.get(entry.loc);
    if (existing) existing.lastmod = laterOf(existing.lastmod, entry.lastmod);
    else map.set(entry.loc, { ...entry });
  }
  return [...map.values()];
}

export function buildSitemapXml(entries) {
  const urls = entries
    .map(({ loc, lastmod }) => `  <url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ""}</url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function getStaticEntries() {
  return STATIC_SITEMAP_ROUTES.map((path) => ({ loc: toCanonicalUrl(path) }));
}

export function getDoctorEntries(doctors = DOCTOR_PROFILES) {
  return doctors.filter((doctor) => doctor?.id).map((doctor) => ({ loc: toCanonicalUrl(`/doctors/${doctor.id}`) }));
}

/** Convert raw API blog items to sitemap entries; only published items with a usable slug are kept. */
export function blogItemsToEntries(items, now = Date.now()) {
  const entries = [];
  for (const item of items) {
    const slug = typeof item?.slug === "string" ? item.slug.trim() : "";
    if (!slug || slug.includes("/")) continue;
    if (item.status && item.status !== "published") continue;
    entries.push({
      loc: toCanonicalUrl(`/blog/${slug}`),
      lastmod:
        reliableLastmod(item.updated_at, now) ||
        reliableLastmod(item.published_version?.created_at, now) ||
        reliableLastmod(item.published_at, now),
    });
  }
  return entries;
}

/**
 * Fetch every published blog across all pages. THROWS (so the caller falls back safely) if:
 *  - any page keeps failing, or the page cap is hit,
 *  - pagination metadata is contradictory (has_next_page vs total_pages) or malformed,
 *  - a page claims more pages but is empty, or repeats only already-seen slugs,
 *  - after the last page, fewer items were received than the API's own total_items.
 * The loop is bounded by MAX_BLOG_PAGES, so it can never run unbounded.
 * @param {(page: number, limit: number) => Promise<{ items: object[], pagination: object|null }>} fetchPage
 */
export async function fetchAllPublishedBlogItems(fetchPage, signal) {
  const itemsCollected = [];
  const seenSlugs = new Set();
  let rawCount = 0;

  for (let page = 1; page <= MAX_BLOG_PAGES; page += 1) {
    // Cancelled by the handler deadline: stop issuing requests instead of looping in the background.
    if (signal?.aborted) throw new Error("Sitemap generation aborted");
    let result;
    try {
      result = await fetchPage(page, BLOG_PAGE_SIZE, signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      // one retry for a transient failure
      result = await fetchPage(page, BLOG_PAGE_SIZE, signal);
    }
    const { items, pagination } = result;
    if (!Array.isArray(items)) throw new Error(`Blog page ${page} has no items array`);

    const newItems = items.filter((item) => {
      const slug = typeof item?.slug === "string" ? item.slug.trim() : "";
      if (!slug) return true;
      if (seenSlugs.has(slug)) return false;
      seenSlugs.add(slug);
      return true;
    });
    itemsCollected.push(...newItems);
    rawCount += items.length;

    const hasNext = resolveHasNext(pagination, page, items.length);
    if (!hasNext) {
      const total = pagination?.total_items;
      if (Number.isInteger(total) && rawCount < total) {
        throw new Error(`Blog API reported ${total} items but only ${rawCount} were received`);
      }
      return itemsCollected;
    }
    if (items.length === 0) throw new Error(`Blog page ${page} is empty but more pages are reported`);
    if (newItems.length === 0) throw new Error(`Blog page ${page} repeated already-seen items`);
  }
  throw new Error(`Blog pagination exceeded ${MAX_BLOG_PAGES} pages`);
}

export async function fetchAllBlogEntries(fetchPage, now = Date.now(), signal) {
  const items = await fetchAllPublishedBlogItems(fetchPage, signal);
  return blogItemsToEntries(items, now);
}

function resolveHasNext(pagination, page, itemCount) {
  if (!pagination) return itemCount >= BLOG_PAGE_SIZE;
  const { has_next_page: flag, total_pages: totalPages } = pagination;
  if (totalPages !== undefined && totalPages !== null && (!Number.isInteger(totalPages) || totalPages < 0)) {
    throw new Error("Blog pagination has a malformed total_pages value");
  }
  if (totalPages > MAX_BLOG_PAGES) throw new Error(`Blog API reports ${totalPages} pages, above the ${MAX_BLOG_PAGES} page safety cap`);
  const fromTotal = Number.isInteger(totalPages) ? page < totalPages : undefined;
  const fromFlag = typeof flag === "boolean" ? flag : undefined;
  if (fromTotal !== undefined && fromFlag !== undefined && fromTotal !== fromFlag) {
    throw new Error("Blog pagination metadata is contradictory");
  }
  if (fromFlag !== undefined) return fromFlag;
  if (fromTotal !== undefined) return fromTotal;
  return itemCount >= BLOG_PAGE_SIZE;
}

/**
 * Build the full sitemap. The /blog listing gets no lastmod: article deletions or unpublishing change
 * the listing without moving any article timestamp, so its true modification date cannot be established.
 * @returns {Promise<{ xml: string, counts: object }>}
 */
export async function generateSitemap(fetchPage, now = Date.now(), signal) {
  const blogEntries = await fetchAllBlogEntries(fetchPage, now, signal);
  const staticEntries = getStaticEntries();
  const entries = dedupeEntries([
    ...staticEntries,
    { loc: toCanonicalUrl("/blog") },
    ...getDoctorEntries(),
    ...blogEntries,
  ]);
  return {
    xml: buildSitemapXml(entries),
    counts: { total: entries.length, static: staticEntries.length + 1, doctors: getDoctorEntries().length, blogs: blogEntries.length },
  };
}
