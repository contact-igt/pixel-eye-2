import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  getAssetCdnOrigin,
  getAssetObjectKey,
  getAssetUrl,
} from "@/lib/assets";
import { heroImageProps } from "@/lib/heroImage";

const getResponsiveSourceProps = (source, cdnEnabled) => {
  const cdnSource = getAssetUrl(source.src);

  if (cdnEnabled && cdnSource !== source.src) {
    return { src: cdnSource };
  }

  return heroImageProps(source.src);
};

const getSourceForCurrentViewport = (sources, defaultSource) => {
  if (typeof window === "undefined") return defaultSource;

  const matchingSource = sources.find(
    ({ media }) => media && window.matchMedia(media).matches,
  );

  return matchingSource?.fallbackSrc || matchingSource?.src || defaultSource;
};

export default function AssetImage({
  src,
  sources = [],
  fallbackSrc = src,
  alt = "",
  fill = false,
  priority = false,
  loading,
  sizes,
  width,
  height,
  quality,
  unoptimized,
  placeholder,
  blurDataURL,
  onError,
  style,
  className,
  ...imageProps
}) {
  const [fallbackState, setFallbackState] = useState(null);
  const imageRef = useRef(null);
  const failedCdn = fallbackState?.src === src;
  const localFallback = failedCdn ? fallbackState.local : fallbackSrc;
  const cdnEnabled = Boolean(getAssetCdnOrigin());
  const imageIsMapped = Boolean(getAssetObjectKey(src));
  const imageStyle = fill
    ? {
        ...style,
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
      }
    : style;

  const localImage = (
    <Image
      {...imageProps}
      src={failedCdn ? localFallback : src}
      alt={alt}
      fill={fill}
      priority={priority}
      loading={priority ? "eager" : loading}
      fetchPriority={priority ? "high" : undefined}
      sizes={sizes}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      quality={quality}
      unoptimized={unoptimized}
      placeholder={placeholder}
      blurDataURL={blurDataURL}
      onError={onError}
      style={style}
      className={className}
    />
  );

  useEffect(() => {
    if (!cdnEnabled || !imageIsMapped || failedCdn) return undefined;

    const image = imageRef.current;
    const currentSource = image?.currentSrc || image?.src || "";
    if (!image?.complete || image.naturalWidth !== 0 || !currentSource.startsWith(`${getAssetCdnOrigin()}/`)) {
      return undefined;
    }

    // The image request may fail before React hydrates and attaches onError.
    // Defer the state update so hydration does not miss that early failure.
    const timer = setTimeout(() => {
      setFallbackState({
        src,
        local: getSourceForCurrentViewport(sources, fallbackSrc),
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [cdnEnabled, failedCdn, fallbackSrc, imageIsMapped, sources, src]);

  if (!imageIsMapped) {
    if (!sources.length) return localImage;

    return (
      <picture>
        {sources.map((source) => {
          const sourceProps = getResponsiveSourceProps(source, cdnEnabled);
          return (
            <source
              key={`${source.media}-${source.src}`}
              media={source.media}
              srcSet={sourceProps.srcSet || sourceProps.src}
              sizes={sourceProps.sizes || sizes}
            />
          );
        })}
        {localImage}
      </picture>
    );
  }

  const handleLocalFallbackError = (event) => onError?.(event);
  const handleCdnError = (event) => {
    setFallbackState({
      src,
      local: getSourceForCurrentViewport(sources, fallbackSrc),
    });
    onError?.(event);
  };

  const renderLocalAsset = () => (
    // Direct local fallback uses the original file and cannot loop back to the CDN.
    /* eslint-disable @next/next/no-img-element */
    <img
      {...imageProps}
      ref={imageRef}
      src={localFallback}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      loading={priority ? "eager" : loading || "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      data-asset-fallback="true"
      onError={handleLocalFallbackError}
      style={imageStyle}
      className={className}
    />
    /* eslint-enable @next/next/no-img-element */
  );

  if (!cdnEnabled || failedCdn) {
    if (failedCdn || !sources.length) return renderLocalAsset();

    return (
      <picture>
        {sources.map((source) => {
          const sourceProps = getResponsiveSourceProps(source, false);
          return (
            <source
              key={`${source.media}-${source.src}`}
              media={source.media}
              srcSet={sourceProps.srcSet || sourceProps.src}
              sizes={sourceProps.sizes || sizes}
            />
          );
        })}
        {renderLocalAsset()}
      </picture>
    );
  }

  // Direct CDN delivery avoids routing approved assets through /_next/image.
  /* eslint-disable @next/next/no-img-element */
  const cdnImage = (
    <img
      {...imageProps}
      ref={imageRef}
      src={getAssetUrl(src)}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      loading={priority ? "eager" : loading || "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={handleCdnError}
      style={imageStyle}
      className={className}
    />
  );
  /* eslint-enable @next/next/no-img-element */

  if (!sources.length) return cdnImage;

  return (
    <picture>
      {sources.map((source) => {
        const sourceProps = getResponsiveSourceProps(source, cdnEnabled);
        return (
          <source
            key={`${source.media}-${source.src}`}
            media={source.media}
            srcSet={sourceProps.srcSet || sourceProps.src}
            sizes={sourceProps.sizes || sizes}
          />
        );
      })}
      {cdnImage}
    </picture>
  );
}
