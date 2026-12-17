import Image from "next/image";
import ExplainerParagraph from "@/common/Treatment/ExplainerParagraph";
import styles from "./styles.module.css";

const TreatmentExplainerLasik = ({ explainer }) => {
  if (!explainer) return null;

  return (
    <section className={styles.explainer}>
      <div className={styles.copy}>
        {explainer.paragraphs.map((paragraph, index) => (
          <ExplainerParagraph key={`lasik-explainer-paragraph-${index}`} paragraph={paragraph} />
        ))}

        {explainer.loader && (
          <Image
            src={explainer.loader.src}
            alt={explainer.loader.alt}
            width={1029}
            height={21}
            className={styles.loader}
            aria-hidden="true"
          />
        )}
      </div>
    </section>
  );
};

export default TreatmentExplainerLasik;
