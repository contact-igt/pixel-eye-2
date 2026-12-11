import { describe, expect, it } from "vitest";
import { adaptApiBlogListToLocal } from "./blogAdapter";
import { toListingBlogCard } from "./blogSidebarData";
import { buildBlogListingGraph } from "./seo/structuredData";

const apiItem = (n, over = {}) => ({
  id: n,
  slug: `article-${n}`,
  status: "published",
  published_at: "2026-10-07T11:00:00.000Z",
  updated_at: "2026-10-08T11:00:00.000Z",
  author: { name: "Pixel Eye Super Admin", email: "internal@example.invalid" },
  featured_media: { original_url: "https://cdn.example.com/a.webp", alt_text: "alt", variants: Array.from({ length: 20 }, (_, i) => ({ i })) },
  published_version: {
    title: `Article ${n}`,
    excerpt: `Excerpt ${n}`,
    seo_title: `SEO ${n}`,
    content_html: "<p>" + "body ".repeat(2000) + "</p>",
    template_config_json: JSON.stringify({ sections: [{ id: "s" }] }),
    blocks_json: JSON.stringify({ hero: { category: "Cataract" }, blocks: { b1: { html: "x".repeat(5000) } } }),
  },
  ...over,
});

const FORBIDDEN = ["blocks", "contentHtml", "rawBlocksJson", "templateConfigJson", "featuredMedia", "banner", "seo", "sidebarBlocks", "relatedBlogIds", "template", "heroVariant", "layoutVariant"];

describe("toListingBlogCard", () => {
  const adapted = adaptApiBlogListToLocal([apiItem(1), apiItem(2)]);
  const cards = adapted.map(toListingBlogCard);

  it("keeps exactly the fields the listing, sidebar, filter and schema read", () => {
    for (const [i, card] of cards.entries()) {
      expect(Object.keys(card).sort()).toEqual(["hero", "id", "slug"]);
      expect(Object.keys(card.hero).sort()).toEqual(["author", "category", "coverImage", "excerpt", "publishedAt", "title"]);
      expect(card.slug).toBe(adapted[i].slug);
      expect(card.hero.title).toBe(adapted[i].hero.title);
      expect(card.hero.excerpt).toBe(adapted[i].hero.excerpt);
      expect(card.hero.coverImage).toBe(adapted[i].hero.coverImage);
      expect(card.hero.category).toBe(adapted[i].hero.category);
      expect(card.hero.publishedAt).toBe(adapted[i].hero.publishedAt);
      expect(card.hero.author.name).toBe(adapted[i].hero.author.name);
    }
  });

  it("never carries bodies, block trees, template config, raw CMS JSON or media metadata", () => {
    for (const card of cards) for (const key of FORBIDDEN) expect(card).not.toHaveProperty(key);
    const json = JSON.stringify(cards);
    expect(json).not.toContain("body body");
    expect(json).not.toContain("internal@example.invalid");
    expect(json.length).toBeLessThan(1500);
    expect(JSON.stringify(adapted).length).toBeGreaterThan(20000); // the thing being avoided
  });

  it("is JSON-serialisable (valid getStaticProps props, no undefined)", () => {
    expect(JSON.parse(JSON.stringify(cards))).toEqual(cards);
    expect(JSON.stringify(cards)).not.toContain("undefined");
  });

  it("keeps every article (no truncation) and skips only slug-less records", () => {
    const many = adaptApiBlogListToLocal(Array.from({ length: 60 }, (_, i) => apiItem(i + 1)));
    expect(many.map(toListingBlogCard).filter(Boolean)).toHaveLength(60);
    expect(toListingBlogCard(null)).toBeNull();
    expect(toListingBlogCard({ slug: "" })).toBeNull();
    expect(toListingBlogCard({ slug: 5 })).toBeNull();
  });

  it("preserves order and the empty-result case", () => {
    expect(cards.map((c) => c.slug)).toEqual(["article-1", "article-2"]);
    expect(adaptApiBlogListToLocal([]).map(toListingBlogCard)).toEqual([]);
  });

  it("CollectionPage/ItemList schema is identical for full and compact articles", () => {
    expect(buildBlogListingGraph(cards)).toEqual(buildBlogListingGraph(adapted));
  });

  it("category filtering and sorting inputs are unchanged", () => {
    expect(cards.map((c) => c.hero.category)).toEqual(adapted.map((a) => a.hero.category));
    const sort = (list) => [...list].sort((a, b) => new Date(b.hero.publishedAt) - new Date(a.hero.publishedAt)).map((x) => x.slug);
    expect(sort(cards)).toEqual(sort(adapted));
  });
});
