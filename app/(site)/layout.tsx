import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Tracker } from "@/components/Tracker";
import { getSettings } from "@/lib/queries";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <>
      <a href="#main" className="skip-link">
        Lewati ke konten
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter socials={settings.socials} contact={settings.contact} />
      <Tracker />
    </>
  );
}
