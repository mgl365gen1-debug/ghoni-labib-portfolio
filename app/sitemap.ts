import type { MetadataRoute } from "next";
import { getPublishedProjects } from "@/lib/queries";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const projects = await getPublishedProjects();

  return [
    { url: base },
    { url: `${base}/portfolio` },
    { url: `${base}/about` },
    { url: `${base}/contact` },
    ...projects.map((p) => ({ url: `${base}/projects/${p.slug}`, lastModified: p.updated_at })),
  ];
}
