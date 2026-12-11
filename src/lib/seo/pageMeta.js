/**
 * pageMeta.js
 * ───────────
 * Maintained registry of static public routes and their SEO metadata.
 * Every key here is an indexable, canonical page and is included in /sitemap.xml.
 * Utility / conversion pages that must not be indexed live in NO_INDEX_ROUTES.
 */

export const BRAND = "Pixel Eye Hospitals";

export const PAGE_META = {
  "/": { title: "Eye Hospital in Hyderabad | Pixel Eye Hospitals", description: "Pixel Eye Hospital provides cataract, LASIK, retina, glaucoma, cornea, dry eye, squint and paediatric eye care in Hyderabad." },
  "/about": { title: "About Pixel Eye Hospitals | Expert Eye Care in Hyderabad", description: "Learn about Pixel Eye Hospital, our patient-first approach, experienced ophthalmologists, and comprehensive eye care in Hyderabad." },
  "/appointment": { title: "Book an Eye Care Appointment | Pixel Eye Hospitals", description: "Book an appointment with Pixel Eye Hospital for a comprehensive eye examination, consultation, or treatment in Hyderabad." },
  "/doctors": { title: "Eye Specialists in Hyderabad | Pixel Eye Hospitals Doctors", description: "Meet the ophthalmologists at Pixel Eye Hospital, offering specialist cataract, refractive, cornea, glaucoma, retina, and paediatric eye care." },
  "/service": { title: "Eye Care Treatments in Hyderabad | Pixel Eye Hospitals", description: "Explore comprehensive eye care treatments at Pixel Eye Hospital, including cataract, LASIK, glaucoma, retina, keratoconus, dry eye, squint, and paediatric care." },
  "/service/cataract": { title: "Cataract Surgery in Hyderabad | Pixel Eye Hospitals", description: "Explore advanced cataract evaluation, lens planning, surgery, and recovery support at Pixel Eye Hospital in Hyderabad." },
  "/service/dryeye": { title: "Dry Eye Treatment in Hyderabad | Pixel Eye Hospitals", description: "Get a detailed dry eye evaluation and personalised treatment plan at Pixel Eye Hospital in Hyderabad." },
  "/service/glaucoma": { title: "Glaucoma Treatment in Hyderabad | Pixel Eye Hospitals", description: "Diagnosis, monitoring, laser treatment, and glaucoma surgery are available at Pixel Eye Hospital in Hyderabad." },
  "/service/keratoconus": { title: "Keratoconus Treatment in Hyderabad | Pixel Eye Hospitals", description: "Specialist keratoconus diagnosis and corneal care at Pixel Eye Hospital in Hyderabad." },
  "/service/lasik": { title: "LASIK Eye Surgery in Hyderabad | Pixel Eye Hospitals", description: "Learn about LASIK and refractive surgery options, suitability assessment, and personalised vision correction at Pixel Eye Hospital." },
  "/service/pediatric": { title: "Paediatric Eye Care in Hyderabad | Pixel Eye Hospitals", description: "Specialist eye care for children, including vision assessment, squint management, and paediatric ophthalmology services." },
  "/service/retina": { title: "Retina Treatment in Hyderabad | Pixel Eye Hospitals", description: "Advanced retinal evaluation and treatment for retinal conditions at Pixel Eye Hospital in Hyderabad." },
  "/service/squint": { title: "Squint Treatment in Hyderabad | Pixel Eye Hospitals", description: "Specialist squint and strabismus evaluation, treatment, and surgery at Pixel Eye Hospital in Hyderabad." },
  "/privacy-policy": { title: "Privacy Policy | Pixel Eye Hospitals", description: "Read the Pixel Eye Hospital privacy policy." },
  "/terms-and-conditions": { title: "Terms and Conditions | Pixel Eye Hospitals", description: "Read the Pixel Eye Hospital terms and conditions." },
};

/**
 * Routes whose metadata is supplied by their own page component (via BlogSeo / doctor Head)
 * rather than PAGE_META. The shared Seo component renders nothing for these.
 */
export const SELF_MANAGED_ROUTES = new Set(["/blog", "/blog/[slug]", "/doctors/[slug]"]);

/** Utility / confirmation / redirect-only / error routes: never indexed, never in the sitemap. */
export const NO_INDEX_ROUTES = new Set([
  "/thank-you",
  "/error",
  "/blogs",
  "/newsletter/resubscribe",
  "/newsletter/unsubscribe",
  "/newsletter/verify",
  "/404",
  "/500",
  "/_error",
]);

/** Static route paths eligible for the sitemap (excluding /blog, handled separately). */
export const STATIC_SITEMAP_ROUTES = Object.keys(PAGE_META);
