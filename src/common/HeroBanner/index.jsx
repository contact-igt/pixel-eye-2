import { useSyncExternalStore } from "react";
import { heroImageProps } from "@/lib/heroImage";
import AssetImage from "@/common/AssetImage";
import BannerNav from "@/common/BannerNav";
import Button from "@/common/Button";
import styles from "./styles.module.css";

const subscribeNoop = () => () => {};

/**
 * Shared inner-page hero banner ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Appointment, Service, future pages.
 *
 * Props:
 *   image         ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â public path to background image
 *   title         ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â hero heading (optional)
 *   subtitle      ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â body text below title (optional)
 *   rightSlot     ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â "nabh" | "book"
 *   navTheme      ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â "dark" | "light"
 *   cardBg        ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â "white" | "transparent"  (logo card + right card background)
 *   height        ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â "medium" (default) | "short"
 *   showOverlay   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â true (default) | false  (remove dark gradient for bright images)
 *   imagePosition ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â CSS object-position value, default "center 30%"
 *   mobileImage   ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â optional image used for narrow screens
 *   mobileImageMedia ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â media query for the mobile image source
 *   showMobileNabhBadge ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â show the NABH badge in the right card only on mobile
 */
export default function HeroBanner({
  image,
  mobileImage,
  mobileImageMedia = "(max-width: 767px)",
  mobileOverlay,
  title,
  titleAs: TitleTag = "h1",
  subtitle,
  rightSlot = "nabh",
  navTheme = "light",
  cardBg = "white",
  height = "medium",
  showOverlay = true,
  imagePosition = "center 30%",
  mobileCta,
  cta,
  mobileCopyLayout,
  hideCtaOnMobile = false,
  showMobileNabhBadge = false,
  variant = "default",
  className = "",
  frameClassName = "",
  imageClassName = "",
  copyClassName = "",
  tabletMobile = false,
}) {
  // false on the server and during hydration, true afterwards (drives the copy entrance animation).
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const isAboutMasked = variant === "aboutMasked";
  const isdoctorMasked = variant === "doctorMasked";
  const isserviceMasked = variant === "serviceMasked";
  const iscontactMasked = variant === "contactMasked";


  const desktopHero = heroImageProps(image);
  const heroAspectRatio = height === "short"
    ? undefined
    : `${desktopHero.width || 1500} / ${desktopHero.height || 667}`;

  return (
    <section
      className={`${styles.heroSection} ${isAboutMasked ? styles.aboutMaskedSection : ""} ${tabletMobile ? styles.tabletMobile : ""} ${className}`.trim()}
    >
      <div
        className={`${styles.bannerFrame} ${height === "short" ? styles.frameShort : ""} ${
          isAboutMasked ? styles.aboutMaskedFrame : ""
        } ${frameClassName}`.trim()}
        style={heroAspectRatio ? { "--hero-aspect-ratio": heroAspectRatio } : undefined}
      >
        {/* Background image */}
        <AssetImage
          src={image}
          sources={mobileImage ? [{ src: mobileImage, fallbackSrc: mobileImage, media: tabletMobile ? "(max-width: 991px)" : mobileImageMedia }] : []}
          width={desktopHero.width}
          height={desktopHero.height}
          fill
          sizes="100vw"
          priority
          alt=""
          aria-hidden="true"
          className={`${styles.image} ${imageClassName}`.trim()}
          style={{ objectPosition: imagePosition }}
        />

        {/* Subtle gradient overlay ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â only when showOverlay is true */}
        {showOverlay && <div className={styles.overlay} aria-hidden="true" />}
        {mobileOverlay && (
          <div
            className={styles.mobileOverlay}
            aria-hidden="true"
            style={{ ["--mobile-overlay-bg"]: mobileOverlay }}
          />
        )}

        {/* Hero text (optional) */}
        {(title || subtitle) && (
          <div
            className={`${styles.copy} ${mobileCopyLayout === "treatment" ? styles.treatmentCopyMobile : ""} ${mounted ? styles.copyVisible : ""} ${copyClassName}`.trim()}
          >
            {title && <TitleTag className={styles.title}>{title}</TitleTag>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            {cta && (
              <div className={`${styles.bannerCtaWrap} ${hideCtaOnMobile ? styles.bannerCtaWrapHiddenMobile : ""}`.trim()}>
                <Button
                  label={cta.label}
                  href={cta.href}
                  variant={cta.variant || "light"}
                  className={styles.bannerCta}
                />
              </div>
            )}
            {!cta && mobileCta && (
              <div className={styles.mobileCtaWrap}>
                <Button
                  label={mobileCta.label}
                  href={mobileCta.href}
                  variant={mobileCta.variant || "light"}
                  className={styles.mobileCta}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shared nav header ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â render outside the overflow:hidden frame so dropdowns won't be clipped */}
      <BannerNav
        rightSlot={rightSlot}
        navTheme={navTheme}
        cardBg={cardBg}
        showMobileNabhBadge={showMobileNabhBadge}
        variant={
          isAboutMasked
            ? "aboutMasked"
            : isdoctorMasked
              ? "doctorMasked"
              : isserviceMasked
                ? "serviceMasked"
                : iscontactMasked
                  ? "contactMasked"
                  : "default"
        }
      />
    </section>
  );
}
