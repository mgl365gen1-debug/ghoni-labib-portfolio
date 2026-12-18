export type ProjectStatus = "draft" | "published" | "archived";
export type ImageKind = "cover" | "concept" | "mockup" | "process" | "result";

export interface Category {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface Subcategory {
  id: string;
  category_id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface ProjectImage {
  id: string;
  project_id: string;
  storage_path: string;
  kind: ImageKind;
  caption: string | null;
  sort_order: number;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  client: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  status: ProjectStatus;
  is_featured: boolean;
  featured_order: number | null;
  sort_order: number;
  summary: string | null;
  background: string | null;
  challenge: string | null;
  goal: string | null;
  process: string | null;
  concepts: string | null;
  result: string | null;
  software: string[];
  cover_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithRelations extends Project {
  category: Category | null;
  images: ProjectImage[];
}

export interface CollageSlot {
  id: string;
  project_id: string;
}

export interface HomeContent {
  eyebrow: string;
  headline: string;
  intro: string;
  primaryCtaLabel: string;
  primaryCtaTarget: "portfolio" | "about" | "contact";
  secondaryCtaLabel: string;
  secondaryCtaTarget: "portfolio" | "about" | "contact";
  collage: CollageSlot[];
  featuredTitle: string;
  featuredLinkLabel: string;
  aboutTitle: string;
  aboutText: string;
  aboutLinkLabel: string;
  servicesTitle: string;
  servicesIntro: string;
  contactTitle: string;
  contactText: string;
  contactButtonLabel: string;
}

export interface AboutContent {
  intro: string;
  paragraphs: string[];
}

export interface ContactContent {
  email: string;
  location: string;
  whatsapp: string;
}

export interface SocialLinks {
  instagram: string;
  behance: string;
  linkedin: string;
  whatsapp: string;
}

export interface SeoContent {
  siteTitle: string;
  description: string;
}

export interface Service {
  id: string;
  title: string;
  description: string;
  sort_order: number;
}

export interface SiteSettings {
  home: HomeContent;
  about: AboutContent;
  contact: ContactContent;
  socials: SocialLinks;
  seo: SeoContent;
  services: Service[];
}
