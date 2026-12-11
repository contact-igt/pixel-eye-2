import { describe, expect, it } from "vitest";
import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";
import { FOOTER_CONTENT } from "@/constant/footerContent";
import { serializeJsonLd, prune } from "./jsonLd";
import { PAGE_META } from "./pageMeta";
import { getLocations, entityId, SOCIAL_PROFILES, ORG_TELEPHONE } from "./siteProfile";
import {
  TREATMENT_PATHS,
  buildArticleGraph,
  buildBlogListingGraph,
  buildDoctorGraph,
  buildOrganizationNodes,
  buildStaticPageGraph,
  buildTreatmentGraph,
  buildReviewNode,
  resolveAuthor,
  serviceNameFromTitle,
  validDate,
  validSchemaDate,
} from "./structuredData";

const ORIGIN = "https://www.pixeleyehospitals.com";
const BS = String.fromCharCode(92);
const nodes = (graph) => graph["@graph"];
const byType = (graph, type) => nodes(graph).filter((n) => [].concat(n["@type"]).includes(type));
const NOW = Date.parse("2026-12-09T00:00:00Z");

const article = (over = {}) => ({
  slug: "what-is-keratoconus",
  modifiedAt: "2026-10-08T12:00:00.000Z",
  seo: { title: "What Is Keratoconus?", description: "Desc" },
  featuredMedia: { original_url: "https://cdn.example/x.webp" },
  hero: { title: "What Is Keratoconus?", publishedAt: "2026-10-07T11:00:00.000Z", author: { name: "Pixel Eye Super Admin" }, reviewer: { name: "" } },
  ...over,
});

describe("JSON-LD serialisation security", () => {
  it("escapes script-terminating and HTML-special characters but round-trips exactly", () => {
    const evil = { a: "</script><script>alert(1)</script> & <!-- " + String.fromCharCode(0x2028) + " é తెలుగు 😀", b: 'q"uote' };
    const out = serializeJsonLd(evil);
    expect(out).not.toMatch(/[<>&]/);
    expect(out).not.toContain("</script>");
    expect(out).not.toContain(String.fromCharCode(0x2028));
    expect(out).toContain(BS + "u003c");
    expect(JSON.parse(out)).toEqual(evil);
  });

  it("prune removes empty values and keeps real ones", () => {
    expect(prune({ a: "", b: null, c: undefined, d: [], e: {}, f: "  ", g: [{ h: "" }], i: 0, j: false, k: "x" })).toEqual({ i: 0, j: false, k: "x" });
  });
});

describe("organization and clinic entities", () => {
  const graph = { "@graph": buildOrganizationNodes() };
  it("has the canonical organization and website ids", () => {
    const org = byType(graph, "Organization")[0];
    expect(org["@id"]).toBe(`${ORIGIN}/#organization`);
    expect(byType(graph, "WebSite")[0]["@id"]).toBe(`${ORIGIN}/#website`);
    expect(org.telephone).toBe("+917075008561");
    expect(org.email).toBe("info@pixeleyehospitals.com");
    expect(org.logo).toBe(`${ORIGIN}/assets/Header/brandlogo.png`);
  });
  it("has distinct clinic entities with the same parent and verified addresses", () => {
    const clinics = nodes(graph).filter((n) => n["@id"].includes("#location-"));
    expect(clinics.map((c) => c["@id"])).toEqual([`${ORIGIN}/#location-kukatpally`, `${ORIGIN}/#location-sanath-nagar`]);
    for (const c of clinics) expect(c.parentOrganization).toEqual({ "@id": `${ORIGIN}/#organization` });
    expect(clinics[0].address.postalCode).toBe("500085");
    expect(clinics[1].address.postalCode).toBe("500018");
  });
  it("every address and map link is traceable to visible footer text", () => {
    const footer = FOOTER_CONTENT.contacts.map((c) => c.text).join("\n");
    for (const l of getLocations()) {
      expect(footer).toContain(l.streetAddress);
      expect(footer).toContain(l.postalCode);
      expect(FOOTER_CONTENT.contacts.some((c) => c.href === l.hasMap)).toBe(true);
      // the same map link is emitted under location (Place), never as hasMap on the organization itself
      const node = nodes(graph).find((n) => n["@id"] === `${ORIGIN}/#location-${l.key}`);
      expect(node.location).toEqual({ "@type": "Place", hasMap: l.hasMap });
      expect(node).not.toHaveProperty("hasMap");
    }
  });
  it("uses the less specific MedicalOrganization for branches (hospital vs clinic unverified) and no NABH/marketing text", () => {
    for (const c of nodes(graph).filter((n) => n["@id"].includes("#location-"))) expect(c["@type"]).toBe("MedicalOrganization");
    expect(JSON.stringify(graph)).not.toMatch(/MedicalClinic|NABH|accredit|award|best|advanced|experienced/i);
    expect(byType(graph, "Organization")[0].description).toBe("Eye care hospital in Hyderabad, Telangana, India.");
  });
  it("omits unknown/unverified location fields and fabricated social proof", () => {
    const json = JSON.stringify(graph);
    for (const banned of ["geo", "openingHours", "aggregateRating", "review", "foundingDate", "legalName", "priceRange", "isAcceptingNewPatients"]) {
      expect(json).not.toContain(`"${banned}`);
    }
    for (const c of nodes(graph).filter((n) => n["@id"].includes("#location-"))) {
      expect(c.telephone).toBeUndefined();
      expect(c.url).toBeUndefined(); // no invented location URLs
    }
  });
  it("sameAs contains only clean official profile URLs (no tracking, no WhatsApp)", () => {
    expect(SOCIAL_PROFILES.length).toBe(3);
    for (const url of SOCIAL_PROFILES) { expect(url).not.toContain("?"); expect(url).not.toContain("wa.me"); }
    expect(ORG_TELEPHONE).toBe("+917075008561");
  });
  it("homepage graph has unique ids and no service/article entities", () => {
    const g = buildStaticPageGraph("/");
    const ids = nodes(g).map((n) => n["@id"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(JSON.stringify(g)).not.toMatch(/"Service"|BlogPosting|Person/);
  });
});

describe("treatment entities", () => {
  it("every treatment gets MedicalWebPage + Service with page-specific ids and the org as provider", () => {
    expect(TREATMENT_PATHS).toHaveLength(8);
    for (const path of TREATMENT_PATHS) {
      const g = buildTreatmentGraph(path);
      const page = byType(g, "MedicalWebPage")[0];
      const svc = byType(g, "Service")[0];
      expect(page.url).toBe(`${ORIGIN}${path}`);
      expect(page["@id"]).toBe(`${ORIGIN}${path}#webpage`);
      expect(svc["@id"]).toBe(`${ORIGIN}${path}#service`);
      expect(page.mainEntity).toEqual({ "@id": svc["@id"] });
      expect(svc.provider["@id"]).toBe(`${ORIGIN}/#organization`);
      expect(svc.areaServed).toEqual({ "@type": "City", name: "Hyderabad" });
      expect(svc.name).toBe(serviceNameFromTitle(PAGE_META[path].title));
    }
  });
  it("has no offers, prices, ratings, outcomes or per-branch availability", () => {
    for (const path of TREATMENT_PATHS) {
      expect(JSON.stringify(buildTreatmentGraph(path))).not.toMatch(/offers|price|aggregateRating|review|successRate|availableAtOrFrom|location-/i);
    }
  });
  it("service ids are unique across treatments", () => {
    const ids = TREATMENT_PATHS.map((p) => byType(buildTreatmentGraph(p), "Service")[0]["@id"]);
    expect(new Set(ids).size).toBe(8);
  });
  it("non-treatment paths return nothing", () => {
    expect(buildTreatmentGraph("/about")).toBeUndefined();
    expect(buildStaticPageGraph("/thank-you")).toBeUndefined();
    expect(buildStaticPageGraph("/blog")).toBeUndefined();
  });
});

describe("static page types", () => {
  it("maps about/appointment/collections to appropriate types", () => {
    expect(byType(buildStaticPageGraph("/about"), "AboutPage")).toHaveLength(1);
    expect(byType(buildStaticPageGraph("/appointment"), "WebPage")).toHaveLength(1);
    const svc = byType(buildStaticPageGraph("/service"), "CollectionPage")[0];
    expect(svc.mainEntity.itemListElement).toHaveLength(8);
    const docs = byType(buildStaticPageGraph("/doctors"), "CollectionPage")[0];
    expect(docs.mainEntity.itemListElement).toHaveLength(DOCTOR_PROFILES.length);
    expect(JSON.stringify(buildStaticPageGraph("/appointment"))).not.toMatch(/Action|ReserveAction/);
  });
});

describe("doctor entities", () => {
  it("ProfilePage.mainEntity is the Person with a stable id for every doctor", () => {
    for (const d of DOCTOR_PROFILES) {
      const g = buildDoctorGraph(d);
      const page = byType(g, "ProfilePage")[0];
      const person = byType(g, "Person")[0];
      expect(person["@id"]).toBe(`${ORIGIN}/doctors/${d.id}#person`);
      expect(page.mainEntity).toEqual({ "@id": person["@id"] });
      expect(person.name).toBe(d.name);
      expect(person.url).toBe(`${ORIGIN}/doctors/${d.id}`);
      expect(person.image).toMatch(/^https:\/\/www\.pixeleyehospitals\.com\/assets\/Doctor\//);
      expect(person.affiliation["@id"]).toBe(`${ORIGIN}/#organization`);
    }
  });
  it("does not emit unapproved qualification/specialty/experience values or Physician", () => {
    for (const d of DOCTOR_PROFILES) {
      const json = JSON.stringify(buildDoctorGraph(d));
      for (const banned of ["hasCredential", "alumniOf", "medicalSpecialty", "knowsAbout", "Physician", "identifier", "hasOccupation"]) expect(json).not.toContain(banned);
      expect(json).not.toContain(d.specialty);
    }
  });
  it("never republishes biography text (numeric or not): no description on any doctor", () => {
    for (const d of DOCTOR_PROFILES) {
      const person = byType(buildDoctorGraph(d), "Person")[0];
      expect(person.description).toBeUndefined();
      if (d.summary) expect(JSON.stringify(buildDoctorGraph(d))).not.toContain(d.summary.slice(0, 40));
    }
  });
  it("returns nothing for incomplete records", () => {
    expect(buildDoctorGraph({ id: "x" })).toBeUndefined();
  });
});

describe("blog entities", () => {
  it("article pages emit BlogPosting, never MedicalScholarlyArticle, with production URLs", () => {
    const g = buildArticleGraph(article(), { now: NOW });
    const post = byType(g, "BlogPosting")[0];
    expect(JSON.stringify(g)).not.toContain("MedicalScholarlyArticle");
    expect(post["@id"]).toBe(`${ORIGIN}/blog/what-is-keratoconus#article`);
    expect(post.url).toBe(`${ORIGIN}/blog/what-is-keratoconus`);
    expect(post.mainEntityOfPage).toEqual({ "@id": `${ORIGIN}/blog/what-is-keratoconus` });
    expect(post.publisher["@id"]).toBe(`${ORIGIN}/#organization`);
    expect(post.image).toBe("https://cdn.example/x.webp");
    expect(JSON.stringify(g)).not.toContain("vercel.app");
  });
  it("omits an admin-account author and keeps a genuine organization author", () => {
    expect(byType(buildArticleGraph(article(), { now: NOW }), "BlogPosting")[0].author).toBeUndefined();
    // brand name = adapter fallback default, not a confirmed author; publisher is never substituted for author
    expect(resolveAuthor("Pixel Eye Hospitals")).toBeUndefined();
    expect(resolveAuthor("Pixel Eye Hospital")).toBeUndefined();
    expect(resolveAuthor("Dr. Jane Writer")).toEqual({ "@type": "Person", name: "Dr. Jane Writer" });
    expect(resolveAuthor("")).toBeUndefined();
  });
  it("dates: valid ISO, modified not before published, future/invalid omitted, nothing invented", () => {
    const g = (mod, pub = "2026-10-07T11:00:00.000Z") => byType(buildArticleGraph(article({ modifiedAt: mod, hero: { ...article().hero, publishedAt: pub } }), { now: NOW }), "BlogPosting")[0];
    expect(g("2026-10-08T12:00:00.000Z").dateModified).toBe("2026-10-08T12:00:00.000Z");
    expect(g("2026-10-01T00:00:00.000Z").dateModified).toBeUndefined(); // before published
    expect(g("2030-01-01T00:00:00Z").dateModified).toBeUndefined(); // future
    expect(g("garbage").dateModified).toBeUndefined();
    expect(g(null, null).datePublished).toBeUndefined();
    expect(validDate("2026-10-07", { now: NOW })).toBe("2026-10-07T00:00:00.000Z");
  });
  it("a matching doctor name in hero.reviewer alone never produces review markup", () => {
    const assigned = article({ hero: { ...article().hero, reviewer: { name: "Dr. Abdul Rasheed" } } });
    const g = buildArticleGraph(assigned, { now: NOW });
    const json = JSON.stringify(g);
    for (const banned of ["reviewedBy", "lastReviewed", "MedicalWebPage", "Abdul"]) expect(json).not.toContain(banned);
    expect(byType(g, "BlogPosting")[0].mainEntityOfPage).toEqual({ "@id": `${ORIGIN}/blog/what-is-keratoconus` });
  });
  it("review policy table (evidence must be explicit; production passes none)", () => {
    const blog = article();
    const ev = (o) => buildReviewNode(blog, o, { now: NOW });
    expect(ev(undefined)).toBeUndefined(); // no evidence
    expect(ev({ confirmed: false, reviewerName: "Dr. Abdul Rasheed" })).toBeUndefined(); // assignment only
    expect(ev({ confirmed: true, reviewerName: "Dr. Nobody Known" })).toBeUndefined(); // unknown reviewer
    const noDate = ev({ confirmed: true, reviewerName: "Dr. Abdul Rasheed" });
    expect(noDate.reviewedBy).toEqual({ "@id": `${ORIGIN}/doctors/abdul-rasheed#person` });
    expect(noDate.lastReviewed).toBeUndefined(); // confirmed, no date
    const dated = ev({ confirmed: true, reviewerName: "Dr. Abdul Rasheed", reviewedOn: "2026-11-01" });
    expect(dated.lastReviewed).toBe("2026-11-01");
    expect(ev({ confirmed: true, reviewerName: "Dr. Abdul Rasheed", reviewedOn: "2026-11-01T23:30:00-05:00" }).lastReviewed).toBe("2026-11-01");
    expect(ev({ confirmed: true, reviewerName: "Dr. Abdul Rasheed", reviewedOn: "2031-01-01" }).lastReviewed).toBeUndefined(); // future
    expect(validSchemaDate("2026-02-30", { now: NOW })).toBeUndefined(); // impossible calendar date
    // modification time is never used as the review date
    expect(JSON.stringify(noDate)).not.toContain(blog.modifiedAt);
    const g = buildArticleGraph(blog, { now: NOW, reviewEvidence: { confirmed: true, reviewerName: "Dr. Abdul Rasheed" } });
    expect(byType(g, "MedicalWebPage")).toHaveLength(1);
    expect(byType(g, "BlogPosting")[0].reviewedBy).toBeUndefined();
  });
  it("breadcrumb uses real existing pages", () => {
    const bc = byType(buildArticleGraph(article(), { now: NOW }), "BreadcrumbList")[0];
    expect(bc.itemListElement.map((i) => i.item)).toEqual([`${ORIGIN}/`, `${ORIGIN}/blog`, `${ORIGIN}/blog/what-is-keratoconus`]);
  });
  it("hostile CMS text stays inert after serialisation", () => {
    const g = buildArticleGraph(article({ seo: { title: "</script><img src=x onerror=1>", description: "a & b <b>" }, hero: { ...article().hero, title: "</script>X" } }), { now: NOW });
    const out = serializeJsonLd(g);
    expect(out).not.toMatch(/[<>]/);
    expect(JSON.parse(out)["@graph"][0].headline).toBe("</script>X");
  });
  it("listing page: CollectionPage + ItemList of visible articles, no article markup", () => {
    const g = buildBlogListingGraph([article(), article({ slug: "b", hero: { title: "B" } }), { slug: "", hero: { title: "no slug" } }]);
    const json = JSON.stringify(g);
    expect(json).not.toMatch(/BlogPosting|MedicalScholarlyArticle|"Article"/);
    expect(byType(g, "CollectionPage")[0].mainEntity.itemListElement).toHaveLength(2);
    expect(byType(buildBlogListingGraph([]), "CollectionPage")[0].mainEntity).toBeUndefined();
  });
  it("no graph without a slug", () => {
    expect(buildArticleGraph({ hero: { title: "x" } })).toBeUndefined();
  });
});

describe("entity id helpers", () => {
  it("are deterministic and use the production origin", () => {
    expect(entityId.person("a")).toBe(`${ORIGIN}/doctors/a#person`);
    expect(entityId.service("/service/lasik")).toBe(`${ORIGIN}/service/lasik#service`);
    expect(entityId.article("s")).toBe(`${ORIGIN}/blog/s#article`);
  });
});
