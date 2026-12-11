import { getImageProps } from "next/image";
import heroImageDimensions from "./heroImageDimensions.json";

const OPTIMISABLE_LOCAL_IMAGE = /^\/[^?#]+\.(jpe?g|png|webp)$/i;

/**
 * Responsive, optimised attributes for a full-bleed hero photo.
 *
 * Local JPG/PNG/WebP paths are served through the Next image optimiser (WebP,
 * responsive srcSet). The caller keeps its own <img>/<picture> markup, class names
 * and object-position, so layout and cropping are unchanged. Remote CMS URLs, SVGs
 * and any other value are passed through untouched.
 *
 * When the image's intrinsic size is known (src/lib/heroImageDimensions.json, generated
 * by scripts/generate-hero-dimensions.mjs) it is returned as width/height so the browser
 * reserves the correct aspect ratio before the image arrives, which prevents layout
 * shift when the image loads after first paint.
 */
export const heroImageProps = (src) => {
  if (typeof src !== "string" || !OPTIMISABLE_LOCAL_IMAGE.test(src)) return { src };
  const { props } = getImageProps({ src, alt: "", fill: true, sizes: "100vw", quality: 85 });
  const result = { src: props.src, srcSet: props.srcSet, sizes: props.sizes };
  const dimensions = heroImageDimensions[src];
  if (dimensions) {
    result.width = dimensions[0];
    result.height = dimensions[1];
  }
  return result;
};
