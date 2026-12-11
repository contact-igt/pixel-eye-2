#!/usr/bin/env node
/** Local, read-only SEO crawl of a built Pixel Eye site. */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fetchAllPublishedArticles } from './lib/publishedArticles.mjs';

const BASE = (process.env.SEO_VERIFY_BASE_URL || 'http://localhost:3001').replace(/\/$/, '');
const ORIGIN = 'https://www.pixeleyehospitals.com';
const OUT = resolve('docs/seo/validation');
const CONCURRENCY = 5;
const TIMEOUT_MS = 12000;
const BLOG_API_BASE = (process.env.SEO_VERIFY_BLOG_API_BASE_URL || process.env.NEXT_PUBLIC_PROD_API_URL || 'https://pixel-eye-blog-production.up.railway.app/api/v1').replace(/\/$/, '');

function assert(condition, message) { if (!condition) throw new Error(message); }
function decodeXml(s) { return s.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'"); }
function parseSitemap(xml) {
  assert(!/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-f]+;)/i.test(xml), 'Malformed XML entity in sitemap');
  const tokens = [...xml.matchAll(/<\?[^?]*\?>|<!--[\s\S]*?-->|<![^>]*>|<[^>]+>/g)].map(m => m[0]);
  const stack = [];
  for (const token of tokens) {
    if (/^<\?|^<!--|^<!/i.test(token) || /^<[^>]+\/>$/.test(token)) continue;
    const close = token.match(/^<\/([\w:.-]+)\s*>$/);
    const open = token.match(/^<([\w:.-]+)(?:\s[^>]*)?>$/);
    if (close) assert(stack.pop() === close[1], `Malformed sitemap XML closing tag: ${close[1]}`);
    else if (open) stack.push(open[1]);
    else throw new Error(`Malformed sitemap XML token: ${token.slice(0, 80)}`);
  }
  assert(stack.length === 0, `Malformed sitemap XML: unclosed ${stack.at(-1)}`);
  assert(/<urlset\b/i.test(xml) && /<\/urlset\s*>/i.test(xml), 'Sitemap XML root is not urlset');
  const urls = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map(m => decodeXml(m[1].trim()));
  for (const url of urls) assert(new URL(url).origin === ORIGIN, `Sitemap URL has unapproved origin: ${url}`);
  return urls;
}
function textOf(s) { return s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim(); }
function attr(tag, name) { const re = new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'); return tag.match(re)?.[2]?.replaceAll('&amp;', '&'); }
function tags(html, name) { return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(x => x[0]); }
function canonicalPath(raw) { const u = new URL(raw, ORIGIN); return u.pathname.replace(/\/$/, '') || '/'; }
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) { const i = next++; if (i >= items.length) return; out[i] = await fn(items[i], i); }
  }));
  return out;
}
async function get(url, { follow = 'manual' } = {}) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetch(url, { redirect: follow, signal: controller.signal, headers: { 'user-agent': 'PixelEyeLocalSeoAudit/1.0' } }); }
  finally { clearTimeout(timer); }
}
async function independentRoutes() {
  const [pageMeta, doctors, prerender] = await Promise.all([
    readFile('src/lib/seo/pageMeta.js', 'utf8'), readFile('src/constant/doctorProfiles.js', 'utf8'),
    readFile('.next/prerender-manifest.json', 'utf8').then(JSON.parse),
  ]);
  const statics = [...pageMeta.matchAll(/^\s*"(\/[^\"]*)"\s*:\s*\{/gm)].map(m => m[1]);
  const doctorIds = [...doctors.matchAll(/^\s*id:\s*"([a-z0-9-]+)"/gm)].map(m => m[1]);
  const apiArticles = await fetchAllPublishedArticles(async (page, limit) => {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const endpoint = new URL(`${BLOG_API_BASE}/public/blogs`);
      endpoint.searchParams.set('page', String(page)); endpoint.searchParams.set('limit', String(limit));
      const response = await fetch(endpoint, { signal: controller.signal, headers: { 'user-agent': 'PixelEyeLocalSeoAudit/1.0' } });
      if (!response.ok) throw new Error(`Published article API returned HTTP ${response.status} for page ${page}`);
      const payload = await response.json();
      if (payload?.success !== true || !Array.isArray(payload?.data?.items)) throw new Error(`Published article API payload invalid for page ${page}`);
      return { items: payload.data.items, pagination: payload.data.pagination };
    } finally { clearTimeout(timer); }
  });
  const publishedBlogPaths = apiArticles.map(article => `/blog/${article.slug}`);
  const prerenderedBlogPaths = Object.keys(prerender.routes || {}).filter(p => p.startsWith('/blog/') && p !== '/blog');
  const fallbackBlockingBlogPaths = publishedBlogPaths.filter(path => !prerenderedBlogPaths.includes(path));
  assert(statics.includes('/') && doctorIds.length, 'Independent source route inventory could not be derived');
  return { paths: [...new Set([...statics, '/blog', ...doctorIds.map(id => `/doctors/${id}`), ...publishedBlogPaths])].sort(), apiArticleCount: apiArticles.length, fallbackBlockingBlogPaths };
}
function extractJsonLd(html) {
  return [...html.matchAll(/<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)].map(m => JSON.parse(m[1]));
}
function graphNodes(value) {
  if (!value || typeof value !== 'object') return [];
  return Array.isArray(value['@graph']) ? value['@graph'] : [value];
}

assert(Number.isFinite(new URL(BASE).port ? Number(new URL(BASE).port) : 443), 'Invalid SEO_VERIFY_BASE_URL');
const independent = await independentRoutes();
const expected = independent.paths;
const smoke = await get(`${BASE}/`);
assert(smoke.status === 200, `Homepage smoke check failed: ${smoke.status}`);
const smokeHtml = await smoke.text();
assert(/<title\b/i.test(smokeHtml), 'Homepage smoke check has no title');

const sitemapResponse = await get(`${BASE}/sitemap.xml`);
const sitemapXml = await sitemapResponse.text();
const sitemapUrls = parseSitemap(sitemapXml);
const sitemapPaths = sitemapUrls.map(canonicalPath);
const sitemapDuplicates = sitemapPaths.filter((p, i) => sitemapPaths.indexOf(p) !== i);
const sitemapMissing = expected.filter(p => !sitemapPaths.includes(p));
const sitemapUnexpected = sitemapPaths.filter(p => !expected.includes(p));

const routes = await mapLimit(expected, CONCURRENCY, async path => {
  const url = `${BASE}${path === '/' ? '/' : path}`;
  try {
    const response = await get(url);
    const html = await response.text();
    const title = textOf(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
    const meta = tags(html, 'meta');
    const desc = meta.find(t => (attr(t, 'name') || '').toLowerCase() === 'description');
    const robots = meta.find(t => (attr(t, 'name') || '').toLowerCase() === 'robots');
    const canonicalTag = tags(html, 'link').find(t => (attr(t, 'rel') || '').toLowerCase().split(/\s+/).includes('canonical'));
    const ogUrlTag = meta.find(t => (attr(t, 'property') || '').toLowerCase() === 'og:url');
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    const scripts = extractJsonLd(html);
    const nodes = scripts.flatMap(graphNodes);
    const canon = canonicalTag ? attr(canonicalTag, 'href') : '';
    const issues = [];
    if (response.status !== 200) issues.push(`HTTP_${response.status}`);
    if (!title) issues.push('MISSING_TITLE');
    if (tags(html, 'title').length !== 1) issues.push(`TITLE_COUNT_${tags(html, 'title').length}`);
    if (!desc || !attr(desc, 'content')) issues.push('MISSING_DESCRIPTION');
    if (!canon || !canon.startsWith(`${ORIGIN}/`)) issues.push('INVALID_CANONICAL');
    if (canon && canonicalPath(canon) !== path) issues.push('CANONICAL_PATH_MISMATCH');
    if (!robots || !/index\s*,\s*follow/i.test(attr(robots, 'content') || '')) issues.push('NON_INDEXABLE_META');
    if (/noindex|nofollow/i.test(response.headers.get('x-robots-tag') || '')) issues.push('RESTRICTIVE_X_ROBOTS_TAG');
    if (!sitemapPaths.includes(path)) issues.push('NOT_IN_SITEMAP');
    if (ogUrlTag && attr(ogUrlTag, 'content') !== canon) issues.push('OG_URL_CANONICAL_MISMATCH');
    if (new URL(url).pathname !== path) issues.push('REQUEST_PATH_MISMATCH');
    if (scripts.length !== 1) issues.push(`JSONLD_SCRIPT_COUNT_${scripts.length}`);
    if (path !== '/' && path !== '/blog' && !path.startsWith('/blog/') && scripts.length === 1 && !nodes.length) issues.push('EMPTY_JSONLD');
    for (const node of nodes) {
      for (const key of ['@id', 'url']) if (typeof node[key] === 'string' && /^https?:/.test(node[key]) && !node[key].startsWith(ORIGIN)) issues.push(`NON_PRODUCTION_SCHEMA_${key}`);
      if (typeof node.image === 'string' && !/^https:\/\//i.test(node.image)) issues.push('UNSAFE_SCHEMA_IMAGE');
      if (node.reviewedBy || node.lastReviewed) issues.push('REVIEW_ATTRIBUTION_REQUIRES_PROVENANCE_AUDIT');
      const list = node.mainEntity?.itemListElement;
      if (Array.isArray(list)) {
        const positions = list.map(entry => entry.position);
        if (positions.some((position, index) => position !== index + 1)) issues.push('ITEMLIST_INVALID_POSITIONS');
        const itemUrls = list.map(entry => entry.url).filter(Boolean);
        if (new Set(itemUrls).size !== itemUrls.length) issues.push('ITEMLIST_DUPLICATE_URLS');
        if (itemUrls.some(item => !item.startsWith(`${ORIGIN}/`))) issues.push('ITEMLIST_NON_PRODUCTION_URL');
      }
    }
    const links = [];
    for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const href = attr(`<a ${m[1]}>`, 'href'); if (!href) continue;
      let target; try { target = new URL(href, ORIGIN); } catch { continue; }
      if (target.origin !== ORIGIN) continue;
      const anchor = textOf(m[2]) || attr(`<a ${m[1]}>`, 'aria-label') || attr(`<a ${m[1]}>`, 'title') || '';
      links.push({ source: `${ORIGIN}${path}`, destination: `${target.origin}${target.pathname}${target.search}`, path: target.pathname, anchor, context: target.pathname === '/appointment' ? 'appointment' : /header|nav/i.test(m[1]) ? 'navigation-or-unknown' : 'content-or-unknown' });
    }
    const images = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => ({ page: `${ORIGIN}${path}`, src: attr(m[0], 'src') || attr(m[0], 'srcset') || '', alt: attr(m[0], 'alt'), role: attr(m[0], 'role') || '', className: attr(m[0], 'class') || '' }));
    return { path, url: `${ORIGIN}${path}`, status: response.status, title, description: desc ? attr(desc, 'content') : '', canonical: canon, robots: robots ? attr(robots, 'content') : '', xRobotsTag: response.headers.get('x-robots-tag'), ogUrl: ogUrlTag ? attr(ogUrlTag, 'content') : '', h1Count, jsonLdScriptCount: scripts.length, jsonLd: scripts, entityTypes: nodes.flatMap(n => Array.isArray(n['@type']) ? n['@type'] : n['@type'] ? [n['@type']] : []), entityIds: nodes.map(n => n['@id']).filter(Boolean), links, images, issues };
  } catch (error) { return { path, url: `${ORIGIN}${path}`, status: 0, issues: [`FETCH_ERROR:${error.message}`], links: [], jsonLd: [] }; }
});

const allLinks = routes.flatMap(r => r.links || []);
const sourcePagesByTarget = new Map();
for (const link of allLinks) {
  const set = sourcePagesByTarget.get(link.path) || new Set();
  set.add(link.source); sourcePagesByTarget.set(link.path, set);
}
const destinations = [...new Set(allLinks.map(l => l.path).filter(p => p.startsWith('/')))].sort();
const checkedLinks = await mapLimit(destinations, CONCURRENCY, async path => {
  try {
    const res = await get(`${BASE}${path}`);
    let finalUrl = `${BASE}${path}`; let status = res.status; let redirect = null;
    if (status >= 300 && status < 400) {
      redirect = res.headers.get('location');
      const followed = await get(`${BASE}${path}`, { follow: 'follow' }); status = followed.status; finalUrl = followed.url;
    }
    const canonicalOriginPath = canonicalPath(finalUrl.replace(BASE, ORIGIN));
    return { path, status, redirect, finalUrl: finalUrl.replace(BASE, ORIGIN), canonicalDestination: canonicalOriginPath, isRedirect: Boolean(redirect), canonicalPathChanged: canonicalOriginPath !== path };
  } catch (error) { return { path, status: 0, error: error.message }; }
});
const linkMap = new Map(checkedLinks.map(x => [x.path, x]));
const internalLinks = allLinks.map(l => ({
  ...l,
  ...linkMap.get(l.path),
  sourcePageCountForDestination: sourcePagesByTarget.get(l.path)?.size || 0,
  context: l.path === '/appointment' ? 'appointment' : (sourcePagesByTarget.get(l.path)?.size || 0) >= Math.ceil(routes.length * 0.75) ? 'sitewide-likely-by-repetition' : 'page-specific-or-unclassified',
}));
const inbound = new Map(); for (const l of internalLinks) inbound.set(l.path, (inbound.get(l.path) || 0) + 1);
const orphanCandidates = expected.filter(p => p !== '/' && !inbound.has(p));

const specialPaths = ['/thank-you', '/newsletter/resubscribe', '/newsletter/unsubscribe', '/newsletter/verify', '/doctors/__seo_invalid_slug__', '/blog/__seo_invalid_slug__', '/service/__seo_invalid_route__', '/404', '/robots.txt'];
const special = await mapLimit(specialPaths, CONCURRENCY, async path => {
  const res = await get(`${BASE}${path}`); const body = path === '/robots.txt' ? await res.text() : '';
  const html = path === '/robots.txt' ? '' : await res.text();
  const robotMeta = tags(html, 'meta').find(t => (attr(t, 'name') || '').toLowerCase() === 'robots');
  return { path, status: res.status, xRobotsTag: res.headers.get('x-robots-tag'), robotsMeta: robotMeta ? attr(robotMeta, 'content') : null, jsonLdScriptCount: extractJsonLd(html).length, robotsText: body || undefined };
});

const routeInventory = { generatedAt: new Date().toISOString(), baseUrl: BASE, canonicalOrigin: ORIGIN, expectedSource: ['src/lib/seo/pageMeta.js', 'src/constant/doctorProfiles.js', `${BLOG_API_BASE}/public/blogs (complete validated pagination)`, '.next/prerender-manifest.json (used to measure fallback: blocking article routes)'], publishedApiArticleCount: independent.apiArticleCount, fallbackBlockingBlogPaths: independent.fallbackBlockingBlogPaths, expectedCount: expected.length, sitemapCount: sitemapPaths.length, missing: sitemapMissing, unexpected: sitemapUnexpected, duplicatePaths: sitemapDuplicates, routes };
const structuredData = { generatedAt: routeInventory.generatedAt, canonicalOrigin: ORIGIN, pages: routes.map(({ path, jsonLd, entityTypes, entityIds, issues }) => ({ path, jsonLd, entityTypes, entityIds, issues })) };
const internalLinkInventory = { generatedAt: routeInventory.generatedAt, sourcePageCount: routes.length, linkCount: internalLinks.length, uniqueDestinations: checkedLinks.length, links: internalLinks, orphanCandidates };
const imageInventory = { generatedAt: routeInventory.generatedAt, images: routes.flatMap(r => r.images || []).map(image => ({ ...image, informativeOrDecorative: 'requires visual review', proposedAlt: null, approval: 'content-owner review if current alt is inaccurate or generic' })) };
const errors = [...routes.flatMap(r => (r.issues || []).map(issue => `${r.path}:${issue}`)), ...sitemapMissing.map(p => `SITEMAP_MISSING:${p}`), ...sitemapUnexpected.map(p => `SITEMAP_UNEXPECTED:${p}`), ...sitemapDuplicates.map(p => `SITEMAP_DUPLICATE:${p}`), ...(sitemapResponse.status !== 200 ? [`SITEMAP_HTTP_${sitemapResponse.status}`] : []), ...checkedLinks.filter(l => l.status >= 400 || l.status === 0).map(l => `BROKEN_LINK:${l.path}:${l.status}`)];
await mkdir(OUT, { recursive: true });
await Promise.all([
  writeFile(resolve(OUT, 'route-inventory.json'), JSON.stringify({ ...routeInventory, special }, null, 2)),
  writeFile(resolve(OUT, 'structured-data-inventory.json'), JSON.stringify(structuredData, null, 2)),
  writeFile(resolve(OUT, 'internal-link-inventory.json'), JSON.stringify(internalLinkInventory, null, 2)),
  writeFile(resolve(OUT, 'image-alt-inventory.json'), JSON.stringify(imageInventory, null, 2)),
  writeFile(resolve(OUT, 'seo-verification-summary.json'), JSON.stringify({ generatedAt: routeInventory.generatedAt, sitemapStatus: sitemapResponse.status, expectedCount: expected.length, sitemapCount: sitemapPaths.length, routeIssueCount: errors.length, errors, special }, null, 2)),
]);
console.log(`SEO verification: ${errors.length ? 'ISSUES FOUND' : 'PASS'}`);
console.log(`Routes: ${routes.length} expected / ${sitemapPaths.length} sitemap; ${routes.filter(r => r.status === 200).length} HTTP 200; ${errors.length} blocking/issues.`);
console.log(`Internal links: ${internalLinks.length} links to ${checkedLinks.length} unique targets; ${checkedLinks.filter(l => l.isRedirect).length} redirected targets; ${orphanCandidates.length} orphan candidates.`);
console.log(`Artifacts: ${OUT}`);
if (errors.length) { for (const error of errors) console.log(`- ${error}`); process.exitCode = 1; }
