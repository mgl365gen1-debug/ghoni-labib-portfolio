import { safeUrl, whatsappUrl } from "@/lib/urls";
import type { ContactContent, SocialLinks } from "@/lib/types";

export function SiteFooter({ socials, contact }: { socials: SocialLinks; contact: ContactContent }) {
  const items = [
    { label: "Instagram", href: safeUrl(socials.instagram) },
    { label: "Behance", href: safeUrl(socials.behance) },
    { label: "LinkedIn", href: safeUrl(socials.linkedin) },
    { label: "WhatsApp", href: whatsappUrl(socials.whatsapp) },
  ].filter((i): i is { label: string; href: string } => Boolean(i.href));

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>© {new Date().getFullYear()} GHONI LABIB</p>
        {items.length > 0 && (
          <ul className="footer-links" aria-label="Media sosial">
            {items.map((item) => (
              <li key={item.label}>
                <a href={item.href} target="_blank" rel="noopener noreferrer">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
      </div>
    </footer>
  );
}
