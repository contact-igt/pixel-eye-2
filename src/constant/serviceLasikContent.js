import { SERVICE_PEDIATRIC_CONTENT } from "@/constant/servicePediatricContent";

const LASIK_SYMPTOMS = {
  title: "Is LASIK right for you?",
  description:
    "LASIK may be considered if you have been using glasses or contact lenses and want to reduce your dependency on them.",
  note: "Your spectacle or contact lens power should usually be stable before considering LASIK.",
  image: {
    src: "/assets/Service/Lasik/1.png",
    alt: "LASIK laser vision correction procedure",
  },
  items: [
    { number: "01", text: "Age (usually 18+)" },
    { number: "02", text: "Stable spectacle power" },
    { number: "03", text: "Adequate Corneal Thickness" },
    { number: "04", text: "No dry eyes" },
    { number: "05", text: "No major eye conditions" },
    { number: "06", text: "No autoimmune disease" },
  ],
};

export const SERVICE_LASIK_CONTENT = {
  banner: {
    hero: {
      titleLines: ["LASIK: Clear vision", "beyond glasses"],
      description:
        "At Pixel Eye Hospital, we use Advanced laser vision correction to reduce dependence on spectacles and contact lenses, with a detailed eye evaluation to check your suitability.",
      image: {
        src: "/assets/Service/Lasik/lasik-banner.jpeg",
        alt: "LASIK laser eye surgery procedure",
      },
      mobileImage: "/assets/Service/Lasik/lasik-banner-mb.jpeg",
      showMobileNabhBadge: true,
    },
    explainer: {
      variant: "lasik",
      title: "What is LASIK?",
      paragraphs: [
        "LASIK is a laser vision correction procedure used to treat common refractive errors such as nearsightedness, farsightedness, and astigmatism.",
        "During the procedure, the cornea is reshaped with a precise laser so that light focuses more accurately on the retina, helping improve vision without depending fully on glasses or contact lenses.",
        {
          segments: [
            "Find out ",
            { anchor: "how laser vision correction is planned", href: "/blog/how-is-laser-vision-correction-planned" },
            " and ",
            { anchor: "how SMILE, PRK and LASIK differ", href: "/blog/smile-vs-prk-vs-lasik-what-is-the-difference" },
            ".",
          ],
        },
      ],
    },
    comparison: {
      image: {
        src: "/assets/Service/Lasik/glasses.png",
        alt: "Normal Vision vs Refractive Error comparison through glasses",
      },
    },
  },

  symptoms: LASIK_SYMPTOMS,
  signs: LASIK_SYMPTOMS,

  types: {
    title: "What LASIK can correct",
    description:
      "LASIK is designed to correct refractive errors that cause blurred vision.",
    controls: {
      previousAriaLabel: "Previous refractive error type",
      nextAriaLabel: "Next refractive error type",
    },
    slides: [
      {
        id: "hyperopia",
        title: "Hyperopia ( Farsightedness )",
        image: "/assets/Service/Lasik/hyperopia.png",
        alt: "Hyperopia eye illustration",
      },
      {
        id: "myopia",
        title: "Myopia ( Nearsightedness )",
        image: "/assets/Service/Lasik/myopia.png",
        alt: "Myopia eye illustration",
      },
      {
        id: "astigmatism",
        title: "Astigmatism",
        image: "/assets/Service/Lasik/astigmatism.png",
        alt: "Astigmatism eye illustration",
      },
    ],
  },

  laserVisionOptions: {
    title: "Refractive vision correction options",
    description:
      "Your doctor will recommend the right laser or lens-based procedure based on your cornea, power, lifestyle, and eye health.",
    image: {
      src: "/assets/Service/Lasik/Subtract.png",
      mobileSrc: "/assets/Service/Lasik/vision_correction_mobile.png",
      alt: "Eye drop being applied before laser vision correction",
    },
    controls: {
      previousAriaLabel: "Previous laser vision correction option",
      nextAriaLabel: "Next laser vision correction option",
    },
    slides: [
      {
        id: "femto-lasik",
        title: "Femto LASIK / Bladeless LASIK",
        description:
          "A laser-assisted flap creation method designed for greater precision and comfort.",
        image: "/assets/Service/Lasik/Femto.png",
        alt: "Femto LASIK bladeless laser equipment",
      },
      {
        id: "lasik",
        title: "LASIK",
        description:
          "A commonly performed laser vision correction procedure where the cornea is reshaped to improve focusing power.",
        image: "/assets/Service/Lasik/lasik.png",
        alt: "LASIK laser vision correction procedure",
      },
      {
        id: "contoura-lasik",
        title: "Contoura LASIK",
        description:
          "A customized laser correction option planned according to the unique shape of the cornea.",
        image: "/assets/Service/Lasik/contoura-lasik.jpg",
        alt: "Contoura LASIK laser equipment",
      },
{
  id: "smile",
  title: "SMILE",
  description:
    "A minimally invasive laser vision correction procedure that removes a small corneal lenticule through a tiny incision for faster recovery and reduced dry eye symptoms.",
  image: "/assets/Service/Lasik/smile.webp",
  alt: "SMILE laser vision correction procedure",
},
{
  id: "prk",
  title: "PRK",
  description:
    "A flap-free laser vision correction procedure that reshapes the cornea after removing the outer epithelial layer, making it suitable for patients with thin corneas.",
  image: "/assets/Service/Lasik/prk.jpg",
  alt: "PRK laser vision correction procedure",
},
{
  id: "trans-prk",
  title: "Trans-PRK",
  description:
    "An advanced no-touch laser vision correction procedure where the laser removes the corneal epithelium and reshapes the cornea in a single, precise step.",
  image: "/assets/Service/Lasik/trans-prk.webp",
  alt: "Trans-PRK laser vision correction procedure",
},
      {
        id: "icl-ipcl",
        title: "ICL / IPCL (Phakic IOL)",
        description:
          "A lens-based vision correction option in which a thin implantable lens is placed inside the eye while your natural lens remains in place. It may be considered for higher spectacle powers or when corneal laser treatment is not suitable, following a detailed eye evaluation.",
        image: "/assets/Service/Lasik/icl-ipcl-v2.png",
        alt: "Phakic intraocular lens positioned inside the eye",
      },
    ],
  },

  surgicalOptions: {
    titleLines: ["Our refractive vision", "correction approach"],
    paragraphs: [
      "At Pixel Eye Hospitals, laser and lens-based refractive procedures are planned only after a detailed eye evaluation.",
      "The aim is not just to remove glasses, but to choose the safest and most suitable vision correction option for your eyes.",
      "Your evaluation may include refraction testing, corneal mapping, corneal thickness measurement, dry-eye assessment, eye pressure check, and retinal examination when required.",
      "Based on these results, the doctor will explain whether LASIK, SMILE, PRK, or a phakic IOL option such as ICL/IPCL is suitable for you.",
    ],
    options: [
      {
        id: "femto-lasik",
        title: "Femto / Bladeless LASIK",
        image: "/assets/Service/cataract/option1.png",
        imageAlt: "Femto LASIK bladeless procedure",
      },
      {
        id: "contoura-lasik",
        title: "Contoura / Topography-Guided LASIK",
        image: "/assets/Service/cataract/option2.png",
        imageAlt: "Contoura topography-guided LASIK",
      },
      {
        id: "conventional-lasik",
        title: "Conventional LASIK",
        image: "/assets/Service/cataract/option3.png",
        imageAlt: "Conventional LASIK procedure",
      },
    ],
  },

  faq: {
    title: "FAQs",
    image: "/assets/Service/cataract/faq.png",
    imageAlt: "LASIK FAQ consultation",
    note: "For personalised advice about LASIK and laser vision correction, schedule a consultation with our refractive surgery specialists. A detailed evaluation will help determine the safest and most suitable option for your eyes.",
    items: [
      {
        id: "what-is-icl-ipcl",
        question: "What are ICL and IPCL (Phakic IOL) procedures?",
        answer:
          "ICL and IPCL are phakic intraocular lenses: a thin corrective lens is placed inside the eye without removing the natural lens. They may be considered for suitable adults with higher refractive errors or when corneal laser procedures are not appropriate. A detailed examination is needed to assess eye health, corneal shape, and the space inside the eye.",
      },
      {
        id: "am-i-a-candidate-for-lasik",
        question: "Am I a candidate for LASIK?",
        answer:
          "Suitable candidates typically have a stable refractive error for at least a year, adequate corneal thickness, no significant dry eye, and are above 18 years of age. A detailed pre-LASIK evaluation at our clinic will confirm your suitability.",
      },
      {
        id: "how-long-does-lasik-last",
        question: "How long does LASIK last?",
        answer:
          "For most patients, LASIK provides long-lasting vision correction. The reshaping of the cornea is permanent. However, natural age-related vision changes (such as presbyopia) may still occur over time.",
      },
      {
        id: "is-lasik-painful",
        question: "Is LASIK painful?",
        answer:
          "The procedure is performed under topical anaesthetic eye drops, so you should feel no pain during LASIK. Some patients report mild discomfort or a gritty sensation for a few hours afterward, which usually resolves quickly.",
      },
      {
        id: "lasik-recovery-time",
        question: "What is the recovery time after LASIK?",
        answer:
          "Most patients notice significantly improved vision within 24–48 hours. Full stabilisation typically takes 1–3 months. You should avoid rubbing your eyes and strenuous activity for the first week.",
      },
      {
        id: "can-lasik-correct-astigmatism",
        question: "Can LASIK correct astigmatism?",
        answer:
          "Yes. LASIK, including Contoura / Topography-Guided LASIK, can effectively treat astigmatism by precisely reshaping the irregular corneal curvature that causes blurred or distorted vision.",
      },
      {
        id: "what-happens-during-lasik",
        question: "What happens during the LASIK procedure?",
        answer:
          "A thin flap is created on the cornea (using a microkeratome or femtosecond laser), folded back, and an excimer laser reshapes the underlying tissue. The flap is then repositioned. The entire procedure typically takes under 15 minutes per eye.",
      },
      {
        id: "both-eyes-same-day",
        question: "Can both eyes be treated on the same day?",
        answer:
          "In most cases, yes. Treating both eyes on the same day is standard practice and is safe and convenient for the majority of patients.",
      },
      {
        id: "lasik-risks",
        question: "What are the risks of LASIK?",
        answer:
          "LASIK is a well-established procedure with a high safety record. Potential risks include dry eyes, halos or glare at night, and under- or over-correction. These are discussed in detail during your pre-LASIK evaluation.",
      },
    ],
  },

  clinicalExpertise: {
    title: "Clinical expertise",
    intro:
      "Laser refractive care at Pixel Eye Hospital is led by experienced ophthalmologists trained in advanced LASIK, surface laser procedures, and phakic IOL evaluation.",
    cardBg: "/assets/Service/cataract/clinicbg.png",
    cardBgAlt: "Pixel Eye clinic background",
    doctors: [
      {
        name: "Dr. Abdul Rasheed",
        description: "MD (AIIMS)\nCataract, Refractive &\nSquint Surgeon",
        image: "/assets/Service/pediatric/dr-abdul-rasheed.png",
        imageAlt: "Dr. Abdul Rasheed",
        href: "/doctors",
      },
      {
        name: "Dr. Krishna Poojita",
        description:
          "MBBS, DNB (Ophthalmology),\nMRCS (Edinburgh), FICO (UK),\nFPRS (Narayana Nethralaya)\nCataract & Refractive\nSurgeon",
        image: "/assets/Service/pediatric/dr-krishna-poojita.png",
        imageAlt: "Dr. Krishna Poojita",
        href: "/doctors",
      },
    ],
  },

  patientsExperience: {
    titleLines: ["patient experiences"],
    description:
      "From patients who have already taken their first step toward clearer vision.",
    testimonials: [
      {
        id: "lasik-exp-1",
        text: "The LASIK procedure was quick, safe, and well-explained. Truly professional care.",
        name: "S. Ramesh",
        rating: "4.5",
        profileImage: {
          src: "/assets/About/cardimg1.png",
          alt: "Patient profile image 1",
        },
        backgroundImage: "/assets/About/remembercard.png",
      },
      {
        id: "lasik-exp-2",
        text: "Outstanding experience. My vision improved significantly within a day. Highly recommend Pixel Eye!",
        name: "P. Lakshmi",
        rating: "5.0",
        profileImage: {
          src: "/assets/About/cardimg2.png",
          alt: "Patient profile image 2",
        },
        backgroundImage: "/assets/About/remembercard.png",
      },
      {
        id: "lasik-exp-3",
        text: "Very thorough pre-LASIK evaluation. The team explained every step clearly. Wonderful results.",
        name: "A. Kumar",
        rating: "4.8",
        profileImage: {
          src: "/assets/About/cardimg3.png",
          alt: "Patient profile image 3",
        },
        backgroundImage: "/assets/About/remembercard.png",
      },
    ],
  },
};
