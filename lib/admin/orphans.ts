// Berkas gambar yang dikelola aplikasi selalu berbentuk projects/<projectId>/<kind>/<uuid>.<ext>.
const MANAGED = /^projects\/[0-9a-f-]{36}\/(cover|concept|mockup|process|result)\/[0-9a-f-]{36}\.(jpe?g|png|webp|gif)$/i;

export interface StorageFile {
  path: string;
  createdAt: string | null;
}

// Berkas yatim: berada di Storage, bukan milik baris project_images, berpola terkelola,
// dan cukup tua. Berkas tanpa tanggal dibiarkan (lebih aman daripada salah hapus).
export function findOrphans(files: StorageFile[], dbPaths: Set<string>, nowMs: number, minAgeMs: number): string[] {
  return files
    .filter((f) => MANAGED.test(f.path))
    .filter((f) => !dbPaths.has(f.path))
    .filter((f) => f.createdAt !== null && nowMs - Date.parse(f.createdAt) >= minAgeMs)
    .map((f) => f.path);
}

export function isManagedPath(path: string): boolean {
  return MANAGED.test(path);
}
