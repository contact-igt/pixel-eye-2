import { describe, expect, it, vi } from "vitest";
import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";
import { STATIC_SITEMAP_ROUTES } from "./pageMeta";
import { blogItemsToEntries, buildSitemapXml, dedupeEntries, escapeXml, fetchAllBlogEntries, fetchAllPublishedBlogItems, generateSitemap, reliableLastmod } from "./sitemap";

const NOW = Date.parse("2026-12-09T00:00:00Z");
const blog = (slug, extra = {}) => ({ slug, status: "published", published_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-05T00:00:00.000Z", ...extra });

function pagedFetcher(pages) {
  return vi.fn(async (page) => {
    const items = pages[page - 1] || [];
    return { items, pagination: { page, total_pages: pages.length, has_next_page: page < pages.length } };
  });
}

describe("sitemap generation", () => {
  it("includes static, doctor and blog URLs", async () => {
    const { xml, counts } = await generateSitemap(pagedFetcher([[blog("a-post")]]), NOW);
    for (const route of STATIC_SITEMAP_ROUTES) {
      const loc = route === "/" ? "https://www.pixeleyehospitals.com/" : `https://www.pixeleyehospitals.com${route}`;
      expect(xml).toContain(`<loc>${loc}</loc>`);
    }
    for (const doctor of DOCTOR_PROFILES) expect(xml).toContain(`/doctors/${doctor.id}</loc>`);
    expect(xml).toContain("<loc>https://www.pixeleyehospitals.com/blog/a-post</loc>");
    expect(xml).toContain("<loc>https://www.pixeleyehospitals.com/blog</loc>");
    expect(counts.blogs).toBe(1);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  });

  it("reads every page of blog API results", async () => {
    const fetchPage = pagedFetcher([[blog("one")], [blog("two")], [blog("three")]]);
    const entries = await fetchAllBlogEntries(fetchPage, NOW);
    expect(entries.map((e) => e.loc.split("/").pop())).toEqual(["one", "two", "three"]);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it("includes all published articles beyond the former 200-slug static-generation limit", async () => {
    const all = Array.from({ length: 205 }, (_, index) => blog(`article-${index + 1}`));
    const fetchPage = vi.fn(async (page, limit) => {
      const start = (page - 1) * limit;
      const items = all.slice(start, start + limit);
      return { items, pagination: { page, total_pages: 3, total_items: all.length, has_next_page: page < 3 } };
    });

    const items = await fetchAllPublishedBlogItems(fetchPage);
    expect(items).toHaveLength(205);
    expect(items.at(-1).slug).toBe("article-205");
    expect(fetchPage.mock.calls).toEqual([[1, 100, undefined], [2, 100, undefined], [3, 100, undefined]]);
  });

  it("excludes drafts, unpublished and slug-less items", () => {
    const entries = blogItemsToEntries([blog("ok"), blog("draft", { status: "draft" }), blog("gone", { status: "unpublished" }), { status: "published" }, blog("a/b")], NOW);
    expect(entries.map((e) => e.loc)).toEqual(["https://www.pixeleyehospitals.com/blog/ok"]);
  });

  it("removes duplicate URLs and keeps the latest lastmod", () => {
    const out = dedupeEntries([{ loc: "https://x/a", lastmod: "2026-01-01T00:00:00.000Z" }, { loc: "https://x/a", lastmod: "2026-02-01T00:00:00.000Z" }, { loc: "https://x/b" }]);
    expect(out).toEqual([{ loc: "https://x/a", lastmod: "2026-02-01T00:00:00.000Z" }, { loc: "https://x/b" }]);
  });

  it("emits no duplicate <loc> in the final sitemap even if the API repeats a slug", async () => {
    const { xml } = await generateSitemap(pagedFetcher([[blog("dup"), blog("dup")]]), NOW);
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(new Set(locs).size).toBe(locs.length);
  });

  it("escapes XML special characters", () => {
    expect(escapeXml(`a&b<c>"d"'e'`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;");
    expect(buildSitemapXml([{ loc: "https://x/?a=1&b=2" }])).toContain("<loc>https://x/?a=1&amp;b=2</loc>");
  });

  it("uses updated_at, falls back to published_at, omits when unreliable or future", () => {
    expect(reliableLastmod("2026-10-05T00:00:00.000Z", NOW)).toBe("2026-10-05T00:00:00.000Z");
    expect(reliableLastmod("not a date", NOW)).toBeUndefined();
    expect(reliableLastmod(undefined, NOW)).toBeUndefined();
    expect(reliableLastmod("2030-01-01T00:00:00Z", NOW)).toBeUndefined();
    const [a, b, c] = blogItemsToEntries([blog("a"), blog("b", { updated_at: null }), blog("c", { updated_at: null, published_at: null })], NOW);
    expect(a.lastmod).toBe("2026-10-05T00:00:00.000Z");
    expect(b.lastmod).toBe("2026-10-01T00:00:00.000Z");
    expect(c.lastmod).toBeUndefined();
  });

  it("static pages carry no lastmod", async () => {
    const { xml } = await generateSitemap(pagedFetcher([[blog("a")]]), NOW);
    expect(xml).toContain("<loc>https://www.pixeleyehospitals.com/about</loc></url>");
  });

  it("retries a transient page failure once", async () => {
    const fetchPage = vi.fn().mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce({ items: [blog("a")], pagination: { has_next_page: false } });
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toHaveLength(1);
  });

  it("throws (never returns a partial list) when a page keeps failing", async () => {
    const fetchPage = vi.fn(async (page) => {
      if (page === 2) throw new Error("down");
      return { items: [blog("a")], pagination: { has_next_page: true } };
    });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow("down");
  });

  it("without pagination metadata, keeps paging while pages are full", async () => {
    const full = Array.from({ length: 100 }, (_, i) => blog(`p${i}`));
    const fetchPage = vi.fn(async (page) => ({ items: page === 1 ? full : [blog("last")], pagination: null }));
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toHaveLength(101);
  });
});

describe("pagination hardening", () => {
  const many = (n, prefix = "p") => Array.from({ length: n }, (_, i) => blog(`${prefix}${i}`));
  const meta = (page, totalPages, totalItems) => ({ page, total_pages: totalPages, total_items: totalItems, has_next_page: page < totalPages });

  it("zero published articles yields a valid static-only sitemap", async () => {
    const fetchPage = async () => ({ items: [], pagination: meta(1, 0, 0) });
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toEqual([]);
    const { xml, counts } = await generateSitemap(fetchPage, NOW);
    expect(counts.blogs).toBe(0);
    expect(xml).toContain("<urlset");
  });

  it("one article", async () => {
    expect(await fetchAllBlogEntries(async () => ({ items: [blog("only")], pagination: meta(1, 1, 1) }), NOW)).toHaveLength(1);
  });

  it("exactly 100 articles on one page (no pagination metadata) probes the next page", async () => {
    const fetchPage = vi.fn(async (page) => ({ items: page === 1 ? many(100) : [], pagination: null }));
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toHaveLength(100);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("exactly 100 with accurate metadata needs one request", async () => {
    const fetchPage = vi.fn(async () => ({ items: many(100), pagination: meta(1, 1, 100) }));
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toHaveLength(100);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("101 articles across two pages", async () => {
    const fetchPage = async (page) => ({ items: page === 1 ? many(100) : many(1, "x"), pagination: meta(page, 2, 101) });
    expect(await fetchAllBlogEntries(fetchPage, NOW)).toHaveLength(101);
  });

  it("de-duplicates slugs repeated across pages", async () => {
    const fetchPage = async (page) => ({ items: [blog("same"), blog(`new${page}`)], pagination: meta(page, 2, 4) });
    expect((await fetchAllBlogEntries(fetchPage, NOW)).map((e) => e.loc.split("/").pop())).toEqual(["same", "new1", "new2"]);
  });

  it("fails on contradictory pagination metadata", async () => {
    const fetchPage = async () => ({ items: [blog("a")], pagination: { page: 1, total_pages: 3, has_next_page: false } });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/contradictory/);
  });

  it.each([[-1], [1.5], ["3"]])("fails on malformed total_pages %s", async (bad) => {
    const fetchPage = async () => ({ items: [blog("a")], pagination: { total_pages: bad, has_next_page: false } });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/malformed/);
  });

  it("fails when an intermediate page is empty but more are reported", async () => {
    const fetchPage = async (page) => ({ items: page === 1 ? [blog("a")] : [], pagination: meta(page, 3, 5) });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/empty/);
  });

  it("fails when pages repeat identical results", async () => {
    const fetchPage = async (page) => ({ items: [blog("a")], pagination: meta(page, 5, 5) });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/repeated/);
  });

  it("fails if fewer items arrive than the API's own total_items", async () => {
    const fetchPage = async () => ({ items: [blog("a")], pagination: meta(1, 1, 5) });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/reported 5 items/);
  });

  it("fails (never partial) when the API reports more pages than the safety cap", async () => {
    await expect(fetchAllBlogEntries(async () => ({ items: [blog("a")], pagination: { total_pages: 101, has_next_page: true } }), NOW)).rejects.toThrow(/safety cap/);
  });

  it("is bounded when the API always reports a next page", async () => {
    let calls = 0;
    const fetchPage = async () => ({ items: [blog(`u${calls++}`)], pagination: { has_next_page: true } });
    await expect(fetchAllBlogEntries(fetchPage, NOW)).rejects.toThrow(/exceeded 100 pages/);
    expect(calls).toBe(100);
  });

  it("fails on a malformed page payload", async () => {
    await expect(fetchAllBlogEntries(async () => ({ items: null, pagination: null }), NOW)).rejects.toThrow(/items array/);
  });

  it("/blog listing carries no lastmod; articles prefer updated_at then version created_at then published_at", async () => {
    const { xml } = await generateSitemap(async () => ({ items: [blog("a")], pagination: meta(1, 1, 1) }), NOW);
    expect(xml).toContain("<loc>https://www.pixeleyehospitals.com/blog</loc></url>");
    const [e] = blogItemsToEntries([blog("v", { updated_at: null, published_version: { created_at: "2026-10-03T00:00:00.000Z" } })], NOW);
    expect(e.lastmod).toBe("2026-10-03T00:00:00.000Z");
  });

  it("slugs with special characters are escaped/encoded in the XML", () => {
    const [e] = blogItemsToEntries([blog("a&b c")], NOW);
    expect(e.loc).toBe("https://www.pixeleyehospitals.com/blog/a%26b%20c");
    expect(buildSitemapXml([e])).toContain("a%26b%20c");
  });
});
