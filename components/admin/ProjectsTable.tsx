"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProject, reorderProjects, setProjectStatus } from "@/lib/actions/projects";
import { SortableList } from "./SortableList";
import { StatusBadge, type ProjectStatus } from "./StatusBadge";

export interface ProjectListRow {
  id: string;
  title: string;
  slug: string;
  status: ProjectStatus;
  is_featured: boolean;
  categoryName: string | null;
  hasDraft: boolean;
}

export function ProjectsTable({ rows, manualOrder }: { rows: ProjectListRow[]; manualOrder: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await task();
      if (!res.ok) setError(res.error ?? "Aksi gagal.");
      router.refresh();
    });
  }

  function renderRow(row: ProjectListRow) {
    return (
      <div className="project-row">
        <div className="project-row-main">
          <Link href={`/admin/projects/${row.id}`} className="project-row-title">
            {row.title}
          </Link>
          <div className="project-row-meta">
            <StatusBadge status={row.status} />
            {row.is_featured && <span className="badge badge-featured">Featured</span>}
            {row.hasDraft && <span className="badge badge-pending">Ada draft</span>}
            <span className="muted">{row.categoryName ?? "Tanpa kategori"}</span>
            <span className="muted">/{row.slug}</span>
          </div>
        </div>
        <div className="project-row-actions">
          <Link href={`/admin/projects/${row.id}`} className="btn btn-ghost">
            Ubah
          </Link>
          {row.status === "archived" ? (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={pending}
              onClick={() => run(() => setProjectStatus(row.id, "draft"))}
            >
              Pulihkan
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={pending}
              onClick={() => run(() => setProjectStatus(row.id, "archived"))}
            >
              Arsipkan
            </button>
          )}
          <button
            type="button"
            className="link-danger"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`Hapus proyek "${row.title}" beserta semua gambarnya? Tindakan ini tidak bisa dibatalkan.`)) {
                run(() => deleteProject(row.id));
              }
            }}
          >
            Hapus
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      {manualOrder ? (
        <SortableList
          items={rows}
          label="proyek"
          onReorder={(ids) => reorderProjects(ids)}
          render={(row) => renderRow(row)}
        />
      ) : (
        <ul className="plain-rows">
          {rows.map((row) => (
            <li key={row.id}>{renderRow(row)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
