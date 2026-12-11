import AssetImage from "@/common/AssetImage";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HOME_CONTENT } from "@/constant/homeContent";
import styles from "./styles.module.css";

const VisionCta = () => {
  const { visionCta } = HOME_CONTENT;
  const { title, cta, image } = visionCta;

  return (
    <section className={styles.visionSection}>
      <div className={styles.container}>
        <h2 className={styles.title}>{title}</h2>

        <div className={styles.frame}>
          <AssetImage
            src={image.src}
            sources={[{ src: "/assets/Home/substract-mb1.png", media: "(max-width: 767px)" }]}
            alt={image.alt}
            fill
            className={styles.image}
            sizes="100vw"
            loading="lazy"
            draggable={false}
          />

          <Link href={cta.href} className={styles.ctaButton}>
            <span className={styles.ctaLabel}>{cta.label}</span>
            <span className={styles.ctaArrow}>
              <ArrowUpRight className={styles.ctaArrowIcon} />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default VisionCta;
