import { useEffect, useState } from "react";
import BlogDetailPage from "@/pagecomponent/Blog/BlogDetailPage";
import { fetchBlogBySlug, fetchBlogBySlugResult, fetchPublishedBlogSlugs, fetchPublishedBlogsPage } from "@/lib/apiService";
import { adaptApiBlogListToLocal, adaptApiBlogToLocal } from "@/lib/blogAdapter";
import { fetchAllPublishedBlogItems } from "@/lib/seo/sitemap";
import { getSharedPublishedBlogItems } from "@/lib/sharedPublishedBlogs";
import { buildRelatedBlogs, toSuggestedBlogCard } from "@/lib/blogSidebarData";

export default function BlogDetailRoute({ blog: initialBlog }) {
  const [blog, setBlog] = useState(initialBlog);

  useEffect(() => {
    if (window.location.hash === "#blog-detail") {
      document.getElementById("blog-detail")?.scrollIntoView();
    }
  }, [initialBlog?.slug]);

  useEffect(() => {
    if (!initialBlog?.slug) return;
    async function loadBlogClientSide() {
      console.log(`[Client Fetch] Fetching single blog detail for slug: ${initialBlog.slug}...`);
      const apiData = await fetchBlogBySlug(initialBlog.slug);
      console.log("[Client Fetch Single Blog Raw Payload]:", apiData);
      const adapted = adaptApiBlogToLocal(apiData);
      console.log("[Client Fetch Single Blog Adapted]:", adapted);
      console.log("[Slug Suggested Reads API data]:", initialBlog?.suggestedBlogs || []);
      if (adapted) {
        setBlog({ ...adapted, suggestedBlogs: initialBlog.suggestedBlogs });
      }
    }

    loadBlogClientSide();
  }, [initialBlog?.slug]);

  if (!blog) return null;

  return <BlogDetailPage blog={blog} />;
}

export async function getStaticPaths() {
  const slugs = await fetchPublishedBlogSlugs();
  const paths = slugs.map((slug) => ({ params: { slug } }));

  return {
    paths,
    fallback: "blocking",
  };
}

export async function getStaticProps({ params }) {
  const result = await fetchBlogBySlugResult(params.slug);

  // A genuine 404 from the API is a real 404. A temporary upstream failure must NOT become a
  // cached 404: throwing keeps the previously generated page during ISR revalidation and
  // avoids caching an error for first-time (fallback: "blocking") renders.
  if (result.status === "error") {
    throw new Error(`Blog API unavailable while generating /blog/${params.slug}`);
  }

  const blog = adaptApiBlogToLocal(result.data);
  if (!blog || blog.status !== "published") {
    return { notFound: true, revalidate: 60 };
  }

  // Fetch complete published candidates so CMS IDs and older related articles remain resolvable.
  // Failure throws, allowing ISR to retain the prior good page instead of replacing suggestions with an empty list.
  const publishedApiBlogs = await getSharedPublishedBlogItems(() => fetchAllPublishedBlogItems(fetchPublishedBlogsPage));
  const candidateBlogs = adaptApiBlogListToLocal(publishedApiBlogs);
  const suggestedBlogs = buildRelatedBlogs(blog, candidateBlogs, 6).map(toSuggestedBlogCard).filter(Boolean);

  return {
    props: { blog: { ...blog, suggestedBlogs } },
    revalidate: 60,
  };
}
