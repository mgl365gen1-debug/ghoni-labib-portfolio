"use client";

import { useMemo, useState } from "react";
import { ProjectCard } from "./ProjectCard";
import type { ProjectCardData } from "@/lib/viewmodels";

export function PortfolioFilter({
  projects,
  categories,
}: {
  projects: ProjectCardData[];
  categories: { slug: string; name: string }[];
}) {
  const [active, setActive] = useState("all");

  const visible = useMemo(
    () => (active === "all" ? projects : projects.filter((p) => p.categorySlug === active)),
    [active, projects],
  );

  const options = [{ slug: "all", name: "Semua" }, ...categories];

  return (
    <div>
      <div role="group" aria-label="Filter kategori" className="filter-bar">
        {options.map((opt) => (
          <button
            key={opt.slug}
            type="button"
            aria-pressed={active === opt.slug}
            className="chip"
            onClick={() => setActive(opt.slug)}
          >
            {opt.name}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="muted">Belum ada proyek di kategori ini.</p>
      ) : (
        <div className="grid-3">
          {visible.map((p) => (
            <ProjectCard key={p.slug} project={p} size="lg" />
          ))}
        </div>
      )}
    </div>
  );
}
