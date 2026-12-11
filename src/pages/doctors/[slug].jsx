import SeoTags from "@/common/Seo/SeoTags";
import { BRAND } from "@/lib/seo/pageMeta";
import { buildDoctorGraph } from "@/lib/seo/structuredData";
import DoctorProfile from "@/component/Doctors/DoctorProfile";
import {
  DOCTOR_PROFILES,
  getDoctorProfile,
} from "@/constant/doctorProfiles";

export default function DoctorProfilePage({ doctor }) {
  const title = [doctor.name, doctor.specialty].filter(Boolean).join(" – ") + ` | ${BRAND}`;
  return (
    <>
      <SeoTags
        title={title}
        description={doctor.summary}
        path={`/doctors/${doctor.id}`}
        ogType="profile"
        image={doctor.image}
        jsonLd={buildDoctorGraph(doctor)}
      />
      <DoctorProfile doctor={doctor} />
    </>
  );
}

export function getStaticPaths() {
  return {
    paths: DOCTOR_PROFILES.map((doctor) => ({
      params: { slug: doctor.id },
    })),
    fallback: false,
  };
}

export function getStaticProps({ params }) {
  const doctor = getDoctorProfile(params.slug);

  if (!doctor) {
    return { notFound: true };
  }

  return { props: { doctor } };
}
