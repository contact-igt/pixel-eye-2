import { readFile } from "node:fs/promises";
import sharp from "sharp";

const inventory = JSON.parse(await readFile("docs/seo/phase-3/blog-content-inventory.json", "utf8"));
const columns = 4;
const cellWidth = 340;
const cellHeight = 230;
const imageWidth = 320;
const imageHeight = 180;

const layers = await Promise.all(inventory.articles.map(async (article, index) => {
  const response = await fetch(article.featuredImage.url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${article.slug} image returned HTTP ${response.status}`);
  const source = Buffer.from(await response.arrayBuffer());
  const image = await sharp(source).resize(imageWidth, imageHeight, { fit: "contain", background: "white" }).jpeg({ quality: 82 }).toBuffer();
  const label = Buffer.from(`<svg width="${imageWidth}" height="35"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="23" font-size="13" font-family="Arial" fill="#111">${article.slug}</text></svg>`);
  const left = (index % columns) * cellWidth + 10;
  const top = Math.floor(index / columns) * cellHeight + 8;
  return [{ input: image, left, top }, { input: label, left, top: top + imageHeight + 3 }];
}));

await sharp({
  create: {
    width: columns * cellWidth,
    height: Math.ceil(inventory.articles.length / columns) * cellHeight,
    channels: 3,
    background: "#d8dee8",
  },
})
  .composite(layers.flat())
  .jpeg({ quality: 90 })
  .toFile("docs/seo/phase-3/blog-image-contact-sheet.jpg");

console.log(`Created contact sheet for ${inventory.articles.length} published article covers.`);
