import Link from "next/link";
import { NewProjectForm } from "@/components/admin/NewProjectForm";

export default function NewProjectPage() {
  return (
    <div className="admin-page">
      <header className="admin-head">
        <Link href="/admin/projects" className="back-link">
          ← Semua proyek
        </Link>
        <p className="eyebrow">Project Management</p>
        <h1>Proyek baru</h1>
        <p className="muted">Proyek dibuat sebagai draft. Lengkapi detail di editor, lalu publikasikan saat siap.</p>
      </header>
      <NewProjectForm />
    </div>
  );
}
