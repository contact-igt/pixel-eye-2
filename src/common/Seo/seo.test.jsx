import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let mockRouter = { pathname: "/", asPath: "/" };
vi.mock("next/router", () => ({ useRouter: () => mockRouter }));
vi.mock("next/head", () => ({ default: ({ children }) => <>{children}</> }));

import Seo from "./index";
import BlogSeo from "@/common/Blog/BlogSeo";
import SeoTags from "./SeoTags";
import DoctorProfilePage from "@/pages/doctors/[slug]";
import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";

vi.mock("@/component/Doctors/DoctorProfile", () => ({ default: () => null }));

const head = () => document.head;
const q = (sel) => head().querySelectorAll(sel);
const attr = (sel, a) => head().querySelector(sel)?.getAttribute(a);

afterEach(() => {
  cleanup();
  document.head.innerHTML = "";
  delete process.env.NEXT_PUBLIC_SITE_INDEXABLE;
});
beforeEach(() => {
  mockRouter = { pathname: "/", asPath: "/" };
  // Unit tests render production metadata unless a test explicitly selects another environment.
  process.env.NEXT_PUBLIC_SITE_INDEXABLE = "true";
});

describe("shared Seo component", () => {
  it("homepage metadata is complete with exactly one canonical", () => {
    render(<Seo />);
    expect(document.title).toBe("Eye Hospital in Hyderabad | Pixel Eye Hospitals");
    expect(q('link[rel="canonical"]')).toHaveLength(1);
    expect(attr('link[rel="canonical"]', "href")).toBe("https://www.pixeleyehospitals.com/");
    expect(attr('meta[property="og:url"]', "content")).toBe("https://www.pixeleyehospitals.com/");
    expect(attr('meta[name="robots"]', "content")).toBe("index, follow");
    expect(q('meta[name="description"]')).toHaveLength(1);
    expect(attr('meta[property="og:title"]', "content")).toBe(document.title);
    expect(attr('meta[name="twitter:card"]', "content")).toBe("summary");
  });

  it("treatment pages get their own title and canonical, ignoring tracking params", () => {
    mockRouter = { pathname: "/service/cataract", asPath: "/service/cataract/?utm_source=x" };
    render(<Seo />);
    expect(document.title).toBe("Cataract Surgery in Hyderabad | Pixel Eye Hospitals");
    expect(attr('link[rel="canonical"]', "href")).toBe("https://www.pixeleyehospitals.com/service/cataract");
  });

  it.each(["/thank-you", "/error", "/newsletter/verify", "/_error", "/some-unknown-route"])("%s is noindex with no canonical", (route) => {
    mockRouter = { pathname: route, asPath: route };
    render(<Seo />);
    expect(attr('meta[name="robots"]', "content")).toBe("noindex, follow");
    expect(q('link[rel="canonical"]')).toHaveLength(0);
  });

  it("renders nothing for self-managed routes (no duplicate tags)", () => {
    for (const route of ["/blog", "/blog/[slug]", "/doctors/[slug]"]) {
      mockRouter = { pathname: route, asPath: route };
      render(<Seo />);
      expect(q("meta, link, title")).toHaveLength(0);
      cleanup();
    }
  });

  it("is noindex on non-production deployments", () => {
    process.env.NEXT_PUBLIC_SITE_INDEXABLE = "false";
    render(<Seo />);
    expect(attr('meta[name="robots"]', "content")).toBe("noindex, follow");
  });

  it("fails closed when the deployment environment is unknown", () => {
    delete process.env.NEXT_PUBLIC_SITE_INDEXABLE;
    render(<Seo />);
    expect(attr('meta[name="robots"]', "content")).toBe("noindex, follow");
  });

  it("SeoTags prefers the explicit image and switches the twitter card", () => {
    render(<SeoTags title="T" description="D" path="/x" image="/a b.png" />);
    expect(attr('meta[property="og:image"]', "content")).toBe("https://www.pixeleyehospitals.com/a%20b.png");
    expect(attr('meta[name="twitter:card"]', "content")).toBe("summary_large_image");
  });
});

describe("blog metadata", () => {
  const article = { slug: "my-post", hero: { title: "Hero" }, seo: { title: "Article Title", description: "Desc", ogImage: "https://cdn.example/i.webp", canonicalUrl: "https://elsewhere.example/other" } };

  it("article uses its slug for canonical/og:url, ignoring a conflicting API canonical", () => {
    render(<BlogSeo blog={article} />);
    expect(document.title).toBe("Article Title");
    expect(q('link[rel="canonical"]')).toHaveLength(1);
    expect(attr('link[rel="canonical"]', "href")).toBe("https://www.pixeleyehospitals.com/blog/my-post");
    expect(attr('meta[property="og:url"]', "content")).toBe("https://www.pixeleyehospitals.com/blog/my-post");
    expect(attr('meta[property="og:type"]', "content")).toBe("article");
    expect(attr('meta[property="og:image"]', "content")).toBe("https://cdn.example/i.webp");
    expect(attr('meta[name="robots"]', "content")).toBe("index, follow");
  });

  it("listing page canonical is /blog", () => {
    render(<BlogSeo blog={{ seo: { title: "Blog", description: "d", canonicalUrl: "/blog" } }} />);
    expect(attr('link[rel="canonical"]', "href")).toBe("https://www.pixeleyehospitals.com/blog");
  });

  it("noIndex articles are noindex without canonical", () => {
    render(<BlogSeo blog={{ ...article, seo: { ...article.seo, noIndex: true } }} />);
    expect(attr('meta[name="robots"]', "content")).toBe("noindex, follow");
    expect(q('link[rel="canonical"]')).toHaveLength(0);
  });
});

describe("doctor metadata", () => {
  it("each doctor has a unique title/description and a centralised canonical", () => {
    const titles = new Set();
    for (const doctor of DOCTOR_PROFILES) {
      render(<DoctorProfilePage doctor={doctor} />);
      titles.add(document.title);
      expect(document.title).toContain(doctor.name);
      expect(document.title).toMatch(/\| Pixel Eye Hospitals$/);
      expect(q('link[rel="canonical"]')).toHaveLength(1);
      expect(attr('link[rel="canonical"]', "href")).toBe(`https://www.pixeleyehospitals.com/doctors/${doctor.id}`);
      expect(attr('meta[name="description"]', "content")).toBe(doctor.summary);
      expect(attr('meta[property="og:url"]', "content")).toBe(attr('link[rel="canonical"]', "href"));
      cleanup();
      document.head.innerHTML = "";
    }
    expect(titles.size).toBe(DOCTOR_PROFILES.length);
  });
});

describe("JSON-LD in rendered head", () => {
  const ld = () => [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));

  it("homepage renders exactly one graph containing the organization, website and clinics", () => {
    render(<Seo />);
    const graphs = ld();
    expect(graphs).toHaveLength(1);
    const types = graphs[0]["@graph"].flatMap((n) => [].concat(n["@type"]));
    expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "MedicalOrganization"]));
  });

  it("script is rendered outside next/head (Head ignores scripts on client navigation)", () => {
    const { container } = render(<Seo />);
    expect(container.querySelector('script[type="application/ld+json"]')).not.toBeNull();
  });

  it("route change replaces the previous page's schema", () => {
    const { rerender } = render(<Seo />);
    mockRouter = { pathname: "/service/retina", asPath: "/service/retina" };
    rerender(<Seo />);
    expect(ld()).toHaveLength(1);
    expect(ld()[0]["@graph"].map((n) => n["@type"])).toEqual(["MedicalWebPage", "Service"]);
    mockRouter = { pathname: "/thank-you", asPath: "/thank-you" };
    rerender(<Seo />);
    expect(ld()).toHaveLength(0);
  });

  it("re-rendering the same page does not duplicate the script", () => {
    const { rerender } = render(<Seo />);
    rerender(<Seo />);
    expect(ld()).toHaveLength(1);
  });

  it("treatment pages render MedicalWebPage + Service only", () => {
    mockRouter = { pathname: "/service/retina", asPath: "/service/retina" };
    render(<Seo />);
    const types = ld()[0]["@graph"].map((n) => n["@type"]);
    expect(types).toEqual(["MedicalWebPage", "Service"]);
  });

  it.each(["/thank-you", "/error", "/newsletter/verify", "/_error", "/zzz"])("%s emits no structured data", (route) => {
    mockRouter = { pathname: route, asPath: route };
    render(<Seo />);
    expect(ld()).toHaveLength(0);
  });

  it("doctor pages emit ProfilePage + Person", () => {
    render(<DoctorProfilePage doctor={DOCTOR_PROFILES[0]} />);
    expect(ld()[0]["@graph"].map((n) => n["@type"])).toEqual(["ProfilePage", "Person"]);
  });

  it("article pages emit BlogPosting; the listing emits only a CollectionPage", () => {
    const art = { slug: "my-post", seo: { title: "T", description: "d" }, hero: { title: "T", publishedAt: "2026-10-07T11:00:00.000Z" } };
    render(<BlogSeo blog={art} />);
    expect(JSON.stringify(ld())).toContain("BlogPosting");
    cleanup();
    document.head.innerHTML = "";
    render(<BlogSeo blog={{ seo: { title: "Blog", description: "d", canonicalUrl: "/blog" } }} listingBlogs={[art]} />);
    const json = JSON.stringify(ld());
    expect(json).toContain("CollectionPage");
    expect(json).not.toContain("BlogPosting");
    expect(json).not.toContain("MedicalScholarlyArticle");
  });

  it("noindex article emits no structured data", () => {
    render(<BlogSeo blog={{ slug: "x", seo: { title: "T", description: "d", noIndex: true }, hero: { title: "T" } }} />);
    expect(ld()).toHaveLength(0);
  });
});
