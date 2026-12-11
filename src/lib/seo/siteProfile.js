/**
 * siteProfile.js
 * ──────────────
 * Verified facts about the hospital used by structured data. Everything here is derived from
 * existing visible site data (footer contact block, logo asset) so JSON-LD can never drift from
 * what users see. Unknown facts (hours, geo, branch phones, ratings, founding date, registration
 * ids, hospital-vs-clinic facility classification) are deliberately NOT represented.
 */

import { FOOTER_CONTENT } from "@/constant/footerContent";
import { toAbsoluteUrl, toCanonicalUrl } from "./canonical";

// Visible brand: header/footer logo alt text and the footer copyright line use "Pixel Eye Hospital";
// titles/blog use "Pixel Eye Hospitals". Primary name = the visible established form; the other
// is an alternateName (see the approval backlog for the owner's naming decision).
export const ORG_NAME = "Pixel Eye Hospital";
export const ORG_ALTERNATE_NAME = "Pixel Eye Hospitals";
export const LOGO_PATH = "/assets/Header/brandlogo.png";

export const entityId = {
  organization: () => `${toCanonicalUrl("/")}#organization`,
  website: () => `${toCanonicalUrl("/")}#website`,
  clinic: (key) => `${toCanonicalUrl("/")}#location-${key}`,
  page: (path) => `${toCanonicalUrl(path)}#webpage`,
  service: (path) => `${toCanonicalUrl(path)}#service`,
  person: (slug) => `${toCanonicalUrl(`/doctors/${slug}`)}#person`,
  article: (slug) => `${toCanonicalUrl(`/blog/${slug}`)}#article`,
};

const contacts = FOOTER_CONTENT.contacts || [];
const telHref = contacts.find((c) => c.href?.startsWith("tel:"))?.href;
const mailHref = contacts.find((c) => c.href?.startsWith("mailto:"))?.href;

export const ORG_TELEPHONE = telHref ? telHref.replace(/^tel:/, "") : undefined;
export const ORG_EMAIL = mailHref ? mailHref.replace(/^mailto:/, "") : undefined;

/** Strip tracking/share parameters from a profile URL (e.g. fbclid, igsh). */
function cleanProfileUrl(href) {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return undefined;
  }
}

export const SOCIAL_PROFILES = (FOOTER_CONTENT.social || [])
  .filter((item) => ["Facebook", "Instagram", "YouTube"].includes(item.label)) // WhatsApp is a chat link, not a profile
  .map((item) => cleanProfileUrl(item.href))
  .filter(Boolean);

// Footer location blocks are the only verified location data. Branch names come from the
// neighbourhood named in each visible address.
const LOCATION_KEYS = [
  { key: "kukatpally", label: "Kukatpally", match: /Kukatpally/i },
  { key: "sanath-nagar", label: "Sanath Nagar", match: /Sanath Nagar/i },
];
const ADDRESS_PATTERN = /^(.*),\s*Hyderabad,\s*Telangana\s+(\d{6})$/;

export function getLocations(items = contacts) {
  const locations = [];
  for (const spec of LOCATION_KEYS) {
    const item = items.find((c) => c.href?.includes("maps.app.goo.gl") && spec.match.test(c.text));
    const parsed = item?.text?.trim().match(ADDRESS_PATTERN);
    if (!item || !parsed) continue; // unparseable → omit rather than guess
    locations.push({
      key: spec.key,
      label: spec.label,
      streetAddress: parsed[1].trim(),
      addressLocality: "Hyderabad",
      addressRegion: "Telangana",
      postalCode: parsed[2],
      addressCountry: "IN",
      hasMap: item.href,
    });
  }
  return locations;
}

export const logoUrl = () => toAbsoluteUrl(LOGO_PATH);

/** Minimal reference to the canonical organization entity. */
export function organizationRef() {
  return { "@type": "Organization", "@id": entityId.organization(), name: ORG_NAME };
}
