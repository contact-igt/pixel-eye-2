import { fetchPublishedBlogsPage } from "@/lib/apiService";
import { createSitemapHandler } from "@/lib/seo/sitemapHandler";

// Served publicly at /sitemap.xml via a rewrite in next.config.mjs.
// Generation has a 20 s internal deadline, so allow the function up to 30 s.
export const config = { maxDuration: 30 };

export default createSitemapHandler({ fetchPage: fetchPublishedBlogsPage });
