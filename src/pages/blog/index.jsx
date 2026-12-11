import { useEffect, useState } from "react";
import BlogListingPage from "@/pagecomponent/Blog/BlogListingPage";
import { fetchPublishedBlogsPage, fetchPublishedBlogsPageResilient } from "@/lib/apiService";
import { adaptApiBlogListToLocal } from "@/lib/blogAdapter";
import { toListingBlogCard } from "@/lib/blogSidebarData";

// Compact cards only: the listing never needs article bodies (see toListingBlogCard).
const toListingCards = (items) => adaptApiBlogListToLocal(items).map(toListingBlogCard).filter(Boolean);

export default function BlogIndexPage({ initialBlogs = [] }) {
  const [blogs, setBlogs] = useState(initialBlogs);

  useEffect(() => {
    async function loadBlogsClientSide() {
      console.log("[Client Fetch] Fetching published blogs from API...");
      try {
        // Throws on network error, non-2xx, unsuccessful or malformed payloads, so a failure is
        // distinguishable from a genuine empty result.
        const { items } = await fetchPublishedBlogsPage(1, 50);
        // A successful response (including a legitimately empty one) is authoritative.
        setBlogs(toListingCards(items));
      } catch (err) {
        // Failure: keep the server-rendered list instead of blanking the page.
        console.warn("[Client Fetch] Blog list refresh failed; keeping server-rendered list.", err);
      }
    }

    loadBlogsClientSide();
  }, []);

  return <BlogListingPage blogs={blogs} />;
}

export async function getStaticProps() {
  // Throws on upstream failure: ISR then keeps the last good listing instead of regenerating an
  // empty one (and a first-time build fails loudly rather than shipping an empty listing).
  const { items } = await fetchPublishedBlogsPageResilient(1, 50);
  const blogs = toListingCards(items);

  return {
    props: {
      initialBlogs: blogs,
    },
    revalidate: 60,
  };
}
