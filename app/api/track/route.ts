import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/anon";
import { trackSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const client = createPublicClient();
  if (client) {
    await client.from("visitor_events").insert({ path: parsed.data.path });
  }
  return new NextResponse(null, { status: 204 });
}
