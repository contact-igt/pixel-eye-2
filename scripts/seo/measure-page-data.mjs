import { readdir, readFile, stat, mkdir, writeFile } from "node:fs/promises";
import { resolve, relative, join } from "node:path";
import { gzipSync, brotliCompressSync } from "node:zlib";

const BUILD = resolve(".next");
const OUT = process.argv[2] || "docs/seo/phase-5/final-performance-report.json";

function encodedSizes(buffer) {
  return { bytes: buffer.length, gzipBytes: gzipSync(buffer).length, brotliBytes: brotliCompressSync(buffer).length };
}

async function fileSizes(path) {
  const buffer = await readFile(path);
  return encodedSizes(buffer);
}

function sumFields(items, keySet) {
  const result = {};
  for (const key of keySet) {
    const values = items.filter((item) => Object.hasOwn(item, key)).map((item) => item[key]);
    result[key] = {
      itemCount: values.length,
      serializedValueBytes: values.reduce((total, value) => total + Buffer.byteLength(JSON.stringify(value)), 0),
      sampleType: Array.isArray(values[0]) ? "array" : typeof values[0],
    };
  }
  return result;
}

async function collectFiles(dir, suffixes) {
  const output = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) output.push(...await collectFiles(path, suffixes));
    else if (suffixes.some((suffix) => entry.name.toLowerCase().endsWith(suffix))) output.push(path);
  }
  return output;
}

const listingJsonPath = resolve(BUILD, "server/pages/blog.json");
const listingHtmlPath = resolve(BUILD, "server/pages/blog.html");
const listingJson = JSON.parse(await readFile(listingJsonPath, "utf8"));
const listing = listingJson?.pageProps?.initialBlogs;
if (!Array.isArray(listing)) throw new Error("Built /blog page has no initialBlogs array");
const listingPage = {
  path: "/blog",
  pageData: await fileSizes(listingJsonPath),
  html: await fileSizes(listingHtmlPath),
  articleCount: listing.length,
  initialBlogsPropBytes: Buffer.byteLength(JSON.stringify(listing)),
  initialBlogsFieldBreakdown: sumFields(listing, [...new Set(listing.flatMap((item) => Object.keys(item)))]),
};

const articleDir = resolve(BUILD, "server/pages/blog");
const articleFiles = (await readdir(articleDir)).filter((file) => file.endsWith(".json") && file !== "build-manifest.json");
const articlePages = [];
for (const file of articleFiles) {
  const slug = file.slice(0, -5);
  if (slug.startsWith("[")) continue;
  const jsonPath = join(articleDir, file);
  const htmlPath = join(articleDir, `${slug}.html`);
  const payload = JSON.parse(await readFile(jsonPath, "utf8"));
  const blog = payload?.pageProps?.blog;
  if (!blog?.slug) continue;
  articlePages.push({
    slug: blog.slug,
    pageData: await fileSizes(jsonPath),
    html: await fileSizes(htmlPath),
    blogFieldBytes: Object.fromEntries(Object.entries(blog).map(([key, value]) => [key, Buffer.byteLength(JSON.stringify(value))])),
  });
}
articlePages.sort((a, b) => a.slug.localeCompare(b.slug));

const buildManifest = JSON.parse(await readFile(resolve(BUILD, "build-manifest.json"), "utf8"));
async function routeBundle(route) {
  const relativeAssets = [...new Set([...(buildManifest.rootMainFiles || []), ...(buildManifest.pages?.[route] || [])])];
  const files = [];
  for (const file of relativeAssets) {
    const path = resolve(BUILD, file);
    const fileStat = await stat(path).catch(() => null);
    if (fileStat) files.push({ path: file, bytes: fileStat.size, type: file.endsWith(".css") ? "css" : file.endsWith(".js") ? "js" : "other" });
  }
  return {
    files,
    javascriptBytes: files.filter((file) => file.type === "js").reduce((total, file) => total + file.bytes, 0),
    cssBytes: files.filter((file) => file.type === "css").reduce((total, file) => total + file.bytes, 0),
  };
}

const imageExtensions = [".avif", ".gif", ".jpg", ".jpeg", ".png", ".svg", ".webp"];
const publicFiles = await collectFiles(resolve("public"), imageExtensions);
const localImageBytes = await Promise.all(publicFiles.map(async (path) => ({ path: relative(resolve("public"), path).replaceAll("\\", "/"), bytes: (await stat(path)).size })));
const bundle = {
  blogListing: await routeBundle("/blog"),
  blogArticleTemplate: await routeBundle("/blog/[slug]"),
};

const output = {
  generatedAt: new Date().toISOString(),
  label: OUT.includes("after") ? "after" : "baseline",
  measurementNotes: {
    origin: "Local Next.js production build artifacts in .next; not a network transfer measurement.",
    gzipAndBrotli: "Deterministic local compression estimates over generated HTML/page-data bytes; actual CDN transfer may differ.",
    bundleScope: "Root main files plus route-specific build-manifest files; does not include remote scripts or browser runtime requests.",
  },
  runtime: { node: process.version },
  blogListing: listingPage,
  blogArticles: {
    count: articlePages.length,
    totalPageDataBytes: articlePages.reduce((total, page) => total + page.pageData.bytes, 0),
    totalHtmlBytes: articlePages.reduce((total, page) => total + page.html.bytes, 0),
    pages: articlePages,
  },
  bundles: bundle,
  localPublicImages: {
    fileCount: localImageBytes.length,
    totalBytes: localImageBytes.reduce((total, file) => total + file.bytes, 0),
    files: localImageBytes,
  },
};

await mkdir(resolve(OUT, ".."), { recursive: true });
await writeFile(resolve(OUT), JSON.stringify(output, null, 2));
console.log(JSON.stringify({
  output: OUT,
  listingPageDataBytes: listingPage.pageData.bytes,
  listingHtmlBytes: listingPage.html.bytes,
  initialBlogsPropBytes: listingPage.initialBlogsPropBytes,
  listingArticles: listingPage.articleCount,
  articlePageDataBytes: output.blogArticles.totalPageDataBytes,
  articleCount: articlePages.length,
  listingInitialJsBytes: bundle.blogListing.javascriptBytes,
  articleTemplateInitialJsBytes: bundle.blogArticleTemplate.javascriptBytes,
  localImageCount: output.localPublicImages.fileCount,
  localImageBytes: output.localPublicImages.totalBytes,
}, null, 2));
