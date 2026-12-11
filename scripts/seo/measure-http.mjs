// Production-mode HTTP measurement (no browser). Usage: node scripts/seo/measure-http.mjs <base-url> <out.json>
// Measures HTML, __NEXT_DATA__, JS/CSS referenced by the document (decoded + brotli/gzip estimates), image/font references, TTFB.
import { gzipSync, brotliCompressSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const BASE = (process.argv[2] || "http://localhost:3055").replace(/\/$/, "");
const OUT = process.argv[3] || "docs/seo/phase-4/http-measure.json";
const enc = (buf) => ({ bytes: buf.length, gzipBytes: gzipSync(buf).length, brotliBytes: brotliCompressSync(buf).length });
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const assetCache = new Map();
async function asset(path) {
  if (!assetCache.has(path)) {
    const res = await fetch(BASE + path);
    assetCache.set(path, enc(Buffer.from(await res.arrayBuffer())));
  }
  return assetCache.get(path);
}

const routes = [];
for (const path of urls) {
  const ttfbs = [];
  let html;
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    const res = await fetch(BASE + path);
    const reader = res.body.getReader();
    await reader.read();
    ttfbs.push(performance.now() - t);
    const rest = [];
    let chunk;
    const first = [];
    while (!(chunk = await reader.read()).done) rest.push(chunk.value);
    html = Buffer.from(await new Blob([...rest]).arrayBuffer());
    if (i === 0) html = Buffer.concat([html]);
  }
  const res = await fetch(BASE + path);
  html = Buffer.from(await res.arrayBuffer());
  const text = html.toString("utf8");
  const nextData = text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1] || "";
  const js = [...new Set([...text.matchAll(/<script[^>]+src="([^"]+_next\/static[^"]+\.js)"/g)].map((m) => m[1]))];
  const css = [...new Set([...text.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((m) => m[1]))];
  const fonts = [...new Set([...text.matchAll(/<link[^>]+rel="preload"[^>]+as="font"[^>]*href="([^"]+)"|<link[^>]+href="([^"]+\.woff2?)"/g)].map((m) => m[1] || m[2]))];
  const imgs = [...text.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  const sum = async (list) => { let b = 0, g = 0, br = 0; for (const p of list) { const s = await asset(p); b += s.bytes; g += s.gzipBytes; br += s.brotliBytes; } return { count: list.length, bytes: b, gzipBytes: g, brotliBytes: br }; };
  routes.push({
    path,
    status: res.status,
    ttfbMsMedian: Math.round(median(ttfbs)),
    html: enc(html),
    nextDataBytes: Buffer.byteLength(nextData),
    javascript: await sum(js),
    css: await sum(css),
    fontReferences: fonts.length,
    imgTags: imgs.length,
    imgLazy: imgs.filter((i) => /loading="lazy"/.test(i)).length,
    imgNextOptimized: imgs.filter((i) => /_next\/image/.test(i)).length,
    imgWithoutDimensions: imgs.filter((i) => !/\bwidth=/.test(i) || !/\bheight=/.test(i)).length,
  });
}
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, node: process.version, method: "5 sequential TTFB samples per route (median), local loopback, warm server; sizes are decoded bytes with gzip/brotli estimates over the bodies", routes }, null, 2));
const pick = (p) => routes.find((r) => r.path === p);
console.table(["/", "/blog", "/service/cataract", "/doctors", "/doctors/abdul-rasheed", "/appointment"].map((p) => { const r = pick(p); return r && { path: p, htmlKB: Math.round(r.html.bytes / 1024), nextDataKB: Math.round(r.nextDataBytes / 1024), jsKB: Math.round(r.javascript.bytes / 1024), cssKB: Math.round(r.css.bytes / 1024), imgs: r.imgTags, ttfb: r.ttfbMsMedian }; }));
console.log("routes measured:", routes.length);
