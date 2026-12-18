import { z } from "zod";
import { safeUrl } from "../urls";
import { SLUG_PATTERN } from "../slug";
import { CTA_TARGETS } from "../cta";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = z.string().regex(UUID_RE, "ID tidak valid.");
const uuidField = uuid;

// Teks opsional: string kosong dan null disimpan sebagai null.
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .nullish()
    .transform((v) => (v ? v : null));

const optUuid = z
  .union([uuid, z.literal("")])
  .nullish()
  .transform((v) => (v ? v : null));

export const projectFieldsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Slug wajib diisi.")
    .max(120)
    .regex(SLUG_PATTERN, "Slug hanya huruf kecil, angka, dan tanda hubung."),
  title: z.string().trim().min(1, "Judul wajib diisi.").max(160, "Judul maksimal 160 karakter."),
  client: optText(160),
  category_id: optUuid,
  subcategory_id: optUuid,
  summary: optText(400),
  background: optText(5000),
  challenge: optText(5000),
  goal: optText(5000),
  process: optText(5000),
  concepts: optText(5000),
  result: optText(5000),
  // Entri kosong (mis. koma di akhir) dibuang; duplikat dihapus.
  software: z
    .array(z.string().trim().max(40, "Nama software maksimal 40 karakter."))
    .max(30, "Maksimal 30 software.")
    .transform((arr) => Array.from(new Set(arr.filter((s) => s.length > 0)))),
});

export type ProjectFields = z.infer<typeof projectFieldsSchema>;

export const IMAGE_KINDS = ["cover", "concept", "mockup", "process", "result"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;

// Path wajib berada di bawah projects/<projectId>/ agar tidak bisa menulis path sembarang.
export function isOwnedImagePath(path: string, projectId: string): boolean {
  const parts = path.split("/");
  return (
    parts.length === 4 &&
    parts[0] === "projects" &&
    parts[1] === projectId &&
    /^[a-z]+$/.test(parts[2]) &&
    UUID_RE.test(parts[3].replace(IMAGE_EXT, "")) &&
    IMAGE_EXT.test(parts[3])
  );
}

export const addImagesSchema = z.object({
  projectId: uuid,
  items: z
    .array(
      z.object({
        storage_path: z.string().max(300),
        kind: z.enum(IMAGE_KINDS),
      }),
    )
    .min(1, "Tidak ada gambar.")
    .max(30, "Maksimal 30 gambar per unggahan."),
});

export const imageUpdateSchema = z.object({
  kind: z.enum(IMAGE_KINDS).optional(),
  caption: optText(300).optional(),
});

const phone = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{8,15}$/.test(v), "Nomor WhatsApp hanya angka dengan kode negara (8–15 digit).");

const urlOrEmpty = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || safeUrl(v) !== null, "URL tidak valid.");

export const SETTING_KEYS = ["home", "about", "contact", "socials", "seo", "services"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export const settingSchemas: Record<SettingKey, z.ZodTypeAny> = {
  home: z.object({
    eyebrow: z.string().trim().max(60, "Maksimal 60 karakter."),
    headline: z.string().trim().min(1, "Judul utama wajib diisi.").max(120),
    intro: z.string().trim().max(400),
    primaryCtaLabel: z.string().trim().min(1, "Label tombol utama wajib diisi.").max(40),
    primaryCtaTarget: z.enum(CTA_TARGETS),
    secondaryCtaLabel: z.string().trim().min(1, "Label tombol kedua wajib diisi.").max(40),
    secondaryCtaTarget: z.enum(CTA_TARGETS),
    collage: z
      .array(z.object({ id: z.string().min(1).max(64), project_id: uuidField }))
      .max(4, "Collage maksimal 4 karya.")
      .refine((arr) => new Set(arr.map((c) => c.project_id)).size === arr.length, "Proyek tidak boleh dobel di collage."),
    featuredTitle: z.string().trim().min(1, "Judul featured wajib diisi.").max(60),
    featuredLinkLabel: z.string().trim().max(40),
    aboutTitle: z.string().trim().min(1, "Judul About wajib diisi.").max(60),
    aboutText: z.string().trim().max(600),
    aboutLinkLabel: z.string().trim().max(40),
    servicesTitle: z.string().trim().min(1, "Judul layanan wajib diisi.").max(60),
    servicesIntro: z.string().trim().max(300),
    contactTitle: z.string().trim().min(1, "Judul kontak wajib diisi.").max(80),
    contactText: z.string().trim().max(300),
    contactButtonLabel: z.string().trim().min(1, "Label tombol kontak wajib diisi.").max(40),
  }),
  about: z.object({
    intro: z.string().trim().max(1000),
    paragraphs: z.array(z.string().trim().min(1).max(2000)).max(20),
  }),
  contact: z.object({
    email: z
      .string()
      .trim()
      .max(254)
      .refine((v) => v === "" || z.string().email().safeParse(v).success, "Email tidak valid."),
    location: z.string().trim().max(120),
    whatsapp: phone,
  }),
  socials: z.object({
    instagram: urlOrEmpty,
    behance: urlOrEmpty,
    linkedin: urlOrEmpty,
    whatsapp: phone,
  }),
  seo: z.object({
    siteTitle: z.string().trim().min(1, "Judul situs wajib diisi.").max(70),
    description: z.string().trim().max(160),
  }),
  services: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1, "Judul layanan wajib diisi.").max(80),
        description: z.string().trim().max(300),
      }),
    )
    .max(12, "Maksimal 12 layanan.")
    .transform((arr) => arr.map((s, i) => ({ ...s, sort_order: i }))),
};

export function isSettingKey(key: string): key is SettingKey {
  return (SETTING_KEYS as readonly string[]).includes(key);
}

export function parseSetting(key: string, value: unknown) {
  if (!isSettingKey(key)) {
    return { ok: false as const, error: "Kunci pengaturan tidak dikenal." };
  }
  const result = settingSchemas[key].safeParse(value);
  if (!result.success) {
    return { ok: false as const, error: result.error.issues[0]?.message ?? "Data tidak valid." };
  }
  return { ok: true as const, data: result.data };
}
