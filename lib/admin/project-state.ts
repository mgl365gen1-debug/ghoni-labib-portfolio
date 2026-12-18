import type { ProjectFields } from "./schemas";

export interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  client: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  summary: string | null;
  background: string | null;
  challenge: string | null;
  goal: string | null;
  process: string | null;
  concepts: string | null;
  result: string | null;
  software: string[] | null;
  status: "draft" | "published" | "archived";
}

// Mengambil nilai form dari kolom proyek. Draft yang tersimpan menggantikan kolom.
export function formFromRow(row: ProjectRow): ProjectFields {
  return {
    slug: row.slug,
    title: row.title,
    client: row.client,
    category_id: row.category_id,
    subcategory_id: row.subcategory_id,
    summary: row.summary,
    background: row.background,
    challenge: row.challenge,
    goal: row.goal,
    process: row.process,
    concepts: row.concepts,
    result: row.result,
    software: row.software ?? [],
  };
}

export function formFromDraft(row: ProjectRow, draft: Partial<ProjectFields> | null): ProjectFields {
  return draft ? { ...formFromRow(row), ...draft } : formFromRow(row);
}
