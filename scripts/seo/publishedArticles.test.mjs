import { describe, expect, it, vi } from "vitest";
import { fetchAllPublishedArticles } from "./lib/publishedArticles.mjs";

function pageOf(page, totalItems, totalPages, items) {
  return { items, pagination: { page, limit: 100, total_items: totalItems, total_pages: totalPages, has_next_page: page < totalPages } };
}

describe("complete published article inventory", () => {
  it("fetches articles beyond the old 200-slug initial generation limit", async () => {
    const all = Array.from({ length: 205 }, (_, i) => ({ id: String(i + 1), slug: `article-${i + 1}`, status: "published" }));
    const fetchPage = vi.fn(async (page, limit) => {
      const start = (page - 1) * limit;
      return pageOf(page, all.length, 3, all.slice(start, start + limit));
    });

    const result = await fetchAllPublishedArticles(fetchPage);
    expect(result).toHaveLength(205);
    expect(result.at(-1).slug).toBe("article-205");
    expect(fetchPage.mock.calls).toEqual([[1, 100], [2, 100], [3, 100]]);
  });

  it("fails explicitly when complete pagination is unavailable", async () => {
    await expect(fetchAllPublishedArticles(async () => ({ items: [{ slug: "one" }], pagination: null }))).rejects.toThrow(/incomplete pagination/);
  });

  it("fails instead of accepting a truncated response", async () => {
    await expect(fetchAllPublishedArticles(async () => pageOf(1, 3, 1, [{ slug: "one" }]))).rejects.toThrow(/reported 3 items but returned 1/);
  });

  it("rejects duplicate slugs across pages", async () => {
    const fetchPage = async page => page === 1
      ? pageOf(1, 2, 2, [{ slug: "same" }])
      : pageOf(2, 2, 2, [{ slug: "same" }]);
    await expect(fetchAllPublishedArticles(fetchPage)).rejects.toThrow(/repeated slug same/);
  });
});
