import Head from "next/head";
import JsonLd from "./JsonLd";
import { BRAND } from "@/lib/seo/pageMeta";
import {
  isIndexableEnvironment,
  toAbsoluteUrl,
  toCanonicalUrl,
} from "@/lib/seo/canonical";

/**
 * Shared presentational SEO tag set. Every page type (static pages, blog, doctors)
 * renders its metadata through this component so canonical, robots, Open Graph and
 * Twitter tags are generated identically and never duplicated.
 */
export default function SeoTags({
  title,
  description,
  path,
  noIndex = false,
  ogType = "website",
  image,
  jsonLd,
  children,
}) {
  const indexable = !noIndex && isIndexableEnvironment();
  const canonical = noIndex ? undefined : toCanonicalUrl(path);
  const imageUrl = toAbsoluteUrl(image);

  return (
    <>
      <Head>
        <title key="title">{title}</title>
        {description ? (
          <meta key="description" name="description" content={description} />
        ) : null}
        {canonical ? (
          <link key="canonical" rel="canonical" href={canonical} />
        ) : null}
        <meta
          key="robots"
          name="robots"
          content={indexable ? "index, follow" : "noindex, follow"}
        />
        {noIndex ? null : (
          <>
            <meta key="og:type" property="og:type" content={ogType} />
            <meta key="og:site_name" property="og:site_name" content={BRAND} />
            <meta key="og:title" property="og:title" content={title} />
            {description ? (
              <meta
                key="og:description"
                property="og:description"
                content={description}
              />
            ) : null}
            <meta key="og:url" property="og:url" content={canonical} />
            {imageUrl ? (
              <meta key="og:image" property="og:image" content={imageUrl} />
            ) : null}
            <meta
              key="twitter:card"
              name="twitter:card"
              content={imageUrl ? "summary_large_image" : "summary"}
            />
            <meta key="twitter:title" name="twitter:title" content={title} />
            {description ? (
              <meta
                key="twitter:description"
                name="twitter:description"
                content={description}
              />
            ) : null}
            {imageUrl ? (
              <meta
                key="twitter:image"
                name="twitter:image"
                content={imageUrl}
              />
            ) : null}
          </>
        )}
        {children}
      </Head>
      {/* Outside <Head>: Next's client head manager does not manage <script> tags, so a script inside Head
        would keep the first page's markup after client navigation. A normal React element is
        server-rendered and updated/removed on every route change. */}
      {noIndex ? null : <JsonLd data={jsonLd} />}
    </>
  );
}
