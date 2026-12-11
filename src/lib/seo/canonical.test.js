import { describe, expect, it } from "vitest";
import { SITE_URL, normalizePathname, resolveSiteOrigin, toAbsoluteUrl, toCanonicalUrl } from "./canonical";

describe("canonical URLs", () => {
  it("uses the production origin", () => {
    expect(SITE_URL).toBe("https://www.pixeleyehospitals.com");
  });

  it("homepage canonical is the origin root", () => {
    expect(toCanonicalUrl("/")).toBe("https://www.pixeleyehospitals.com/");
  });

  it("treatment, doctor and blog canonicals", () => {
    expect(toCanonicalUrl("/service/cataract")).toBe("https://www.pixeleyehospitals.com/service/cataract");
    expect(toCanonicalUrl("/doctors/abdul-rasheed")).toBe("https://www.pixeleyehospitals.com/doctors/abdul-rasheed");
    expect(toCanonicalUrl("/blog/some-article")).toBe("https://www.pixeleyehospitals.com/blog/some-article");
    expect(toCanonicalUrl("/blog")).toBe("https://www.pixeleyehospitals.com/blog");
  });

  it("drops tracking parameters and fragments", () => {
    expect(toCanonicalUrl("/service/lasik?utm_source=ads&gclid=1&fbclid=2#top")).toBe(
      "https://www.pixeleyehospitals.com/service/lasik",
    );
  });

  it("preserves only allow-listed query keys, sorted", () => {
    expect(toCanonicalUrl("/blog?utm_source=x&page=2&b=1", { allowQuery: ["page", "b"] })).toBe(
      "https://www.pixeleyehospitals.com/blog?b=1&page=2",
    );
  });

  it("normalises trailing and duplicate slashes", () => {
    expect(toCanonicalUrl("/service/retina/")).toBe("https://www.pixeleyehospitals.com/service/retina");
    expect(toCanonicalUrl("/service//retina//")).toBe("https://www.pixeleyehospitals.com/service/retina");
    expect(normalizePathname("")).toBe("/");
  });

  it("never trusts a foreign or localhost origin in the input", () => {
    expect(toCanonicalUrl("http://localhost:3000/about")).toBe("https://www.pixeleyehospitals.com/about");
    expect(toCanonicalUrl("https://evil.example/about?x=1")).toBe("https://www.pixeleyehospitals.com/about");
  });

  it("does not read the Host header (no request input exists in the API)", () => {
    expect(toCanonicalUrl.length).toBeLessThanOrEqual(2);
  });

  it("builds absolute asset URLs with encoding", () => {
    expect(toAbsoluteUrl("/assets/Doctor/Dr. Abdul Rasheed.png")).toBe(
      "https://www.pixeleyehospitals.com/assets/Doctor/Dr.%20Abdul%20Rasheed.png",
    );
    expect(toAbsoluteUrl("https://cdn.example/a.webp")).toBe("https://cdn.example/a.webp");
    expect(toAbsoluteUrl("")).toBeUndefined();
    for (const unsafe of ["javascript:alert(1)", "data:image/png;base64,abc", "http://cdn.example/a.webp", "https://user:pass@cdn.example/a.webp", "//cdn.example/a.webp"]) {
      expect(toAbsoluteUrl(unsafe)).toBeUndefined();
    }
  });

  it("protocol-relative and malformed inputs cannot change the origin", () => {
    expect(toCanonicalUrl("//evil.example/x")).toBe("https://www.pixeleyehospitals.com/x");
    expect(toCanonicalUrl("javascript:alert(1)")).toMatch(/^https:\/\/www\.pixeleyehospitals\.com\//);
    expect(toCanonicalUrl("http://[::1")).toMatch(/^https:\/\/www\.pixeleyehospitals\.com\//);
    expect(toCanonicalUrl(undefined)).toBe("https://www.pixeleyehospitals.com/");
  });

  it("rejects unsafe NEXT_PUBLIC_SITE_URL values", () => {
    for (const bad of ["http://www.pixeleyehospitals.com", "https://localhost:3000", "https://127.0.0.1", "https://app.localhost", "https://user:pw@example.com", "not a url", "", "ftp://x.com"]) {
      expect(resolveSiteOrigin(bad)).toBe("https://www.pixeleyehospitals.com");
    }
    // A valid public https origin that is not the approved origin is rejected too (Phase 2).
    for (const other of ["https://staging.example.com/some/path", "https://pixel-eye-2.vercel.app", "https://pixeleyehospitals.com"]) {
      expect(resolveSiteOrigin(other)).toBe("https://www.pixeleyehospitals.com");
    }
    expect(resolveSiteOrigin("https://www.pixeleyehospitals.com/anything")).toBe("https://www.pixeleyehospitals.com");
  });

  it("encoded characters survive normalisation", () => {
    expect(toCanonicalUrl("/blog/a%20b")).toBe("https://www.pixeleyehospitals.com/blog/a%20b");
  });
});
