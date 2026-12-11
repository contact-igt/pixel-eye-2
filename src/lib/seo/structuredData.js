/**
 * structuredData.js
 * ─────────────────
 * Deterministic JSON-LD builders. Rules:
 *  - Every URL/@id goes through the Phase 1 canonical utility (production origin only).
 *  - Only verified, visible data is used; unknown optional properties are omitted (see prune()).
 *  - Types are Schema.org-valid; nothing here promises a Google rich result.
 *  - CMS-derived text is plain data; serialisation safety is handled by serializeJsonLd().
 */

import { DOCTOR_PROFILES } from "@/constant/doctorProfiles";
import { toAbsoluteUrl, toCanonicalUrl } from "./canonical";
import { toGraph } from "./jsonLd";
import { PAGE_META } from "./pageMeta";
import {
  ORG_ALTERNATE_NAME,
  ORG_EMAIL,
  ORG_NAME,
  ORG_TELEPHONE,
  SOCIAL_PROFILES,
  entityId,
  getLocations,
  logoUrl,
  organizationRef,
} from "./siteProfile";

const websiteRef = () => ({ "@id": entityId.website() });

// ── Organization, WebSite, existing clinic entities (homepage only; elsewhere referenced by @id) ──
export function buildOrganizationNodes() {
  const locations = getLocations();
  return [
    {
      "@type": ["Organization", "MedicalOrganization"],
      "@id": entityId.organization(),
      name: ORG_NAME,
      alternateName: ORG_ALTERNATE_NAME,
      url: toCanonicalUrl("/"),
      logo: logoUrl(),
      // Neutral and factual on purpose: the marketing meta description (and accreditation claims such as NABH) are not
      // used in structured data until approved (MC-07, MC-14).
      description: "Eye care hospital in Hyderabad, Telangana, India.",
      telephone: ORG_TELEPHONE,
      email: ORG_EMAIL,
      sameAs: SOCIAL_PROFILES,
    },
    {
      "@type": "WebSite",
      "@id": entityId.website(),
      url: toCanonicalUrl("/"),
      name: ORG_NAME,
      alternateName: ORG_ALTERNATE_NAME,
      inLanguage: "en-IN",
      publisher: { "@id": entityId.organization() },
    },
    // Hospital vs clinic classification is unverified (MC-06), so the less specific MedicalOrganization is used.
    // No branch phone (the shared number is on the parent org), hours, geo, ratings, reviews or per-branch services.
    ...locations.map((loc) => ({
      "@type": "MedicalOrganization",
      "@id": entityId.clinic(loc.key),
      name: `${ORG_NAME} ${loc.label}`,
      parentOrganization: { "@id": entityId.organization() },
      address: {
        "@type": "PostalAddress",
        streetAddress: loc.streetAddress,
        addressLocality: loc.addressLocality,
        addressRegion: loc.addressRegion,
        postalCode: loc.postalCode,
        addressCountry: loc.addressCountry,
      },
      // hasMap is a Place property (schema.org validator rejects it on MedicalOrganization).
      location: { "@type": "Place", hasMap: loc.hasMap },
    })),
  ];
}

function webPageNode(path, type, extra = {}) {
  const meta = PAGE_META[path];
  return {
    "@type": type,
    "@id": entityId.page(path),
    url: toCanonicalUrl(path),
    name: meta?.title,
    description: meta?.description,
    isPartOf: websiteRef(),
    ...extra,
  };
}

// ── Treatments ──────────────────────────────────────────────────────────────────────────────────
/** "Cataract Surgery in Hyderabad | Pixel Eye Hospitals" → "Cataract Surgery" */
export function serviceNameFromTitle(title = "") {
  return title.split(" in Hyderabad")[0].trim() || undefined;
}

export const TREATMENT_PATHS = Object.keys(PAGE_META).filter((p) => p.startsWith("/service/"));

export function buildTreatmentGraph(path) {
  const meta = PAGE_META[path];
  if (!meta || !TREATMENT_PATHS.includes(path)) return undefined;
  const serviceName = serviceNameFromTitle(meta.title);
  return toGraph([
    webPageNode(path, "MedicalWebPage", { mainEntity: { "@id": entityId.service(path) } }),
    {
      "@type": "Service",
      "@id": entityId.service(path),
      name: serviceName,
      serviceType: serviceName,
      description: meta.description,
      provider: organizationRef(),
      areaServed: { "@type": "City", name: "Hyderabad" },
      mainEntityOfPage: { "@id": entityId.page(path) },
    },
  ]);
}

// ── Static pages & collections ─────────────────────────────────────────────────────────────────
function itemList(entries) {
  return {
    "@type": "ItemList",
    numberOfItems: entries.length,
    itemListElement: entries.map((e, i) => ({ "@type": "ListItem", position: i + 1, url: e.url, name: e.name })),
  };
}

export function buildStaticPageGraph(path) {
  if (!PAGE_META[path]) return undefined;
  if (path === "/") {
    return toGraph([...buildOrganizationNodes(), webPageNode("/", "WebPage", { about: { "@id": entityId.organization() } })]);
  }
  if (TREATMENT_PATHS.includes(path)) return buildTreatmentGraph(path);
  if (path === "/about") return toGraph([webPageNode(path, "AboutPage", { about: { "@id": entityId.organization() } })]);
  if (path === "/service") {
    const entries = TREATMENT_PATHS.map((p) => ({ url: toCanonicalUrl(p), name: serviceNameFromTitle(PAGE_META[p].title) }));
    return toGraph([webPageNode(path, "CollectionPage", { mainEntity: itemList(entries) })]);
  }
  if (path === "/doctors") {
    const entries = DOCTOR_PROFILES.map((d) => ({ url: toCanonicalUrl(`/doctors/${d.id}`), name: d.name }));
    return toGraph([webPageNode(path, "CollectionPage", { mainEntity: itemList(entries) })]);
  }
  return toGraph([webPageNode(path, "WebPage")]); // appointment, privacy-policy, terms-and-conditions
}

// ── Doctors ─────────────────────────────────────────────────────────────────────────────────────
/**
 * Only verified, visible, non-promotional fields are emitted. Deliberately omitted pending approval (see backlog):
 * qualifications (hasCredential/alumniOf), specialty/knowsAbout (values mix designations and slogans),
 * sameAs, and `description`: biography text is marketing copy and a numeric filter cannot establish that a
 * claim is verified, so no biography is republished in structured data until an approved factual one exists.
 */
export function buildDoctorGraph(doctor) {
  if (!doctor?.id || !doctor?.name) return undefined;
  const path = `/doctors/${doctor.id}`;
  return toGraph([
    {
      "@type": "ProfilePage",
      "@id": entityId.page(path),
      url: toCanonicalUrl(path),
      name: doctor.name,
      isPartOf: websiteRef(),
      mainEntity: { "@id": entityId.person(doctor.id) },
    },
    {
      "@type": "Person",
      "@id": entityId.person(doctor.id),
      name: doctor.name,
      url: toCanonicalUrl(path),
      image: toAbsoluteUrl(doctor.image),
      jobTitle: doctor.role,
      affiliation: organizationRef(),
    },
  ]);
}

export function findDoctorByName(name) {
  const norm = (v) => String(v || "").toLowerCase().replace(/\s+/g, " ").trim();
  const target = norm(name);
  return target ? DOCTOR_PROFILES.find((d) => norm(d.name) === target) : undefined;
}

// ── Blog ────────────────────────────────────────────────────────────────────────────────────────
// ── Input guards: CMS data is untrusted. Non-strings are dropped; slugs must be plain URL-safe tokens. ──
const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const SLUG = new RegExp("^[A-Za-z0-9][A-Za-z0-9_-]*$");
const safeSlug = (v) => (typeof v === "string" && SLUG.test(v) ? v : undefined);

export function validDate(value, { notBefore, now = Date.now() } = {}) {
  if (!value) return undefined;
  const time = new Date(value).getTime();
  if (Number.isNaN(time) || time > now) return undefined;
  if (notBefore && time < new Date(notBefore).getTime()) return undefined;
  return new Date(time).toISOString();
}

/** Schema.org lastReviewed has the Date range, so preserve the source calendar date only. */
export function validSchemaDate(value, { now = Date.now() } = {}) {
  if (typeof value !== "string") return undefined;
  const sourceDate = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sourceDate)) return undefined;
  const calendarDate = new Date(`${sourceDate}T00:00:00.000Z`);
  const instant = new Date(value);
  if (
    Number.isNaN(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== sourceDate ||
    Number.isNaN(instant.getTime()) ||
    instant.getTime() > now
  ) {
    return undefined;
  }
  return sourceDate;
}

/**
 * Author: only a named individual from the CMS qualifies. Internal accounts ("... Admin") and the brand name are
 * not authors: the adapter even fills in "Pixel Eye Hospitals" when the CMS has no author, which is a default, not
 * a content-owner confirmation. Organization authorship needs owner confirmation (MC-08), and the publisher is
 * never substituted for the author. The author is also not shown on the page, so it is omitted when uncertain.
 */
export function resolveAuthor(name) {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed || /\badmin\b/i.test(trimmed)) return undefined;
  if (trimmed === ORG_NAME || trimmed === ORG_ALTERNATE_NAME) return undefined;
  return { "@type": "Person", name: trimmed };
}

/**
 * Medical review attribution. The frontend has no verified signal that a review was completed (the CMS
 * `hero.reviewer` is an assignment-style field and is not shown on the page), so production calls pass no
 * evidence and nothing is emitted. `evidence` exists so an approved backend contract can supply:
 *   { confirmed: true, reviewerName, reviewedOn? }
 * Matching a doctor's name alone is never enough.
 */
export function buildReviewNode(blog, evidence, { now = Date.now() } = {}) {
  if (!evidence?.confirmed) return undefined;
  const reviewer = findDoctorByName(evidence.reviewerName);
  if (!reviewer || !safeSlug(blog?.slug)) return undefined;
  const path = `/blog/${blog.slug}`;
  return {
    "@type": "MedicalWebPage",
    "@id": entityId.page(path),
    url: toCanonicalUrl(path),
    name: text(blog.seo?.title) || text(blog.hero?.title),
    isPartOf: websiteRef(),
    mainEntity: { "@id": entityId.article(blog.slug) },
    reviewedBy: { "@id": entityId.person(reviewer.id) },
    lastReviewed: validSchemaDate(evidence.reviewedOn, { now }),
  };
}

export function buildArticleGraph(blog, { now = Date.now(), reviewEvidence } = {}) {
  if (!safeSlug(blog?.slug)) return undefined;
  const path = `/blog/${blog.slug}`;
  const url = toCanonicalUrl(path);
  const hero = blog.hero && typeof blog.hero === "object" ? blog.hero : {};
  const published = validDate(hero.publishedAt, { now });
  const modified = validDate(blog.modifiedAt, { notBefore: published, now });
  const title = text(blog.seo?.title) || text(hero.title);
  const image = text(blog.featuredMedia?.original_url) || text(blog.featuredMedia?.url);
  const reviewNode = buildReviewNode(blog, reviewEvidence, { now });

  const nodes = [
    {
      "@type": "BlogPosting",
      "@id": entityId.article(blog.slug),
      headline: text(hero.title) || title,
      description: text(blog.seo?.description) || text(hero.excerpt),
      url,
      mainEntityOfPage: { "@id": reviewNode ? entityId.page(path) : url },
      image: toAbsoluteUrl(image),
      datePublished: published,
      dateModified: modified,
      author: resolveAuthor(hero.author?.name),
      publisher: organizationRef(),
      isPartOf: { "@id": `${toCanonicalUrl("/blog")}#webpage` },
    },
    reviewNode,
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: toCanonicalUrl("/") },
        { "@type": "ListItem", position: 2, name: "Blog", item: toCanonicalUrl("/blog") },
        { "@type": "ListItem", position: 3, name: text(hero.title) || title, item: url },
      ],
    },
  ];
  return toGraph(nodes);
}

export function buildBlogListingGraph(blogs = []) {
  const entries = blogs
    .filter((b) => safeSlug(b?.slug) && (text(b.hero?.title) || text(b.seo?.title)))
    .map((b) => ({ url: toCanonicalUrl(`/blog/${b.slug}`), name: text(b.hero?.title) || text(b.seo?.title) }));
  return toGraph([
    {
      "@type": "CollectionPage",
      "@id": `${toCanonicalUrl("/blog")}#webpage`,
      url: toCanonicalUrl("/blog"),
      name: "Blog",
      description: "Eye care articles, patient guides, and medical insights from Pixel Eye Hospitals.",
      isPartOf: websiteRef(),
      mainEntity: entries.length ? itemList(entries) : undefined,
    },
  ]);
}
