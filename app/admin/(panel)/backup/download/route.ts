import { NextResponse } from "next/server";
import { buildBackup } from "@/lib/admin/backup";
import { requireAdmin } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await requireAdmin();
  if (!supabase) return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });

  try {
    const backup = await buildBackup(supabase);
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="ghoni-labib-backup-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backup gagal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
