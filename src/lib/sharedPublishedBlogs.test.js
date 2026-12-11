import { beforeEach, describe, expect, it } from "vitest";
import { fetchAllPublishedBlogItems } from "./seo/sitemap";
import { getSharedPublishedBlogItems, resetSharedPublishedBlogItems } from "./sharedPublishedBlogs";

const makePages = (total, limit = 100) => {
  const calls = [];
  const fetchPage = async (page, size = limit) => {
    calls.push(page);
    const start = (page - 1) * size;
    const items = Array.from({ length: Math.max(0, Math.min(size, total - start)) }, (_, i) => ({ slug: `a-${start + i}` }));
    return { items, pagination: { page, limit: size, total_items: total, total_pages: Math.ceil(total / size), has_next_page: start + size < total } };
  };
  return { fetchPage, calls };
};

beforeEach(() => resetSharedPublishedBlogItems());

describe("shared published blog inventory", () => {
  it("20 concurrent article builds share one pagination run (current 21 articles = 1 request, not 20)", async () => {
    const { fetchPage, calls } = makePages(21);
    const results = await Promise.all(Array.from({ length: 20 }, () => getSharedPublishedBlogItems(() => fetchAllPublishedBlogItems(fetchPage))));
    expect(calls).toEqual([1]);
    expect(results.every((r) => r.length === 21)).toBe(true);
  });

  it.each([[101, 2], [205, 3]])("%i articles paginate completely (%i requests) once for many callers", async (total, pages) => {
    const { fetchPage, calls } = makePages(total);
    const results = await Promise.all(Array.from({ length: 10 }, () => getSharedPublishedBlogItems(() => fetchAllPublishedBlogItems(fetchPage))));
    expect(calls).toHaveLength(pages);
    expect(results[0]).toHaveLength(total);
  });

  it("a failed or partial load is never cached and recovers on the next call", async () => {
    let fail = true;
    const { fetchPage, calls } = makePages(205);
    const flaky = async (page, size) => { if (fail && page === 2) throw new Error("boom"); return fetchPage(page, size); };
    await expect(getSharedPublishedBlogItems(() => fetchAllPublishedBlogItems(flaky))).rejects.toThrow();
    fail = false;
    const items = await getSharedPublishedBlogItems(() => fetchAllPublishedBlogItems(flaky));
    expect(items).toHaveLength(205);
    expect(calls.length).toBeGreaterThan(3);
  });

  it("a malformed (non-array) result is rejected and not cached", async () => {
    await expect(getSharedPublishedBlogItems(async () => ({}))).rejects.toThrow();
    expect(await getSharedPublishedBlogItems(async () => [{ slug: "x" }])).toHaveLength(1);
  });

  it("results expire after the TTL so unpublished articles do not linger", async () => {
    let t = 0;
    let loads = 0;
    const load = async () => { loads += 1; return [{ slug: `v${loads}` }]; };
    const opts = { ttlMs: 30_000, now: () => t };
    expect((await getSharedPublishedBlogItems(load, opts))[0].slug).toBe("v1");
    t = 29_999;
    expect((await getSharedPublishedBlogItems(load, opts))[0].slug).toBe("v1");
    t = 30_001;
    expect((await getSharedPublishedBlogItems(load, opts))[0].slug).toBe("v2");
    expect(loads).toBe(2);
  });
});
