import AssetImage from "@/common/AssetImage";
import { HOME_CONTENT } from "@/constant/homeContent";
import RevealOnView from "@/common/RevealOnView";
import styles from "./styles.module.css";

const CareExperience = () => {
  const { careExperience } = HOME_CONTENT;
  const { title, paragraphs, image, mobileImage } = careExperience;

  return (
    <section className={styles.experienceSection}>
      <div className={styles.container}>
        <div className={styles.grid}>
          <RevealOnView
            className={styles.revealLeft}
            threshold={0.18}
            rootMargin="0px 0px -8% 0px"
          >
            <div className={styles.card}>
              <h2 className={styles.title}>{title}</h2>
              {paragraphs.map((p, i) => (
                <p key={i} className={styles.paragraph}>
                  {p}
                </p>
              ))}
            </div>
          </RevealOnView>

          <RevealOnView
            className={styles.revealRight}
            threshold={0.18}
            rootMargin="0px 0px -8% 0px"
          >
            <div className={styles.imageWrap}>
              <AssetImage
                src={image.src}
                sources={[{ src: mobileImage.src, fallbackSrc: mobileImage.src, media: "(max-width: 991px)" }]}
                alt={image.alt}
                fill
                className={styles.image}
                sizes="(max-width: 991px) 100vw, 560px"
                loading="lazy"
                draggable={false}
              />
            </div>
          </RevealOnView>
        </div>
      </div>
    </section>
  );
};

export default CareExperience;
