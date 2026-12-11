import { describe, expect, it } from "vitest";
import { PAGE_META } from "./pageMeta";
import { ARTICLE_TREATMENT_RELATIONSHIPS, getArticleSlugsForTreatment, getArticleTreatmentRelationship, TREATMENT_RELATIONSHIP_TARGETS } from "./contentRelationships";

describe("existing article relationships", () => {
  it("maps existing articles only to canonical treatment routes", () => {
    for (const [slug, relation] of Object.entries(ARTICLE_TREATMENT_RELATIONSHIPS)) {
      const target = getArticleTreatmentRelationship(slug);
      expect(PAGE_META[target.path]).toBeDefined();
      expect(target.treatment).toBe(relation.treatment);
      expect(target.evidence).toBeTruthy();
    }
  });

  it("covers the existing service taxonomy without assigning every service a fabricated article", () => {
    expect(Object.keys(TREATMENT_RELATIONSHIP_TARGETS).sort()).toEqual([
      "cataract", "dryeye", "glaucoma", "keratoconus", "lasik", "pediatric", "retina", "squint",
    ]);
    expect(getArticleSlugsForTreatment("glaucoma")).toEqual([]);
    expect(getArticleSlugsForTreatment("lasik")).toContain("smile-vs-prk-vs-lasik-what-is-the-difference");
  });

  it("returns no relationship for a new or unknown article", () => {
    expect(getArticleTreatmentRelationship("new-general-eye-health-article")).toBeNull();
  });
});
