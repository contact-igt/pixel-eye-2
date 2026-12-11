// Generates src/lib/heroImageDimensions.json: intrinsic width/height for every local
// hero image rendered by HeroBanner / Home Banner. The dimensions let the browser reserve
// the hero's height before the image arrives (prevents layout shift on slow networks).
//
// Usage (against a running production server):
//   BASE_URL=http://localhost:3055 node scripts/generate-hero-dimensions.mjs
// Only reads pages and image metadata; writes only the JSON manifest above.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const BASE = process.env.BASE_URL || "http://localhost:3055";
const PAGES = (process.env.PAGES ||
  "/,/about,/appointment,/doctors,/service,/service/cataract,/service/dryeye,/service/glaucoma,/service/keratoconus,/service/lasik,/service/pediatric,/service/retina,/service/squint,/doctors/abdul-rasheed,/doctors/krishna-poojita,/doctors/niharika-tupuda,/doctors/roma-johri,/doctors/udaya-sree,/doctors/asha-samdani,/blog,/privacy-policy,/terms-and-conditions,/thank-you,/does-not-exist")
  .split(",");

const found = new Set();
for (const page of PAGES) {
  const html = await (await fetch(BASE + page)).text();
  for (const pic of html.matchAll(/<picture>([\s\S]*?)<\/picture>/g)) {
    for (const m of pic[1].matchAll(/(?:srcSet|src)="([^"]+)"/gi)) {
      for (const candidate of m[1].split(",")) {
        const raw = candidate.trim().split(/\s+/)[0].replace(/&amp;/g, "&");
        let path = raw;
        if (raw.startsWith("/_next/image")) path = decodeURIComponent(new URL(raw, BASE).searchParams.get("url") || "");
        if (/^\/assets\/.+\.(jpe?g|png|webp)$/i.test(path)) found.add(path);
      }
    }
  }
}

const out = {};
for (const path of [...found].sort()) {
  const meta = await sharp(`public${path}`).metadata();
  out[path] = [meta.width, meta.height];
}
await writeFile("src/lib/heroImageDimensions.json", JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${Object.keys(out).length} hero images`);
