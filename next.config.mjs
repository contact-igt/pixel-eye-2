const LEGACY_HTML_KEYWORDS = [
  ["dry-?eye", "/service/dryeye"],
  ["cataract", "/service/cataract"],
  ["lasik|refractive|specs-removal|contoura", "/service/lasik"],
  ["glaucoma", "/service/glaucoma"],
  ["retina|retinopathy|vitreo", "/service/retina"],
  ["keratoconus|cornea|c3r|cross-?linking", "/service/keratoconus"],
  ["squint|strabismus", "/service/squint"],
  ["pa?ediatric|child|kids", "/service/pediatric"],
];

const LEGACY_HTML_KEYWORD_REDIRECTS = LEGACY_HTML_KEYWORDS.map(([pattern, destination]) => ({
  source: `/:legacy(.*(?:${pattern}).*)\\.html`,
  destination,
  permanent: true,
}));

/** @type {import('next').NextConfig} */
const isProductionDeployment = process.env.VERCEL_ENV === "production";

const nextConfig = {
  reactCompiler: true,

  // Inlined at build time: only an explicitly identified production deployment is indexable.
  env: {
    NEXT_PUBLIC_SITE_INDEXABLE: isProductionDeployment ? "true" : "false",
  },

  // Public site images and the favicon are mutable assets, so keep their browser cache short.
  async headers() {
    const rules = [
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/favicon.ico",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];

    if (!isProductionDeployment) {
      rules.push({
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      });
    }

    return rules;
  },

  // /sitemap.xml is generated dynamically by src/pages/api/sitemap.js.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/sitemap.xml", destination: "/api/sitemap" }],
    };
  },

  images: {
    // 85 is used only for hero photos (see HeroBanner); 75 stays the default.
    qualities: [75, 85],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.r2.dev",
      },
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },

  async redirects() {
    return [
      {
        source: "/blogs",
        destination: "/blog",
        permanent: true,
      },
      {
        source: "/book-an-appointment.html",
        destination: "/appointment",
        permanent: true,
      },
      {
        source: "/dr-abdul-rasheed.html",
        destination: "/doctors/abdul-rasheed",
        permanent: true,
      },
      {
        source: "/dr-krishna-poojita.html",
        destination: "/doctors/krishna-poojita",
        permanent: true,
      },
      {
        source: "/contact.html",
        destination: "/appointment",
        permanent: true,
      },
           {
        source: "/best-eye-hospital-in-kukatpally.html",
        destination: "/",
        permanent: true,
      },
           {
        source: "/about-hospital.html",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/dry-eye-treatment-hyderabad.html",
        destination: "/service/dryeye",
        permanent: true,
      },
      {
        source: "/cataract-surgery-hyderabad.html",
        destination: "/service/cataract",
        permanent: true,
      },
      ...LEGACY_HTML_KEYWORD_REDIRECTS,
    ];
  },
};

export default nextConfig;
