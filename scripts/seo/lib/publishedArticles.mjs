const PAGE_SIZE = 100;
const MAX_PAGES = 100;

/** Retrieve the complete published collection from the paginated public API. */
export async function fetchAllPublishedArticles(fetchPage, { pageSize = PAGE_SIZE, maxPages = MAX_PAGES } = {}) {
  if (typeof fetchPage !== "function") throw new TypeError("fetchPage must be a function");
  const articles = [];
  const seenSlugs = new Set();
  let expectedTotal;

  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page, pageSize);
    const items = result?.items;
    const pagination = result?.pagination;
    if (!Array.isArray(items)) throw new Error(`Published article page ${page} has no items array`);
    if (!pagination || !Number.isInteger(pagination.total_pages) || pagination.total_pages < 1 || !Number.isInteger(pagination.total_items) || pagination.total_items < 0 || typeof pagination.has_next_page !== "boolean") {
      throw new Error(`Published article page ${page} has incomplete pagination metadata`);
    }
    if (pagination.page !== undefined && pagination.page !== page) throw new Error(`Published article page mismatch: requested ${page}, received ${pagination.page}`);
    if (pagination.total_pages > maxPages) throw new Error(`Published article inventory exceeds the ${maxPages} page safety cap`);
    if (expectedTotal === undefined) expectedTotal = pagination.total_items;
    if (pagination.total_items !== expectedTotal) throw new Error("Published article total_items changed during pagination");
    const expectedNext = page < pagination.total_pages;
    if (pagination.has_next_page !== expectedNext) throw new Error("Published article pagination metadata is contradictory");
    if (items.length === 0 && expectedNext) throw new Error(`Published article page ${page} is empty before the final page`);

    for (const article of items) {
      const slug = typeof article?.slug === "string" ? article.slug.trim() : "";
      if (!slug) throw new Error(`Published article page ${page} contains an article without a slug`);
      if (article.status && article.status !== "published") throw new Error(`Published article inventory included non-published slug ${slug}`);
      if (seenSlugs.has(slug)) throw new Error(`Published article inventory repeated slug ${slug}`);
      seenSlugs.add(slug);
      articles.push(article);
    }

    if (!expectedNext) {
      if (articles.length !== expectedTotal) throw new Error(`Published article API reported ${expectedTotal} items but returned ${articles.length}`);
      return articles;
    }
  }
  throw new Error(`Published article inventory exceeded ${maxPages} pages`);
}
