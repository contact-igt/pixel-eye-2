import { serializeJsonLd } from "@/lib/seo/jsonLd";

/**
 * Renders one JSON-LD script. Render as a normal element OUTSIDE next/head: the Head manager ignores <script>, so inside Head it goes stale on client navigation so it
 * is part of the server-rendered HTML and is replaced, not duplicated, on client navigation.
 */
export default function JsonLd({ data, id = "structured-data" }) {
  if (!data) return null;
  return (
    <script
      key={id}
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
