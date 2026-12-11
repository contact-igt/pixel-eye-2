import SeoTags from "@/common/Seo/SeoTags";
import { buildArticleGraph, buildBlogListingGraph } from "@/lib/seo/structuredData";

export default function BlogSeo({ blog, listingBlogs = [] }) {
  const seo = blog?.seo || {};
  const hero = blog?.hero || {};
  const title = seo.title || hero.title || "Pixel Eye Blog";
  const description = seo.description || hero.excerpt || "Eye care insights from Pixel Eye Hospitals.";
  const ogImage = seo.ogImage || hero.coverImage;
  // Articles always canonicalise to their resolved slug so canonical, sitemap and og:url agree.
  // The listing page passes an explicit path via seo.canonicalUrl.
  const path = blog?.slug ? `/blog/${blog.slug}` : seo.canonicalUrl || "/blog";
  // Article pages get BlogPosting (+ breadcrumb, + MedicalWebPage only for a verified reviewer);
  // the listing (no slug) gets a CollectionPage. Never article markup on the listing.
  const jsonLd = blog?.slug ? buildArticleGraph(blog) : buildBlogListingGraph(listingBlogs);

  return (
    <SeoTags
      title={title}
      description={description}
      path={path}
      noIndex={Boolean(seo.noIndex)}
      ogType={blog?.slug ? "article" : "website"}
      image={ogImage}
      jsonLd={jsonLd}
    />
  );
}
