import { readFile, writeFile } from "node:fs/promises";

const inventoryPath = "docs/seo/phase-3/blog-content-inventory.json";
const crawlPath = "docs/seo/validation/route-inventory.json";
const checkedLinksPath = "docs/seo/validation/internal-link-inventory.json";
const relationshipSourcePath = "src/lib/seo/contentRelationships.js";

const [inventory, crawl, checkedLinks, relationshipSource] = await Promise.all([
  readFile(inventoryPath, "utf8").then(JSON.parse),
  readFile(crawlPath, "utf8").then(JSON.parse),
  readFile(checkedLinksPath, "utf8").then(JSON.parse),
  readFile(relationshipSourcePath, "utf8"),
]);

const targets = Object.fromEntries([...relationshipSource.matchAll(/^\s*(\w+): \{ path: "([^"]+)", label: "([^"]+)" \},?$/gm)]
  .map((match) => [match[1], { path: match[2], label: match[3] }]));
const relationships = [...relationshipSource.matchAll(/^\s*"([^"]+)": \{ treatment: "([^"]+)", evidence: "([^"]+)" \},?$/gm)];
const routes = new Map(crawl.routes.map((route) => [route.path, route]));
const linkTargets = new Map(checkedLinks.links.map((link) => [link.path, link]));

const articles = inventory.articles.map((article) => {
  const relationship = relationships.find((match) => match[1] === article.slug);
  const result = {
    slug: article.slug,
    publicUrl: article.publicUrl,
    baselineCmsBodyLinkCount: article.existingBodyLinks.length,
    baselineCmsBodyLinks: article.existingBodyLinks.map(({ destination, anchorText, emptyAnchor }) => ({ destination, anchorText, emptyAnchor })),
  };
  if (!relationship) return { ...result, relationship: null, postBuild: null };

  const [, , treatment] = relationship;
  const target = targets[treatment];
  const route = routes.get(`/blog/${article.slug}`);
  const rendered = route?.links?.some((link) => link.path === target.path && link.anchor === target.label) || false;
  const checked = linkTargets.get(target.path);

  return {
    ...result,
    relationship: { treatment, destination: target.path, anchorText: target.label, evidence: relationship[3] },
    postBuild: {
      serverRendered: rendered,
      verifiedDestinationStatus: checked?.status ?? null,
      redirected: checked?.isRedirect ?? null,
      canonicalPathChanged: checked?.canonicalPathChanged ?? null,
    },
  };
});

const output = {
  generatedAt: crawl.generatedAt,
  sourceInventory: inventory.source,
  eligibleArticleCount: articles.length,
  articlesWithVerifiedContextualTreatmentLink: articles.filter((article) => article.postBuild?.serverRendered && article.postBuild.verifiedDestinationStatus === 200).length,
  baselineCmsBodyLinkCount: articles.reduce((count, article) => count + article.baselineCmsBodyLinkCount, 0),
  baselineArticlesWithCmsBodyLinks: articles.filter((article) => article.baselineCmsBodyLinkCount > 0).length,
  globalNavigationLinksExcluded: true,
  articles,
};

await writeFile("docs/seo/validation/article-treatment-link-inventory.json", JSON.stringify(output, null, 2));
console.log(`Article link baseline: ${output.baselineCmsBodyLinkCount} CMS body links on ${output.baselineArticlesWithCmsBodyLinks} articles; ${output.articlesWithVerifiedContextualTreatmentLink}/${output.eligibleArticleCount} new contextual links verified.`);
