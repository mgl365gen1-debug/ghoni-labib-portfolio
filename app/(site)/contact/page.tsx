import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Contact",
  description: "Hubungi GHONI LABIB untuk kerja sama desain.",
};

export const revalidate = 60;

export default async function ContactPage() {
  const settings = await getSettings();
  const services = [...settings.services]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => s.title);

  return (
    <section className="container section split">
      <div>
        <p className="eyebrow">Contact</p>
        <h1 className="display-lg">Mari bicara</h1>
        <p className="lead">
          Isi formulir untuk menyusun pesan WhatsApp. Pesan akan terbuka di WhatsApp Anda untuk ditinjau dan dikirim
          manual.
        </p>
        <ul className="plain-list contact-info">
          {settings.contact.email && (
            <li>
              <span>Email</span>
              <a href={`mailto:${settings.contact.email}`}>{settings.contact.email}</a>
            </li>
          )}
          {settings.contact.location && (
            <li>
              <span>Lokasi</span>
              <span>{settings.contact.location}</span>
            </li>
          )}
        </ul>
      </div>
      <div>
        <ContactForm services={services} whatsapp={settings.contact.whatsapp} />
      </div>
    </section>
  );
}
