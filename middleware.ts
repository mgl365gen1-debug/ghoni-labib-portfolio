import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Halaman admin yang boleh diakses tanpa sesi.
// /admin/reset-password memeriksa sesi sendiri dan menampilkan pesan jika tautan tidak aktif.
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/forgot-password", "/admin/reset-password"];

// Lapisan pertama: sesi wajib untuk /admin selain halaman publik di atas.
// Peran admin diperiksa di layout (panel) dan di setiap server action.
export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (pathname.startsWith("/admin") && !isPublic && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
