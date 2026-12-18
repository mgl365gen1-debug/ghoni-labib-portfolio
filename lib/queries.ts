import { defaultSettings } from "./settings";
import { createPublicClient } from "./supabase/anon";
import type { Category, ProjectWithRelations, Service, SiteSettings } from "./types";

const PROJECT_SELECT = "*, category:categories(*), images:project_images(*)";

// Baris dari PostgREST belum bertipe; dinormalisasi di sini.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeProject(row: any): ProjectWithRelations {
  const images = [...(row.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const category = Array.isArray(row.category) ? (row.category[0] ?? null) : (row.category ?? null);
  return { ...row, category, images, software: row.software ?? [] };
}

export async function getPublishedProjects(): Promise<ProjectWithRelations[]> {
  const client = createPublicClient();
  if (!client) return [];
  const { data, error } = await client
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("status", "published")
    .order("sort_order", { ascending: true });
  if (error) {
    console.error("getPublishedProjects:", error.message ?? error.code ?? "error tidak diketahui");
    return [];
  }
  return (data ?? []).map(normalizeProject);
}

export async function getFeaturedProjects(): Promise<ProjectWithRelations[]> {
  const client = createPublicClient();
  if (!client) return [];
  const { data, error } = await client
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("status", "published")
    .eq("is_featured", true)
    .order("featured_order", { ascending: true, nullsFirst: false });
  if (error) {
    console.error("getFeaturedProjects:", error.message ?? error.code ?? "error tidak diketahui");
    return [];
  }
  return (data ?? []).map(normalizeProject);
}

export async function getProjectBySlug(slug: string): Promise<ProjectWithRelations | null> {
  const client = createPublicClient();
  if (!client) return null;
  const { data, error } = await client
    .from("projects")
    .select(PROJECT_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) {
    console.error("getProjectBySlug:", error.message ?? error.code ?? "error tidak diketahui");
    return null;
  }
  return data ? normalizeProject(data) : null;
}

export async function getCategories(): Promise<Category[]> {
  const client = createPublicClient();
  if (!client) return [];
  const { data, error } = await client
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) {
    console.error("getCategories:", error.message ?? error.code ?? "error tidak diketahui");
    return [];
  }
  return (data ?? []) as Category[];
}

const OBJECT_KEYS = ["home", "about", "contact", "socials", "seo"] as const;

export async function getSettings(): Promise<SiteSettings> {
  const out: SiteSettings = structuredClone(defaultSettings);
  const client = createPublicClient();
  if (!client) return out;

  const { data, error } = await client.from("site_settings").select("key, value");
  if (error) {
    console.error("getSettings:", error.message ?? error.code ?? "error tidak diketahui");
    return out;
  }

  const target = out as unknown as Record<string, unknown>;
  for (const row of data ?? []) {
    if (row.key === "services") {
      if (Array.isArray(row.value)) out.services = row.value as Service[];
    } else if ((OBJECT_KEYS as readonly string[]).includes(row.key) && row.value && typeof row.value === "object") {
      target[row.key] = { ...(target[row.key] as object), ...(row.value as object) };
    }
  }
  return out;
}
