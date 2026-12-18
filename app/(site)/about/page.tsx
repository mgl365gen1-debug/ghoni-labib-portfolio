import type { Metadata } from "next";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = {
  title: "About Me",
  description: "Profil GHONI LABIB, Graphic Designer.",
};

export const revalidate = 60;

export default async function AboutPage() {
  const settings = await getSettings();
  const { intro, paragraphs } = settings.about;

  return (
    <section className="container section">
      <p className="eyebrow">About Me</p>
      <h1 className="display-lg">GHONI LABIB</h1>
      {intro ? <p className="lead">{intro}</p> : <p className="muted">Profil belum ditambahkan.</p>}
      {paragraphs.map((p, i) => (
        <p key={i} className="about-paragraph">
          {p}
        </p>
      ))}
    </section>
  );
}
