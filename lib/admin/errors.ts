// Menerjemahkan error PostgREST/Postgres menjadi pesan yang aman ditampilkan.
export function mapDbError(error: { code?: string; message?: string } | null | undefined): string {
  switch (error?.code) {
    case "23505":
      return "Data serupa sudah ada (slug atau nama duplikat).";
    case "23503":
      return "Referensi data tidak valid.";
    case "23514":
      return "Data tidak memenuhi aturan validasi.";
    case "42501":
      return "Akses ditolak.";
    default:
      return "Terjadi kesalahan pada database. Coba lagi.";
  }
}
