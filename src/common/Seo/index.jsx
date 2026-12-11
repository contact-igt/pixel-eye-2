import { useRouter } from "next/router";
import SeoTags from "./SeoTags";
import { buildStaticPageGraph } from "@/lib/seo/structuredData";
import { BRAND, NO_INDEX_ROUTES, PAGE_META, SELF_MANAGED_ROUTES } from "@/lib/seo/pageMeta";

/**
 * Shared SEO component rendered once from _app.
 *
 * Metadata precedence:
 *   1. Pages in SELF_MANAGED_ROUTES (blog listing/articles, doctor profiles) supply their own
 *      metadata through SeoTags, so this component renders nothing for them.
 *   2. Registered static routes use PAGE_META.
 *   3. Everything else (error pages, unknown routes, utility pages) is noindex with a neutral title.
 */
export default function Seo() {
  const router = useRouter();
  const path = router.pathname;

  if (SELF_MANAGED_ROUTES.has(path)) return null;

  const meta = PAGE_META[path];
  if (!meta || NO_INDEX_ROUTES.has(path)) {
    return <SeoTags title={BRAND} noIndex />;
  }

  return <SeoTags title={meta.title} description={meta.description} path={path} jsonLd={buildStaticPageGraph(path)} />;
}
