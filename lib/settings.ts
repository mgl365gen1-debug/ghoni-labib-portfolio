import type { SiteSettings } from "./types";

// Nilai default hanya kerangka. Teks dapat diganti dari pengaturan situs.
export const defaultSettings: SiteSettings = {
  home: {
    eyebrow: "Graphic Designer",
    headline: "GHONI LABIB",
    intro: "Desain grafis yang eksperimental, terarah, dan siap cetak.",
    primaryCtaLabel: "Lihat Portfolio",
    primaryCtaTarget: "portfolio",
    secondaryCtaLabel: "Contact",
    secondaryCtaTarget: "contact",
    collage: [],
    featuredTitle: "Featured Projects",
    featuredLinkLabel: "Semua proyek",
    aboutTitle: "Tentang saya",
    aboutText: "",
    aboutLinkLabel: "Baca selengkapnya",
    servicesTitle: "Layanan",
    servicesIntro: "",
    contactTitle: "Punya proyek dalam pikiran?",
    contactText: "",
    contactButtonLabel: "Mulai percakapan",
  },
  about: { intro: "", paragraphs: [] },
  contact: { email: "", location: "", whatsapp: "" },
  socials: { instagram: "", behance: "", linkedin: "", whatsapp: "" },
  seo: {
    siteTitle: "GHONI LABIB — Graphic Designer",
    description: "Portfolio desain grafis GHONI LABIB: branding, poster, packaging, social media, dan banner.",
  },
  services: [],
};
