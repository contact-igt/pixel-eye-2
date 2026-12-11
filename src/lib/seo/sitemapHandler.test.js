import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSitemapHandler, resetSitemapCache } from "./sitemapHandler";

function mockRes() {
  const res = { headers: {}, statusCode: 0, body: undefined };
  res.status = (code) => { res.statusCode = code; return res; };
  res.setHeader = (k, v) => { res.headers[k] = v; return res; };
  res.end = (body) => { res.body = body; return res; };
  return res;
}
const ok = async () => ({ items: [{ slug: "a", status: "published" }], pagination: { has_next_page: false } });

describe("sitemap handler", () => {
  beforeEach(() => {
    resetSitemapCache();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("returns 200 XML with caching headers", async () => {
    const res = mockRes();
    await createSitemapHandler({ fetchPage: ok })({ method: "GET" }, res);
    expect(res.statusCode).toBe(200);
    expect(res.headers["Content-Type"]).toBe("application/xml; charset=utf-8");
    expect(res.headers["Cache-Control"]).toContain("s-maxage=3600");
    expect(res.body).toContain("<urlset");
  });

  it("returns 503 (not an incomplete sitemap) when the API fails and nothing is cached", async () => {
    const res = mockRes();
    await createSitemapHandler({ fetchPage: async () => { throw new Error("down"); } })({ method: "GET" }, res);
    expect(res.statusCode).toBe(503);
    expect(res.headers["Retry-After"]).toBe("300");
    expect(res.headers["Cache-Control"]).toBe("no-store");
  });

  it("serves the last-known-good sitemap during an outage and recovers afterwards", async () => {
    let healthy = true;
    const handler = createSitemapHandler({ fetchPage: async (...a) => { if (!healthy) throw new Error("down"); return ok(...a); } });
    const first = mockRes();
    await handler({ method: "GET" }, first);
    healthy = false;
    const second = mockRes();
    await handler({ method: "GET" }, second);
    expect(second.statusCode).toBe(200);
    expect(second.headers["X-Sitemap-Source"]).toBe("last-known-good");
    expect(second.body).toBe(first.body);
    healthy = true;
    const third = mockRes();
    await handler({ method: "GET" }, third);
    expect(third.headers["X-Sitemap-Source"]).toBe("fresh");
  });

  it("rejects non-GET methods and sends no body for HEAD", async () => {
    const handler = createSitemapHandler({ fetchPage: ok });
    const post = mockRes();
    await handler({ method: "POST" }, post);
    expect(post.statusCode).toBe(405);
    const head = mockRes();
    await handler({ method: "HEAD" }, head);
    expect(head.statusCode).toBe(200);
    expect(head.body).toBeUndefined();
  });

  it("serves last-known-good with its ORIGINAL generation time (age is not reset)", async () => {
    let t = 1_000_000;
    let healthy = true;
    const handler = createSitemapHandler({ fetchPage: async (...a) => { if (!healthy) throw new Error("down"); return ok(...a); }, now: () => t });
    await handler({ method: "GET" }, mockRes());
    healthy = false;
    t += 60_000;
    const stale = mockRes();
    await handler({ method: "GET" }, stale);
    expect(stale.headers["X-Sitemap-Generated-At"]).toBe(new Date(1_000_000).toISOString());
    expect(stale.headers["Cache-Control"]).toBe("public, s-maxage=300");
  });

  it("does not serve a cache older than 7 days: 503 instead", async () => {
    let t = 1_000_000;
    let healthy = true;
    const handler = createSitemapHandler({ fetchPage: async (...a) => { if (!healthy) throw new Error("down"); return ok(...a); }, now: () => t });
    await handler({ method: "GET" }, mockRes());
    healthy = false;
    t += 8 * 24 * 3600 * 1000;
    const res = mockRes();
    await handler({ method: "GET" }, res);
    expect(res.statusCode).toBe(503);
  });

  it("concurrent requests share a single upstream generation", async () => {
    const fetchPage = vi.fn(async (...a) => { await new Promise((r) => setTimeout(r, 20)); return ok(...a); });
    const handler = createSitemapHandler({ fetchPage });
    const results = [mockRes(), mockRes(), mockRes()];
    await Promise.all(results.map((r) => handler({ method: "GET" }, r)));
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(new Set(results.map((r) => r.body)).size).toBe(1);
  });

  it("a hung upstream hits the deadline and fails safely", async () => {
    const handler = createSitemapHandler({ fetchPage: () => new Promise(() => {}), deadlineMs: 30 });
    const res = mockRes();
    await handler({ method: "GET" }, res);
    expect(res.statusCode).toBe(503);
  });

  it("the deadline aborts the signal so outstanding requests stop and no further pages are fetched", async () => {
    let calls = 0;
    let sawAbort = false;
    const fetchPage = (page, limit, signal) => new Promise((resolve, reject) => {
      calls += 1;
      signal.addEventListener("abort", () => { sawAbort = true; reject(new Error("aborted")); });
    });
    const res = mockRes();
    await createSitemapHandler({ fetchPage, deadlineMs: 20 })({ method: "GET" }, res);
    await new Promise((r) => setTimeout(r, 30));
    expect(res.statusCode).toBe(503);
    expect(sawAbort).toBe(true);
    expect(calls).toBe(1);
  });

  it("partial pagination failure never yields a successful sitemap", async () => {
    const fetchPage = async (page) => { if (page === 2) throw new Error("down"); return { items: [{ slug: "a", status: "published" }], pagination: { has_next_page: true } }; };
    const res = mockRes();
    await createSitemapHandler({ fetchPage })({ method: "GET" }, res);
    expect(res.statusCode).toBe(503);
  });
});
