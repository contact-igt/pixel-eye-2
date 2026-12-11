/**
 * Explicit, frontend-only topical relationships for existing published articles.
 * Evidence is based on the current article title, excerpt and section headings in the public CMS payload.
 * These links are navigation aids to existing pages, not claims that a reader needs a treatment.
 */
export const ARTICLE_TREATMENT_RELATIONSHIPS = Object.freeze({
  "common-myths-about-eye-injections": { treatment: "retina", evidence: "Article covers retinal conditions and intravitreal injection expectations; CMS category is Retina." },
  "what-is-diabetic-retinopathy": { treatment: "retina", evidence: "Article headings cover retinal effects, symptoms, stages and care of diabetic retinopathy." },
  "what-are-the-options-to-improve-vision-in-keratoconus": { treatment: "keratoconus", evidence: "Article compares vision correction options and includes a keratoconus treatment heading." },
  "what-is-corneal-cross-linking": { treatment: "keratoconus", evidence: "Article explains corneal cross-linking in the context of keratoconus." },
  "what-is-keratoconus": { treatment: "keratoconus", evidence: "Article explains keratoconus, diagnosis, progression and existing care options." },
  "not-suitable-for-lasik-understanding-phakic-iol-icl-and-ipcl": { treatment: "lasik", evidence: "Article compares alternatives for readers assessed as unsuitable for laser vision correction." },
  "can-you-have-laser-vision-correction-at-40-years-of-age": { treatment: "lasik", evidence: "Article discusses eligibility considerations for LASIK, SMILE and PRK after age 40." },
  "common-problems-after-laser-refractive-correction": { treatment: "lasik", evidence: "Article discusses recovery concerns and possible problems after LASIK, SMILE and PRK." },
  "smile-vs-prk-vs-lasik-what-is-the-difference": { treatment: "lasik", evidence: "Article directly compares LASIK, SMILE and PRK." },
  "what-are-the-different-surgeries-available-for-vision-correction": { treatment: "lasik", evidence: "Article describes existing refractive surgery options including LASIK, SMILE and PRK; CMS category is Lasik." },
  "how-is-laser-vision-correction-planned": { treatment: "lasik", evidence: "Article headings explain the assessment and planning steps before laser vision correction." },
  "what-treatment-options-do-we-offer-for-dry-eye": { treatment: "dryeye", evidence: "Article headings list dry-eye management options; a legacy CMS link also targets the dry-eye treatment route." },
  "what-tests-are-done-to-diagnose-dry-eye": { treatment: "dryeye", evidence: "Article headings cover diagnostic tests and evaluation for dry eye." },
  "meibomian-gland-dysfunction-a-common-cause-of-dry-eye": { treatment: "dryeye", evidence: "Article connects meibomian gland dysfunction with dry-eye symptoms, diagnosis and care." },
  "what-are-the-different-types-of-dry-eye": { treatment: "dryeye", evidence: "Article distinguishes aqueous-deficient, evaporative and mixed dry eye." },
  "can-diabetics-undergo-cataract-surgery": { treatment: "cataract", evidence: "Article covers cataract surgery planning for people with diabetes." },
  "can-you-be-glass-free-after-cataract-surgery": { treatment: "cataract", evidence: "Article discusses vision expectations and lens options after cataract surgery." },
  "cataract-surgery-pre-and-post-operative-care": { treatment: "cataract", evidence: "Article headings cover preparation, postoperative care and recovery after cataract surgery." },
  "how-to-decide-which-cataract-lens-is-suitable-for-you": { treatment: "cataract", evidence: "Article compares patient factors considered when selecting a cataract lens; CMS category is Cataract." },
  "what-are-the-different-types-of-lenses-used-in-cataract-surgery": { treatment: "cataract", evidence: "Article explains monofocal, toric, multifocal/trifocal and EDOF lens categories." },
  "what-are-the-different-types-of-cataract-surgery": { treatment: "cataract", evidence: "Article compares phacoemulsification, small-incision and femtosecond laser-assisted cataract procedures." },
});

export const TREATMENT_RELATIONSHIP_TARGETS = Object.freeze({
  cataract: { path: "/service/cataract", label: "Cataract Surgery" },
  lasik: { path: "/service/lasik", label: "LASIK and Refractive Surgery" },
  retina: { path: "/service/retina", label: "Retina Care" },
  glaucoma: { path: "/service/glaucoma", label: "Glaucoma Care" },
  dryeye: { path: "/service/dryeye", label: "Dry Eye Care" },
  squint: { path: "/service/squint", label: "Squint Care" },
  keratoconus: { path: "/service/keratoconus", label: "Keratoconus Care" },
  pediatric: { path: "/service/pediatric", label: "Paediatric Eye Care" },
});

export function getArticleTreatmentRelationship(slug) {
  const relationship = ARTICLE_TREATMENT_RELATIONSHIPS[slug];
  if (!relationship) return null;
  const target = TREATMENT_RELATIONSHIP_TARGETS[relationship.treatment];
  if (!target) return null;
  return { slug, treatment: relationship.treatment, ...target, evidence: relationship.evidence };
}

export function getArticleSlugsForTreatment(treatmentSlug) {
  return Object.entries(ARTICLE_TREATMENT_RELATIONSHIPS)
    .filter(([, relationship]) => relationship.treatment === treatmentSlug)
    .map(([slug]) => slug);
}
