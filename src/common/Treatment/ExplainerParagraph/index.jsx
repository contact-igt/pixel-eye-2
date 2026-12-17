/**
 * Renders one explainer paragraph. A paragraph is either:
 *  - a plain string,
 *  - { before, anchor, href, after } (single inline link), or
 *  - { segments: [string | { anchor, href }, ...] } (any number of inline links).
 */
const ExplainerParagraph = ({ paragraph }) => {
  if (typeof paragraph === "string") return <p>{paragraph}</p>;

  if (Array.isArray(paragraph?.segments)) {
    return (
      <p>
        {paragraph.segments.map((segment, index) =>
          typeof segment === "string" ? (
            segment
          ) : (
            <a key={`${segment.href}-${index}`} href={segment.href}>
              {segment.anchor}
            </a>
          ),
        )}
      </p>
    );
  }

  return (
    <p>
      {paragraph.before}
      <a href={paragraph.href}>{paragraph.anchor}</a>
      {paragraph.after}
    </p>
  );
};

export default ExplainerParagraph;
