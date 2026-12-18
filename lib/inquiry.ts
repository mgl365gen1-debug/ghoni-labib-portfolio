import type { InquiryInput } from "./validation";

// Pesan ini hanya dibuka di WhatsApp untuk ditinjau dan dikirim manual oleh pengguna.
export function buildInquiryMessage(input: InquiryInput): string {
  const lines = [`Halo GHONI LABIB, saya ${input.name}.`, `Kontak: ${input.contact}`];
  if (input.service) lines.push(`Layanan: ${input.service}`);
  lines.push("", input.message);
  return lines.join("\n");
}
