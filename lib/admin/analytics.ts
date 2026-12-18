import type { AdminClient } from "./guard";

export interface DailyVisits {
  day: string;
  visits: number;
}

export interface TopPath {
  path: string;
  visits: number;
}

export interface AnalyticsData {
  daily: DailyVisits[];
  topPaths: TopPath[];
  total7: number;
  total30: number;
}

// Data nyata dari tabel visitor_events melalui fungsi agregasi yang hanya bisa dipanggil admin.
export async function getAnalytics(supabase: AdminClient): Promise<{ data: AnalyticsData | null; error: string | null }> {
  const [daily, topPaths] = await Promise.all([
    supabase.rpc("admin_visits_daily", { p_days: 30 }),
    supabase.rpc("admin_top_paths", { p_days: 30, p_limit: 8 }),
  ]);
  if (daily.error || topPaths.error) {
    return { data: null, error: "Data analitik belum dapat dimuat." };
  }

  const dailyRows: DailyVisits[] = (daily.data ?? []).map((r: { day: string; visits: number | string }) => ({
    day: r.day,
    visits: Number(r.visits),
  }));
  const total30 = dailyRows.reduce((sum, r) => sum + r.visits, 0);
  const total7 = dailyRows.slice(-7).reduce((sum, r) => sum + r.visits, 0);

  return {
    data: {
      daily: dailyRows,
      topPaths: (topPaths.data ?? []).map((r: { path: string; visits: number | string }) => ({
        path: r.path,
        visits: Number(r.visits),
      })),
      total7,
      total30,
    },
    error: null,
  };
}
