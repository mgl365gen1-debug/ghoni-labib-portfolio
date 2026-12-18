import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Gambar hanya boleh dioptimasi dari jalur Storage publik milik proyek Supabase yang dikonfigurasi.
// Pola diturunkan dari NEXT_PUBLIC_SUPABASE_URL agar domain kustom dan URL lokal ikut bekerja.
const STORAGE_PATH = "/storage/v1/object/public/**";

function supabaseImagePatterns() {
  const patterns: { protocol: "http" | "https"; hostname: string; port?: string; pathname: string }[] = [
    { protocol: "https", hostname: "*.supabase.co", pathname: STORAGE_PATH },
  ];
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" || url.protocol === "http:") {
        patterns.push({
          protocol: url.protocol.slice(0, -1) as "http" | "https",
          hostname: url.hostname,
          ...(url.port ? { port: url.port } : {}),
          pathname: STORAGE_PATH,
        });
      }
    } catch {
      // URL tidak valid: hanya pola default yang dipakai.
    }
  }
  return patterns;
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: supabaseImagePatterns(),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
