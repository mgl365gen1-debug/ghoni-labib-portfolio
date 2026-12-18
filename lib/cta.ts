// Tujuan tombol CTA dipilih dari daftar tetap, bukan URL bebas (mencegah tautan sembarang).
export const CTA_TARGETS = ["portfolio", "about", "contact"] as const;
export type CtaTarget = (typeof CTA_TARGETS)[number];

const HREF: Record<CtaTarget, string> = {
  portfolio: "/portfolio",
  about: "/about",
  contact: "/contact",
};

export const CTA_LABEL: Record<CtaTarget, string> = {
  portfolio: "Portfolio",
  about: "About Me",
  contact: "Contact",
};

export function ctaHref(target: string | null | undefined): string {
  return HREF[(CTA_TARGETS as readonly string[]).includes(target ?? "") ? (target as CtaTarget) : "portfolio"];
}
