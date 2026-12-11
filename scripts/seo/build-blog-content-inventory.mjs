import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fetchAllPublishedArticles } from "./lib/publishedArticles.mjs";

const API_BASE = (process.env.SEO_VERIFY_BLOG_API_BASE_URL || process.env.NEXT_PUBLIC_PROD_API_URL || "https://pixel-eye-blog-production.up.railway.app/api/v1").replace(/\/$/, "");
const PUBLIC_ORIGIN = "https://www.pixeleyehospitals.com";
const REQUEST_TIMEOUT = 12000;

async function fetchPage(page, limit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const url = new URL(`${API_BASE}/public/blogs`);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", String(limit));
    const response = await fetch(url, { signal: controller.signal, headers: { "user-agent": "PixelEyePhase3ReadOnlyAudit/1.0" } });
    if (!response.ok) throw new Error(`Published blog API returned HTTP ${response.status} on page ${page}`);
    const payload = await response.json();
    if (payload?.success !== true || !Array.isArray(payload?.data?.items)) throw new Error(`Published blog API payload was invalid on page ${page}`);
    return { items: payload.data.items, pagination: payload.data.pagination };
  } finally { clearTimeout(timeout); }
}

function object(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") { try { const parsed = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}; } catch { return {}; } }
  return {};
}
function cleanText(html) { return String(html || "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim(); }
function headings(html) {
  return [...String(html || "").matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map(match => ({ level: Number(match[1]), text: cleanText(match[2]) })).filter(item => item.text);
}
function links(html) {
  return [...String(html || "").matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(match => {
    const href = match[1].match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] || "";
    let destination = href;
    try { const u = new URL(href, PUBLIC_ORIGIN); if (u.origin === PUBLIC_ORIGIN) destination = `${u.origin}${u.pathname}${u.search}${u.hash}`; } catch { /* record malformed source as-is */ }
    return { href, destination, anchorText: cleanText(match[2]), emptyAnchor: !cleanText(match[2]) };
  }).filter(link => link.href);
}
function pickHeroMeta(version) {
  const config = object(version?.blocks_json || version?.blocksJson);
  return { root: config, hero: object(config?.blocks?.hero) };
}
function collectHtml(value, output = new Set(), key = "") {
  if (typeof value === "string" && /html|content/i.test(key) && /<(?:h[1-6]|p|a|ul|ol|table)\b/i.test(value)) output.add(value);
  else if (Array.isArray(value)) value.forEach(item => collectHtml(item, output, key));
  else if (value && typeof value === "object") Object.entries(value).forEach(([childKey, child]) => collectHtml(child, output, childKey));
  return [...output];
}
function bylineEvidence(html, rawAuthor, hero) {
  const visibleAuthor = typeof rawAuthor?.name === "string" && rawAuthor.name.trim() && !/\badmin\b/i.test(rawAuthor.name);
  return {
    cmsAuthorType: rawAuthor?.role === "super_admin" || /\badmin\b/i.test(rawAuthor?.name || "") ? "internal-admin-account" : rawAuthor?.name ? "named-cms-author-needs-owner-confirmation" : "missing",
    cmsAuthorNameOmitted: true,
    visibleAuthorAttributionInApiHtml: Boolean(visibleAuthor && String(html || "").toLowerCase().includes(rawAuthor.name.toLowerCase())),
    reviewerName: typeof hero.reviewer?.name === "string" ? hero.reviewer.name : "",
    reviewerRole: typeof hero.reviewer?.credentials === "string" ? hero.reviewer.credentials : typeof hero.reviewer?.role === "string" ? hero.reviewer.role : "",
    reviewerEvidenceType: hero.reviewer?.name ? "reviewer-field-present-completion-unconfirmed" : "none",
    visibleReviewerAttributionInApiHtml: Boolean(hero.reviewer?.name && String(html || "").toLowerCase().includes(hero.reviewer.name.toLowerCase())),
    structuredReviewerPolicy: "omit unless completed review is independently confirmed",
  };
}

const rawArticles = await fetchAllPublishedArticles(fetchPage);
const articles = rawArticles.map(raw => {
  const version = raw.published_version || {};
  const { root, hero } = pickHeroMeta(version);
  const bodyFragments = collectHtml({ content_html: version.content_html || "", blocks: root });
  const body = bodyFragments.join("\n");
  const slug = String(raw.slug || "");
  const featured = raw.featured_media || {};
  const canonical = `${PUBLIC_ORIGIN}/blog/${encodeURIComponent(slug)}`;
  return {
    id: String(raw.id ?? ""),
    slug,
    publicUrl: canonical,
    visibleTitle: version.title || raw.title || "",
    seoTitle: version.seo_title || "",
    metaDescription: version.seo_description || "",
    excerpt: version.excerpt || raw.excerpt || "",
    category: hero.category || "",
    tags: Array.isArray(root.tags) ? root.tags : Array.isArray(raw.tags) ? raw.tags : [],
    template: version.template_key || "",
    headings: headings(body),
    articleHtmlSourceCount: bodyFragments.length,
    publicationDate: raw.published_at || "",
    modificationDate: raw.updated_at || "",
    publishedVersionDate: version.created_at || "",
    authorship: bylineEvidence(body, raw.author, hero),
    featuredImage: { url: featured.original_url || featured.url || "", filename: featured.original_file_name || "", altText: featured.alt_text ?? null, status: featured.status || "" },
    existingBodyLinks: links(body),
    suggestedReadIds: Array.isArray(root.related_blog_ids) ? root.related_blog_ids.map(String) : [],
    cmsCanonicalUrl: version.canonical_url || "",
    frontendCanonicalUrl: canonical,
    seoCanonicalDiffersFromFrontend: Boolean(version.canonical_url && version.canonical_url !== canonical),
    contentWordCount: cleanText(body).split(/\s+/).filter(Boolean).length,
    rawFieldsAvailable: { hasContentHtml: Boolean(body), hasCategory: Boolean(hero.category), hasTags: Array.isArray(root.tags) || Array.isArray(raw.tags), hasReviewerField: Boolean(hero.reviewer?.name), hasExplicitRelatedArticleIds: Array.isArray(root.related_blog_ids) },
  };
});

const date = new Date().toISOString();
const output = {
  generatedAt: date,
  source: { endpoint: `${API_BASE}/public/blogs`, pagination: { pageSize: 100, totalPagesFetched: Math.ceil(articles.length / 100), completeness: "validated against total_items and pagination metadata" }, articleCount: articles.length },
  privacy: "Internal CMS administrator name and email are omitted; only attribution provenance classification is retained.",
  articles,
};
const outPath = resolve("docs/seo/phase-3/blog-content-inventory.json");
await mkdir(resolve("docs/seo/phase-3"), { recursive: true });
await writeFile(outPath, JSON.stringify(output, null, 2));
console.log(`Wrote ${articles.length} complete published articles to ${outPath}`);
console.log(JSON.stringify({ slugs: articles.map(article => article.slug), articlesWithHeadings: articles.filter(article => article.headings.length).length, articlesWithBodyLinks: articles.filter(article => article.existingBodyLinks.length).length, articlesWithGenericAlt: articles.filter(article => article.featuredImage.altText === "hero-img").length, reviewersWithUnconfirmedStatus: articles.filter(article => article.authorship.reviewerEvidenceType !== "none").length }, null, 2));
