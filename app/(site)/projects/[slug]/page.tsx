import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProjectBySlug } from "@/lib/queries";
import { storageUrl } from "@/lib/storage";
import { toParagraphs } from "@/lib/text";
import type { ProjectImage, ProjectWithRelations } from "@/lib/types";

export const revalidate = 60;

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: "Proyek tidak ditemukan" };

  const cover = storageUrl(project.images.find((i) => i.kind === "cover")?.storage_path ?? project.cover_path);
  return {
    title: project.title,
    description: project.summary ?? undefined,
    openGraph: {
      title: project.title,
      description: project.summary ?? undefined,
      images: cover ? [cover] : undefined,
    },
  };
}

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const coverUrl = storageUrl(
    project.images.find((i) => i.kind === "cover")?.storage_path ?? project.cover_path,
  );
  const imagesOf = (kind: ProjectImage["kind"]) => project.images.filter((i) => i.kind === kind);

  return (
    <article className="case-study">
      <header className="container case-hero">
        <Link href="/portfolio" className="back-link">
          ← Portfolio
        </Link>
        {project.category && <p className="eyebrow">{project.category.name}</p>}
        <h1 className="display-lg">{project.title}</h1>
        {project.client && <p className="muted">Klien: {project.client}</p>}
        {project.summary && <p className="lead">{project.summary}</p>}
        {project.software.length > 0 && (
          <ul className="tag-list" aria-label="Software">
            {project.software.map((s) => (
              <li key={s} className="tag">
                {s}
              </li>
            ))}
          </ul>
        )}
      </header>

      {coverUrl && (
        <div className="container">
          <div className="hero-media">
            <Image src={coverUrl} alt={project.title} fill priority sizes="100vw" className="cover-img" />
          </div>
        </div>
      )}

      <CaseBlock title="Latar Belakang" text={project.background} />
      <CaseBlock title="Tantangan" text={project.challenge} />
      <CaseBlock title="Tujuan" text={project.goal} />
      <CaseBlock title="Proses Kreatif" text={project.process} images={imagesOf("process")} alt={project.title} />
      <CaseBlock title="Eksplorasi Konsep" text={project.concepts} images={imagesOf("concept")} alt={project.title} />
      <CaseBlock title="Mockup" images={imagesOf("mockup")} alt={project.title} />
      <CaseBlock title="Hasil Akhir" text={project.result} images={imagesOf("result")} alt={project.title} />
    </article>
  );
}

function CaseBlock({
  title,
  text,
  images = [],
  alt = "",
}: {
  title: string;
  text?: string | null;
  images?: ProjectImage[];
  alt?: string;
}) {
  const paragraphs = toParagraphs(text);
  if (paragraphs.length === 0 && images.length === 0) return null;

  return (
    <section className="container case-block" aria-label={title}>
      <h2>{title}</h2>
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {images.length > 0 && <Gallery images={images} alt={alt} />}
    </section>
  );
}

function Gallery({ images, alt }: { images: ProjectImage[]; alt: string }) {
  return (
    <div className="gallery">
      {images.map((img) => {
        const url = storageUrl(img.storage_path);
        if (!url) return null;
        return (
          <figure key={img.id} className="gallery-item">
            <div className="gallery-media">
              <Image
                src={url}
                alt={img.caption ?? alt}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="cover-img"
              />
            </div>
            {img.caption && <figcaption>{img.caption}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}
