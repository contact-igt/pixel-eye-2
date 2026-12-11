import HeroBanner from "@/common/HeroBanner";
import styles from "./styles.module.css";

export default function BlogFirstBanner({ data = {} }) {
  return (
    <HeroBanner
      image={data.image || "/assets/Service/dryeye/Subtract (9).jpg"}
      mobileImage={data.mobileImage}
      mobileImageMedia={data.mobileImageMedia || "(max-width: 991px)"}
      title={data.title || "Suggested Reads"}
      // Decorative banner caption, not the page title: the page supplies its own h1 (article title / hidden listing h1).
      titleAs="h2"
      subtitle={data.subtitle}
      rightSlot={data.nav?.rightSlot || "book"}
      navTheme={data.nav?.navTheme || "light"}
      cardBg={data.nav?.cardBg || "transparent"}
      showOverlay={data.showOverlay ?? false}
      imagePosition={data.imagePosition || "center center"}
      className={styles.blogBanner}
      frameClassName={styles.bannerFrame}
      imageClassName={styles.bannerImage}
      copyClassName={styles.bannerCopy}
      cta={data.cta}
      mobileCta={data.cta}
      showMobileNabhBadge
      variant="aboutMasked"
      tabletMobile
    />
  );
}




