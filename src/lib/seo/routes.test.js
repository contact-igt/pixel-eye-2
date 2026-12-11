import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config.mjs";
import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";
import { NO_INDEX_ROUTES, PAGE_META, SELF_MANAGED_ROUTES } from "./pageMeta";

const PAGES_DIR = path.resolve(__dirname, "../../pages");

function listRoutes(dir, prefix = "") {
  const routes = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (entry.name === "api") continue;
      routes.push(...listRoutes(path.join(dir, entry.name), `${prefix}/${entry.name}`));
    } else if (/\.(jsx?|tsx?)$/.test(entry.name) && !/^_/.test(entry.name) && !/\.test\./.test(entry.name)) {
      const name = entry.name.replace(/\.(jsx?|tsx?)$/, "");
      routes.push(name === "index" ? prefix || "/" : `${prefix}/${name}`);
    }
  }
  return routes;
}

describe("route registry", () => {
  it("every page route is classified (indexable, self-managed or noindex) - guards sitemap drift", () => {
    const unclassified = listRoutes(PAGES_DIR).filter(
      (route) => !(route in PAGE_META) && !SELF_MANAGED_ROUTES.has(route) && !NO_INDEX_ROUTES.has(route),
    );
    expect(unclassified).toEqual([]);
  });

  it("indexable and noindex sets do not overlap", () => {
    for (const route of Object.keys(PAGE_META)) expect(NO_INDEX_ROUTES.has(route)).toBe(false);
  });

  it("indexable static pages have unique titles and descriptions", () => {
    const titles = Object.values(PAGE_META).map((m) => m.title);
    const descriptions = Object.values(PAGE_META).map((m) => m.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("no promotional superlatives in registered titles", () => {
    for (const { title } of Object.values(PAGE_META)) expect(title).not.toMatch(/\b(best|no\.?\s?1|guaranteed|top)\b/i);
  });
});

describe("redirects and rewrites", () => {
  it("every redirect is permanent, loop-free, chain-free and points to an existing route", async () => {
    const redirects = await nextConfig.redirects();
    const sources = new Set(redirects.map((r) => r.source));
    const valid = new Set([...Object.keys(PAGE_META), "/blog", ...DOCTOR_PROFILES.map((d) => `/doctors/${d.id}`)]);
    for (const r of redirects) {
      expect(r.permanent).toBe(true);
      expect(r.destination).not.toBe(r.source);
      expect(sources.has(r.destination)).toBe(false);
      expect(valid.has(r.destination)).toBe(true);
    }
  });

  it("maps legacy doctor .html URLs to the matching doctor profile", async () => {
    const redirects = await nextConfig.redirects();
    const map = Object.fromEntries(redirects.map((r) => [r.source, r.destination]));
    expect(map["/dr-abdul-rasheed.html"]).toBe("/doctors/abdul-rasheed");
    expect(map["/dr-krishna-poojita.html"]).toBe("/doctors/krishna-poojita");
    expect(map["/blogs"]).toBe("/blog");
  });

  it("serves /sitemap.xml from the dynamic API route", async () => {
    const rewrites = await nextConfig.rewrites();
    expect(rewrites.beforeFiles).toContainEqual({ source: "/sitemap.xml", destination: "/api/sitemap" });
    expect(fs.existsSync(path.resolve(__dirname, "../../../public/sitemap.xml"))).toBe(false);
  });

  it("robots.txt references the sitemap and does not block public sections", () => {
    const robots = fs.readFileSync(path.resolve(__dirname, "../../../public/robots.txt"), "utf8");
    expect(robots).toContain("Sitemap: https://www.pixeleyehospitals.com/sitemap.xml");
    expect(robots).not.toMatch(/^Disallow:\s*\/thank-you/m); // crawlers must be able to read its noindex
    expect(robots).toMatch(/^Disallow:\s*\/newsletter\//m);
    expect(robots).toMatch(/^Disallow:\s*\/api\//m);
    for (const blocked of ["/service", "/doctors", "/blog", "/_next", "/assets"]) {
      expect(robots).not.toMatch(new RegExp(`^Disallow:\\s*${blocked}`, "m"));
    }
  });
});

describe("security", () => {
  it("the public debug-config endpoint no longer exists", () => {
    expect(fs.existsSync(path.resolve(__dirname, "../../pages/api/debug-config.js"))).toBe(false);
  });
});
