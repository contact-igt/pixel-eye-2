/**
 * apiService.js
 * ─────────────
 * Low-level fetch helpers for the pixeleye-blog-admin-backend public API.
 * All functions return plain data objects or null on failure — no throwing.
 */

import config from "./config.js";
import { UpstreamHttpError, withBoundedRetry } from "./boundedRetry.js";

const configuredApiBase = typeof config.api.base === 'string' ? config.api.base.trim() : '';
const API_BASE = configuredApiBase.startsWith('http://') || configuredApiBase.startsWith('https://') ? (configuredApiBase.endsWith('/') ? configuredApiBase.slice(0, -1) : configuredApiBase) : 'http://localhost:5000/api/v1';
const CLIENT_PUBLIC_ID = typeof config.clientPublicId === 'string' ? config.clientPublicId.trim() : '';

function publicClientPath(resource, suffix = '') {
  if (!CLIENT_PUBLIC_ID) throw new Error('NEXT_PUBLIC_CLIENT_PUBLIC_ID must be configured for public blog requests');
  // The current production API still serves the client-scoped legacy aliases. The
  // backend in this workspace also supports them and resolves the same public UUID.
  return `/public/${resource}${suffix}?client_public_id=${encodeURIComponent(CLIENT_PUBLIC_ID)}`;
}

function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : '/' + path;
  return typeof window === "undefined"
    ? API_BASE + normalizedPath
    : "/api/backend" + normalizedPath;
}

if (!API_BASE) {
  console.error("[apiService] ⚠️ API_BASE is undefined!");
  console.error("[apiService] ENV:", process.env.NEXT_PUBLIC_ENV);
  console.error("[apiService] config:", config);
}

/**
 * Fetch a single published blog by slug.
 * @param {string} slug
 * @returns {Promise<object|null>} raw API `data` payload or null
 */
export async function fetchBlogBySlug(slug) {
  try {
    const res = await fetch(apiUrl(publicClientPath('blogs', `/${encodeURIComponent(slug)}`)), {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json.success || !json.data) return null;
    return json.data;
  } catch (err) {
    console.error(`[apiService] fetchBlogBySlug(${slug}) failed:`, err);
    return null;
  }
}

/**
 * Fetch a single published blog by slug, distinguishing a genuinely missing article
 * from a temporary upstream failure. Used by getStaticProps so a transient API error
 * never turns a valid article into a cached 404.
 * @param {string} slug
 * @returns {Promise<{ status: "ok"|"not_found"|"error", data: object|null }>}
 */
export async function fetchBlogBySlugResult(slug) {
  try {
    return await withBoundedRetry(async () => {
      const res = await fetch(apiUrl(publicClientPath('blogs', `/${encodeURIComponent(slug)}`)), {
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 404) return { status: "not_found", data: null };
      // Transient statuses throw so the bounded retry can re-attempt; other statuses are final.
      if (!res.ok) {
        if (res.status === 408 || res.status === 425 || res.status === 429 || res.status >= 500) {
          throw new UpstreamHttpError(`Blog API responded with HTTP ${res.status}`, res.status);
        }
        return { status: "error", data: null };
      }
      const json = await res.json();
      if (!json.success || !json.data) return { status: "error", data: null };
      return { status: "ok", data: json.data };
    });
  } catch (err) {
    console.error(`[apiService] fetchBlogBySlugResult(${slug}) failed:`, err);
    return { status: "error", data: null };
  }
}

/**
 * Fetch one page of published blogs and THROW on any failure (used by the sitemap, which
 * must never mistake an upstream failure for an empty list).
 * @returns {Promise<{ items: object[], pagination: object|null }>}
 */
export async function fetchPublishedBlogsPage(page = 1, limit = 100, signal) {
  const timeout = AbortSignal.timeout(8000);
  const res = await fetch(apiUrl(`${publicClientPath('blogs')}&page=${page}&limit=${limit}`), {
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  if (!res.ok) throw new UpstreamHttpError(`Blog API responded with HTTP ${res.status}`, res.status);
  const json = await res.json();
  if (!json.success || !json.data) throw new Error("Blog API returned an unsuccessful payload");
  const items = Array.isArray(json.data) ? json.data : json.data.items;
  if (!Array.isArray(items)) throw new Error("Blog API payload has no items array");
  return { items, pagination: Array.isArray(json.data) ? null : json.data.pagination || null };
}

/**
 * Static-generation variant of fetchPublishedBlogsPage with a bounded retry (3 attempts, 8 s
 * timeout each, 0.4 s then 0.8 s backoff) for transient failures only. Still THROWS when the
 * upstream stays unavailable, so a build/ISR run never ships or caches an empty listing.
 * Not for the sitemap, which has its own deadline and cancellation budget.
 */
export function fetchPublishedBlogsPageResilient(page = 1, limit = 100) {
  return withBoundedRetry(() => fetchPublishedBlogsPage(page, limit));
}

/**
 * Fetch the published blog slugs used by getStaticPaths.
 * A valid empty response is allowed; a failed request must propagate so a build
 * cannot mistake an unavailable API for an empty published-blog inventory.
 * @returns {Promise<string[]>} array of slug strings
 */
export async function fetchPublishedBlogSlugs() {
  const { items } = await fetchPublishedBlogsPageResilient(1, 200);
  return items.map((blog) => blog.slug).filter(Boolean);
}

/**
 * Fetch a paginated list of published blogs (used for the listing page).
 * @param {number} page
 * @param {number} limit
 * @returns {Promise<object[]>} array of raw blog objects
 */
export async function fetchPublishedBlogs(page = 1, limit = 20) {
  try {
    const res = await fetch(apiUrl(`${publicClientPath('blogs')}&page=${page}&limit=${limit}`));
    if (!res.ok) return [];
    const json = await res.json();
    if (!json.success || !json.data) return [];
    const items = Array.isArray(json.data) ? json.data : (json.data.items || []);
    return items;
  } catch (err) {
    console.error("[apiService] fetchPublishedBlogs failed:", err);
    return [];
  }
}

/**
 * Low-level POST helper shared by the newsletter and feedback endpoints below.
 * Never throws — network failures are surfaced via `networkError: true` so
 * callers can render a controlled "server unavailable" state.
 * @param {string} path — path relative to API_BASE, e.g. "/public/newsletter/subscribe"
 * @param {object} body
 * @param {{ credentials?: boolean }} [options]
 * @returns {Promise<{ ok: boolean, status: number, message: string|null, data: any, networkError?: boolean }>}
 */
async function postJson(path, body, { credentials = false } = {}) {
  try {
    const res = await fetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      ...(credentials ? { credentials: "include" } : {}),
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return {
      ok: res.ok,
      status: res.status,
      message: (json && json.message) || null,
      data: (json && json.data) ?? null,
    };
  } catch (err) {
    console.error(`[apiService] POST ${path} failed:`, err);
    return { ok: false, status: 0, message: null, data: null, networkError: true };
  }
}

/**
 * Subscribe an email address to the newsletter. Never marks the reader as
 * subscribed here — the backend only sends a confirmation email; the reader
 * becomes "subscribed" after clicking the verification link.
 * @param {{ email: string, consent: boolean, consentVersion?: string, source?: string }} payload
 */
export async function subscribeToNewsletter({ email, consent, consentVersion = "v1", source = "blog_detail" }) {
  return postJson(publicClientPath('newsletter', '/subscribe'), {
    email,
    consent,
    consent_version: consentVersion,
    source,
  });
}

/**
 * Confirm a newsletter subscription using the token from the verification email link.
 * @param {string} token — raw token, never logged
 */
export async function verifyNewsletterSubscription(token) {
  return postJson(publicClientPath('newsletter', '/verify'), { token });
}

export async function confirmNewsletterResubscription(token) {
  return postJson(publicClientPath('newsletter', '/resubscribe/confirm'), { token });
}

/**
 * Unsubscribe using the token from an unsubscribe link. Only call this after
 * explicit reader confirmation — never automatically on page load.
 * @param {string} token — raw token, never logged
 */
export async function unsubscribeNewsletter(token) {
  return postJson(publicClientPath('newsletter', '/unsubscribe'), { token });
}

/**
 * Submit Yes/No feedback for a published blog post. Sent with credentials so
 * the backend's anonymous visitor cookie is set/read correctly.
 * @param {string} slug
 * @param {"yes"|"no"} responseValue
 */
export async function submitBlogFeedback(slug, responseValue) {
  return postJson(publicClientPath('blogs', `/${encodeURIComponent(slug)}/feedback`), { response: responseValue }, { credentials: true });
}
