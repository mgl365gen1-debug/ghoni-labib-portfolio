import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ProjectCard } from "@/components/ProjectCard";
import { ctaHref } from "@/lib/cta";
import { getFeaturedProjects, getPublishedProjects, getSettings } from "@/lib/queries";
import { toCardData, type ProjectCardData } from "@/lib/viewmodels";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: { absolute: settings.seo.siteTitle },
    description: settings.seo.description,
  };
}

export default async function HomePage() {
  const [settings, featured, published] = await Promise.all([
    getSettings(),
    getFeaturedProjects(),
    getPublishedProjects(),
  ]);
  const home = settings.home;

  // Collage: proyek yang dipilih admin (sesuai urutan). Jika belum diatur, pakai featured.
  let collageCards: ProjectCardData[];
  if (home.collage.length > 0) {
    const byId = new Map(published.map((p) => [p.id, p]));
    collageCards = home.collage
      .map((slot) => byId.get(slot.project_id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map(toCardData);
  } else {
    collageCards = featured.map(toCardData);
  }
  const collage = collageCards.filter((c) => c.coverUrl).slice(0, 4);

  const cards = featured.map(toCardData);
  const services = [...settings.services].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">{home.eyebrow}</p>
          <h1 id="hero-title" className="display-xl">
            {home.headline}
          </h1>
          <p className="lead">{home.intro}</p>
          <div className="cta-row">
            <Link className="btn btn-primary" href={ctaHref(home.primaryCtaTarget)}>
              {home.primaryCtaLabel}
            </Link>
            <Link className="btn btn-ghost" href={ctaHref(home.secondaryCtaTarget)}>
              {home.secondaryCtaLabel}
            </Link>
          </div>
        </div>

        <div className="hero-collage">
          {collage.length === 0 ? (
            <div className="collage-empty">Karya unggulan akan tampil di sini.</div>
          ) : (
            collage.map((item, i) => (
              <Link key={item.slug} href={`/projects/${item.slug}`} className={`collage-tile tile-${i}`}>
                <Image src={item.coverUrl!} alt={item.title} fill sizes="(min-width: 900px) 30vw, 60vw" className="cover-img" />
              </Link>
            ))
          )}
        </div>
      </section>

      <section className="container section" aria-labelledby="featured-title">
        <div className="section-head">
          <h2 id="featured-title">{home.featuredTitle}</h2>
          <Link href="/portfolio">{home.featuredLinkLabel} →</Link>
        </div>
        {cards.length === 0 ? (
          <p className="muted">Belum ada proyek unggulan.</p>
        ) : (
          <div className="grid-3">
            {cards.map((card) => (
              <ProjectCard key={card.slug} project={card} size="lg" />
            ))}
          </div>
        )}
      </section>

      <section className="container section" aria-labelledby="about-title">
        <div className="split">
          <div>
            <p className="eyebrow">About</p>
            <h2 id="about-title">{home.aboutTitle}</h2>
          </div>
          <div>
            <p className="lead">{home.aboutText || settings.about.intro || "Profil akan segera ditambahkan."}</p>
            <Link href="/about">{home.aboutLinkLabel} →</Link>
          </div>
        </div>
      </section>

      <section className="container section" aria-labelledby="expertise-title">
        <p className="eyebrow">Expertise</p>
        <h2 id="expertise-title">{home.servicesTitle}</h2>
        {home.servicesIntro && <p className="lead">{home.servicesIntro}</p>}
        {services.length === 0 ? (
          <p className="muted">Layanan belum ditambahkan.</p>
        ) : (
          <div className="grid-2">
            {services.map((s) => (
              <article key={s.id} className="card">
                <h3>{s.title}</h3>
                <p className="muted">{s.description}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="container section cta-band" aria-labelledby="cta-title">
        <h2 id="cta-title">{home.contactTitle}</h2>
        {home.contactText && <p className="lead">{home.contactText}</p>}
        <Link className="btn btn-primary" href="/contact">
          {home.contactButtonLabel}
        </Link>
      </section>
    </>
  );
}
