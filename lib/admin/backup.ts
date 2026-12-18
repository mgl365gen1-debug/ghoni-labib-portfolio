import type { AdminClient } from "./guard";
import { BACKUP_EXCLUDED, BACKUP_TABLES } from "./backup-tables";

const PAGE = 1000;
const MAX_ROWS_PER_TABLE = 500_000;

// Membaca seluruh baris satu tabel dengan paginasi berurutan berdasarkan kolom unik.
async function fetchAll(supabase: AdminClient, table: string, orderBy: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; from < MAX_ROWS_PER_TABLE; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(orderBy, { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Gagal membaca ${table}: ${error.message ?? error.code ?? "tidak diketahui"}`);
    const page = (data ?? []) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
  throw new Error(`Tabel ${table} melebihi batas ekspor (${MAX_ROWS_PER_TABLE} baris).`);
}

export async function buildBackup(supabase: AdminClient) {
  const tables: Record<string, Record<string, unknown>[]> = {};
  const counts: Record<string, number> = {};
  for (const { table, orderBy } of BACKUP_TABLES) {
    const rows = await fetchAll(supabase, table, orderBy);
    tables[table] = rows;
    counts[table] = rows.length;
  }
  return {
    format: "ghoni-labib-backup",
    version: 3,
    exported_at: new Date().toISOString(),
    tables_included: BACKUP_TABLES.map((t) => ({ table: t.table, description: t.description })),
    excluded: BACKUP_EXCLUDED.map((e) => ({ name: e.name, reason: e.reason })),
    counts,
    tables,
  };
}
