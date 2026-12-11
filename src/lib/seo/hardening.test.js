import { afterEach, describe, expect, it, vi } from "vitest";
import { buildArticleGraph, buildBlogListingGraph, buildDoctorGraph } from "./structuredData";
import { serializeJsonLd } from "./jsonLd";
import { toAbsoluteUrl } from "./canonical";
import { fetchPublishedBlogsPage } from "@/lib/apiService";

const NOW = Date.parse("2026-12-09T00:00:00Z");
const art = (hero = {}, extra = {}) => ({ slug: "ok-slug", seo: { title: "T", description: "d" }, hero: { title: "T", publishedAt: "2026-10-07T00:00:00Z", ...hero }, ...extra });

describe("unsafe URL schemes and malformed CMS fields", () => {
  it("image URLs with non-http(s) schemes are dropped; https is preserved", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,<script>1</script>", "vbscript:x", "file:///etc/passwd", "//evil.example/x.png"]) {
      const g = buildArticleGraph(art({}, { featuredMedia: { original_url: bad } }), { now: NOW });
      expect(JSON.stringify(g)).not.toMatch(/javascript:|data:text|vbscript:|file:|evil\.example/);
    }
    const ok = buildArticleGraph(art({}, { featuredMedia: { original_url: "https://cdn.example.com/a.webp" } }), { now: NOW });
    expect(ok["@graph"][0].image).toBe("https://cdn.example.com/a.webp");
  });

  it("malformed field types never throw and never leak non-strings into schema text fields", () => {
    const weird = [{ title: { a: 1 } }, { title: 42 }, { title: ["x"] }, { title: null }, { publishedAt: {} }, { author: "str" }, { author: { name: {} } }];
    for (const hero of weird) {
      expect(() => serializeJsonLd(buildArticleGraph(art(hero), { now: NOW }))).not.toThrow();
    }
    expect(() => buildBlogListingGraph([null, undefined, 5, "x", { slug: 7, hero: { title: {} } }, { slug: "ok", hero: { title: "Fine" } }])).not.toThrow();
    const g = buildBlogListingGraph([null, 5, { slug: "ok", hero: { title: "Fine" } }]);
    expect(g["@graph"][0].mainEntity.itemListElement).toHaveLength(1);
    for (const slug of [{}, 5, ["a"], "", null]) expect(buildArticleGraph({ slug, hero: { title: "x" } })).toBeUndefined();
  });

  it("hostile slugs cannot break out of the canonical path or origin", () => {
    for (const slug of ["../../etc", "a/b", "x?y=1", "x#frag", "https://evil.example", "a b"]) {
      const g = buildArticleGraph(art({}, { slug }), { now: NOW });
      if (!g) continue;
      const out = serializeJsonLd(g);
      expect(out).not.toMatch(/evil\.example/);
      for (const n of JSON.parse(out)["@graph"]) for (const k of ["url", "@id"]) if (n[k]) expect(n[k].startsWith("https://www.pixeleyehospitals.com/")).toBe(true);
    }
  });

  it("doctor image with an unsafe scheme is dropped", () => {
    const g = buildDoctorGraph({ id: "x", name: "Dr X", role: "Doctor", image: "javascript:alert(1)" });
    expect(JSON.stringify(g)).not.toContain("javascript:");
  });

  it("toAbsoluteUrl only returns http(s) or same-origin paths", () => {
    expect(toAbsoluteUrl("javascript:alert(1)")).toBeUndefined();
    expect(toAbsoluteUrl("/assets/a.png")).toBe("https://www.pixeleyehospitals.com/assets/a.png");
  });
});

describe("sitemap abort reaches the in-flight fetch", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("aborting the outer signal aborts the fetch request's own signal", async () => {
    let seen;
    vi.stubGlobal("fetch", (url, init) => new Promise((_, reject) => {
      seen = init.signal;
      init.signal.addEventListener("abort", () => reject(init.signal.reason));
    }));
    const controller = new AbortController();
    const pending = fetchPublishedBlogsPage(1, 100, controller.signal);
    expect(seen.aborted).toBe(false);
    controller.abort(new Error("deadline"));
    await expect(pending).rejects.toThrow("deadline");
    expect(seen.aborted).toBe(true);
  });
});
