import { getArticleTreatmentRelationship } from "@/lib/seo/contentRelationships";

/**
 * Pure helpers that derive sidebar data (categories, recent, related) from the
 * already-fetched list of published blogs. No extra API calls are needed.
 */

export function getBlogCategory(blog) {
  return (blog?.categoryLabel || blog?.hero?.category || "").trim();
}

function publishedTime(blog) {
  const time = new Date(blog?.hero?.publishedAt || 0).valueOf();
  return Number.isNaN(time) ? 0 : time;
}

function uniqueBySlug(blogs) {
  const seen = new Set();
  return blogs.filter((blog) => {
    if (!blog?.slug || seen.has(blog.slug)) return false;
    seen.add(blog.slug);
    return true;
  });
}

function isPublishedCandidate(blog) {
  return Boolean(blog?.slug) && (!blog.status || blog.status === "published") && blog.deleted !== true && blog.isDeleted !== true;
}

function uniqueEligible(blogs, currentSlug) {
  return uniqueBySlug((Array.isArray(blogs) ? blogs : []).filter(blog => isPublishedCandidate(blog) && blog.slug !== currentSlug));
}

/** All published blogs, including the one being viewed. */
export function collectPublishedBlogs(currentBlog, suggestedBlogs = []) {
  const others = Array.isArray(suggestedBlogs) ? suggestedBlogs : [];
  return uniqueBySlug([currentBlog, ...others].filter(Boolean));
}

export function buildCategoryList(blogs, maxItems = 8) {
  const counts = new Map();
  blogs.forEach((blog) => {
    const name = getBlogCategory(blog);
    if (!name) return;
    const key = name.toLowerCase();
    const entry = counts.get(key) || { name, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  });
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, Math.max(1, maxItems));
}

export function buildRecentBlogs(currentBlog, suggestedBlogs = [], maxItems = 6) {
  const others = Array.isArray(suggestedBlogs) ? suggestedBlogs : [];
  return uniqueEligible(others, currentBlog?.slug)
    .sort((a, b) => publishedTime(b) - publishedTime(a))
    .slice(0, Math.max(1, maxItems));
}

/** Blogs the author hand-picked in the admin panel, in the order they were picked. Unpublished/missing ones are skipped. */
export function buildPickedRelatedBlogs(currentBlog, suggestedBlogs = [], maxItems = 4) {
  const picked = Array.isArray(currentBlog?.relatedBlogIds) ? currentBlog.relatedBlogIds : [];
  if (!picked.length) return [];
  const others = Array.isArray(suggestedBlogs) ? suggestedBlogs : [];
  const byId = new Map(others.filter((blog) => blog?.slug && blog.slug !== currentBlog?.slug).map((blog) => [String(blog.id), blog]));
  return picked.map((id) => byId.get(String(id))).filter(Boolean).slice(0, Math.max(1, maxItems));
}

/** Same-category blogs, newest first. */
export function buildSameCategoryBlogs(currentBlog, suggestedBlogs = [], maxItems = 4) {
  const category = getBlogCategory(currentBlog).toLowerCase();
  if (!category) return [];
  return buildRecentBlogs(currentBlog, suggestedBlogs, Number.MAX_SAFE_INTEGER)
    .filter((blog) => getBlogCategory(blog).toLowerCase() === category)
    .slice(0, Math.max(1, maxItems));
}

/** Related = the author's picks; when none are usable, fall back to blogs in the same category. */
export function buildRelatedBlogs(currentBlog, suggestedBlogs = [], maxItems = 4) {
  if (!currentBlog?.slug) return [];
  const eligible = uniqueEligible(suggestedBlogs, currentBlog.slug);
  const byId = new Map(eligible.filter(blog => blog.id != null).map(blog => [String(blog.id), blog]));
  const addUnique = (target, source) => {
    const seen = new Set(target.map(blog => blog.slug));
    for (const blog of source) if (blog?.slug && !seen.has(blog.slug)) { target.push(blog); seen.add(blog.slug); }
    return target;
  };

  // Existing CMS-selected relationships are the highest-priority editorial signal.
  const cmsPicks = (Array.isArray(currentBlog.relatedBlogIds) ? currentBlog.relatedBlogIds : [])
    .map(id => byId.get(String(id))).filter(Boolean);
  const primaryTreatment = getArticleTreatmentRelationship(currentBlog.slug)?.treatment;
  // Preserve the existing CMS editorial order and don't invent extra topical peers for an
  // article that has no verified registry relationship.
  if (cmsPicks.length && !primaryTreatment) return cmsPicks.slice(0, Math.max(1, maxItems));
  const ranked = addUnique([], cmsPicks);

  // The reviewed frontend registry adds a deterministic treatment-topic fallback when CMS picks are absent.
  if (primaryTreatment) {
    const sameTreatment = eligible
      .filter(blog => getArticleTreatmentRelationship(blog.slug)?.treatment === primaryTreatment)
      .sort((a, b) => publishedTime(b) - publishedTime(a));
    addUnique(ranked, sameTreatment);
  }

  // Free-text categories/tags are a lower-priority fallback and are only used when they are present.
  const topicValues = new Set([getBlogCategory(currentBlog), ...(currentBlog.tags || [])].map(value => String(value?.name || value || "").trim().toLowerCase()).filter(Boolean));
  if (topicValues.size) {
    const sameTopic = eligible.filter(blog => {
      const candidateTopics = [getBlogCategory(blog), ...(blog.tags || [])].map(value => String(value?.name || value || "").trim().toLowerCase()).filter(Boolean);
      return candidateTopics.some(topic => topicValues.has(topic));
    }).sort((a, b) => publishedTime(b) - publishedTime(a));
    addUnique(ranked, sameTopic);
  }

  return ranked.slice(0, Math.max(1, maxItems));
}

/** Keep article-card data compact; never serialize CMS bodies or template payloads for suggestions. */
export function toSuggestedBlogCard(blog) {
  if (!isPublishedCandidate(blog)) return null;
  return {
    id: blog.id == null ? blog.slug : String(blog.id),
    slug: blog.slug,
    status: blog.status || "published",
    categoryLabel: getBlogCategory(blog),
    hero: {
      title: blog.hero?.title || "",
      excerpt: blog.hero?.excerpt || "",
      coverImage: blog.hero?.coverImage || "",
      coverImageAlt: blog.hero?.coverImageAlt || "",
      category: getBlogCategory(blog),
      publishedAt: blog.hero?.publishedAt || "",
    },
  };
}

/**
 * Listing-card projection for /blog. Explicit allow-list of exactly the fields the listing (cards, sidebar, schema and
 * category filter) reads, in the same shape as the adapted article so existing components are unchanged. Article bodies,
 * block trees, template config, raw CMS JSON, media metadata, and SEO/banner payloads are never serialised for the listing.
 */
export function toListingBlogCard(blog) {
  if (!blog || typeof blog.slug !== "string" || !blog.slug) return null;
  return {
    id: blog.id == null ? blog.slug : String(blog.id),
    slug: blog.slug,
    hero: {
      title: blog.hero?.title || "",
      excerpt: blog.hero?.excerpt || "",
      coverImage: blog.hero?.coverImage || "",
      category: blog.hero?.category || "",
      publishedAt: blog.hero?.publishedAt || "",
      author: { name: blog.hero?.author?.name || "" },
    },
  };
}

export function formatBlogDate(value) {
  const date = value && new Date(value);
  return date && !Number.isNaN(date.valueOf())
    ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date)
    : "";
}
