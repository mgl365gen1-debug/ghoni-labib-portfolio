import type { Metadata } from "next";
import { PortfolioFilter } from "@/components/PortfolioFilter";
import { getCategories, getPublishedProjects } from "@/lib/queries";
import { toCardData } from "@/lib/viewmodels";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Kumpulan proyek desain grafis GHONI LABIB.",
};

export const revalidate = 60;

export default async function PortfolioPage() {
  const [projects, categories] = await Promise.all([getPublishedProjects(), getCategories()]);

  return (
    <section className="container section">
      <header className="page-head">
        <p className="eyebrow">Portfolio</p>
        <h1 className="display-lg">Selected Work</h1>
      </header>
      <PortfolioFilter
        projects={projects.map(toCardData)}
        categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </section>
  );
}
