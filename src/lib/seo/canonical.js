/**
 * canonical.js
 * ────────────
 * Single source of truth for the site origin and canonical URL generation.
 * The origin comes from trusted configuration only (never from request Host
 * headers). Query strings and fragments are dropped unless explicitly
 * allow-listed, so tracking parameters never create separate canonical pages.
 */

export const DEFAULT_SITE_URL = "https://www.pixeleyehospitals.com";
/** Canonicals, sitemap and schema @ids may only ever use these origins (no other requirement is verified). */
export const APPROVED_ORIGINS = [DEFAULT_SITE_URL];

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$|\.(localhost|local|test|internal)$/i;

/**
 * Accepts only a public https origin. Anything else (http, localhost, malformed, with credentials)
 * falls back to the production origin, so a mis-set NEXT_PUBLIC_SITE_URL can never leak into
 * canonicals or the sitemap.
 */
export function resolveSiteOrigin(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || LOCAL_HOST.test(url.hostname)) {
      return DEFAULT_SITE_URL;
    }
    // A public https origin is not necessarily THE approved origin: only the approved one is accepted.
    if (!APPROVED_ORIGINS.includes(url.origin)) return DEFAULT_SITE_URL;
    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_URL = resolveSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL);

/** Normalise a pathname: single leading slash, no duplicate slashes, no trailing slash (except root). */
export function normalizePathname(pathname = "/") {
  const collapsed = `/${String(pathname).replace(/\/{2,}/g, "/").replace(/^\/+/, "")}`;
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, "") : "/";
}

/**
 * Build the absolute canonical URL for a path or URL.
 * Only the pathname is used from absolute inputs; the origin is always SITE_URL.
 * @param {string} pathOrUrl
 * @param {{ allowQuery?: string[] }} [options] query keys that are meaningful and must be preserved
 */
export function toCanonicalUrl(pathOrUrl = "/", { allowQuery = [] } = {}) {
  let parsed;
  try {
    parsed = new URL(String(pathOrUrl), `${SITE_URL}/`);
  } catch {
    parsed = new URL(`${SITE_URL}/`);
  }
  const pathname = normalizePathname(decodeSafe(parsed.pathname));
  const kept = allowQuery
    .filter((key) => parsed.searchParams.has(key))
    .sort()
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(parsed.searchParams.get(key))}`);
  const encodedPath = pathname.split("/").map(encodeURIComponent).join("/");
  return `${SITE_URL}${encodedPath}${kept.length ? `?${kept.join("&")}` : ""}`;
}

function decodeSafe(value) {
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

/** Absolute URL for an asset path (e.g. og:image). Absolute http(s) URLs are returned unchanged. */
export function toAbsoluteUrl(pathOrUrl) {
  if (typeof pathOrUrl !== "string" || !pathOrUrl.trim()) return undefined;
  const value = pathOrUrl.trim();
  // Protocol-relative URLs are ambiguous; only same-site paths and explicit https URLs are accepted.
  if (value.startsWith("//")) return undefined;
  try {
    const url = new URL(value, `${SITE_URL}/`);
    // Rejects javascript:, data:, vbscript:, file:, http: (mixed content) and credentialed URLs.
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/**
 * False on non-production deployments (Vercel preview/development) so they never become
 * indexable copies. Inlined at build time via next.config.mjs `env`.
 * Only an explicit production build is indexable; unknown environments fail closed.
 */
export function isIndexableEnvironment() {
  return process.env.NEXT_PUBLIC_SITE_INDEXABLE === "true";
}
