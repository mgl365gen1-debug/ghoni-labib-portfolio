import { storageUrl } from "./storage";
import type { ProjectWithRelations } from "./types";

export interface ProjectCardData {
  slug: string;
  title: string;
  client: string | null;
  summary: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  coverUrl: string | null;
}

export function toCardData(project: ProjectWithRelations): ProjectCardData {
  const coverPath =
    project.images.find((i) => i.kind === "cover")?.storage_path ??
    project.cover_path ??
    project.images[0]?.storage_path ??
    null;

  return {
    slug: project.slug,
    title: project.title,
    client: project.client,
    summary: project.summary,
    categoryName: project.category?.name ?? null,
    categorySlug: project.category?.slug ?? null,
    coverUrl: storageUrl(coverPath),
  };
}
