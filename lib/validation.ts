import { z } from "zod";

export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama terlalu panjang."),
  contact: z.string().trim().min(3, "Isi email atau nomor telepon.").max(120, "Kontak terlalu panjang."),
  service: z.string().trim().max(80).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Pesan minimal 10 karakter.").max(2000, "Pesan maksimal 2000 karakter."),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(128),
});

export const trackSchema = z.object({
  path: z
    .string()
    .min(1)
    .max(200)
    .refine((p) => p.startsWith("/") && !p.startsWith("/admin") && !p.startsWith("/api"), "Path tidak valid."),
});
