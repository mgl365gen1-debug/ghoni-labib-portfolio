import Image from "next/image";
import Link from "next/link";
import type { ProjectCardData } from "@/lib/viewmodels";

export function ProjectCard({ project, size = "md" }: { project: ProjectCardData; size?: "md" | "lg" }) {
  return (
    <Link href={`/projects/${project.slug}`} className={`project-card project-card-${size}`}>
      <div className="project-card-media">
        {project.coverUrl ? (
          <Image
            src={project.coverUrl}
            alt={project.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="cover-img"
          />
        ) : (
          <span className="cover-placeholder" aria-hidden="true">
            {project.title.charAt(0)}
          </span>
        )}
      </div>
      <div className="project-card-body">
        {project.categoryName && <span className="tag">{project.categoryName}</span>}
        <h3>{project.title}</h3>
        {project.summary && <p>{project.summary}</p>}
      </div>
    </Link>
  );
}
