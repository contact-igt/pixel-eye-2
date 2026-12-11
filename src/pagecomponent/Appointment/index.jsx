import HeroBanner from "@/common/HeroBanner";
import dynamic from "next/dynamic";
import { HERO_BANNER_CONTENT } from "@/constant/heroBannerContent";
import styles from "./styles.module.css";

// The form is client-only. Reserve its approximate height until it mounts so the
// footer is not pushed down by the late insertion (layout shift).
const Form = dynamic(() => import("@/component/Appointment/form"), {
  ssr: false,
  loading: () => <div className={styles.formPlaceholder} aria-hidden="true" />,
});

const AppointmentPageComponent = () => {
  const {
    image,
    mobileImage,
    title,
    subtitle,
    rightSlot,
    navTheme,
    cardBg,
    height,
    showOverlay,
    imagePosition,
    mobileOverlay,
    mobileCta,
  } = HERO_BANNER_CONTENT.appointment;

  return (
    <>
      <HeroBanner
        image={image}
        title={title}
        subtitle={subtitle}
        mobileImage={mobileImage}
        rightSlot={rightSlot}
        navTheme={navTheme}
        cardBg={cardBg}
        height={height}
        showOverlay={showOverlay}
        imagePosition={imagePosition}
        mobileOverlay={mobileOverlay}
        mobileCta={mobileCta}
        copyClassName={styles.appointmentHeroCopy}
      />
      <Form />
    </>
  );
};

export default AppointmentPageComponent;
